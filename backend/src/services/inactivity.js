const pool = require('../config/database')
const { getContributions } = require('./contributions')
const { sendMail } = require('./mailer')

function inactivityDays() {
  return Number(process.env.INACTIVITY_DAYS) || 7
}

// Opens an alert for each student who has unfinished tasks and no recent activity,
// and resolves alerts for students who no longer meet those conditions.
async function checkInactivity(projectIds) {
  const limit = inactivityDays()
  const contributions = await getContributions(projectIds)
  let created = 0

  for (const [projectId, members] of contributions) {
    for (const member of members) {
      const inactive = member.completedTasks < member.assignedTasks && member.daysInactive >= limit
      if (!inactive) {
        await pool.execute(
          'UPDATE inactivity_alerts SET resolved_at = NOW() WHERE project_id = ? AND user_id = ? AND resolved_at IS NULL',
          [projectId, member.userId],
        )
        continue
      }

      const message = `${member.fullName} has had no activity for ${member.daysInactive} days.`
      const [updated] = await pool.execute(
        'UPDATE inactivity_alerts SET days_inactive = ?, message = ? WHERE project_id = ? AND user_id = ? AND resolved_at IS NULL',
        [member.daysInactive, message, projectId, member.userId],
      )
      if (updated.affectedRows) continue
      await pool.execute(
        'INSERT INTO inactivity_alerts (project_id, user_id, days_inactive, message) VALUES (?, ?, ?, ?)',
        [projectId, member.userId, member.daysInactive, message],
      )
      created += 1
    }
  }

  const emailed = await emailPendingAlerts(projectIds)
  return { created, emailed }
}

async function emailPendingAlerts(projectIds) {
  if (!process.env.SMTP_HOST || !projectIds.length) return 0
  const [alerts] = await pool.query(`
    SELECT a.id, a.message, p.name AS project_name, s.email AS student_email, i.email AS instructor_email
    FROM inactivity_alerts a
    JOIN projects p ON p.id = a.project_id
    JOIN users s ON s.id = a.user_id
    JOIN users i ON i.id = p.instructor_id
    WHERE a.project_id IN (?) AND a.resolved_at IS NULL AND a.emailed_at IS NULL
  `, [projectIds])

  let emailed = 0
  for (const alert of alerts) {
    try {
      const sent = await sendMail({
        to: [alert.student_email, alert.instructor_email],
        subject: `Inactivity alert: ${alert.project_name}`,
        text: `${alert.message}\n\nProject: ${alert.project_name}\nPlease update your tasks or push your latest work.`,
      })
      if (!sent) continue
      await pool.execute('UPDATE inactivity_alerts SET emailed_at = NOW() WHERE id = ?', [alert.id])
      emailed += 1
    } catch (error) {
      console.error('Inactivity email failed:', error.message)
    }
  }
  return emailed
}

async function checkAllProjects() {
  const [projects] = await pool.query("SELECT id FROM projects WHERE status = 'active'")
  return checkInactivity(projects.map((project) => project.id))
}

module.exports = { checkInactivity, checkAllProjects, inactivityDays }
