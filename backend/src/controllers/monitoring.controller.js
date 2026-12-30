const pool = require('../config/database')
const { getContributions } = require('../services/contributions')
const { checkInactivity, inactivityDays } = require('../services/inactivity')

async function managedProjects(user) {
  const [projects] = user.role === 'administrator'
    ? await pool.query("SELECT id, name FROM projects WHERE status = 'active' ORDER BY name")
    : await pool.query("SELECT id, name FROM projects WHERE status = 'active' AND instructor_id = ? ORDER BY name", [user.id])
  return projects
}

async function monitoring(request, response, next) {
  try {
    const projects = await managedProjects(request.user)
    const ids = projects.map((project) => project.id)
    const contributions = await getContributions(ids)
    const progress = new Map()
    if (ids.length) {
      const [rows] = await pool.query(
        'SELECT project_id, ROUND(AVG(progress)) AS progress FROM tasks WHERE project_id IN (?) GROUP BY project_id',
        [ids],
      )
      for (const row of rows) progress.set(row.project_id, Number(row.progress))
    }
    response.json({
      inactivityDays: inactivityDays(),
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        progress: progress.get(project.id) || 0,
        members: contributions.get(project.id),
      })),
    })
  } catch (error) { next(error) }
}

async function history(request, response, next) {
  try {
    const userId = request.user.id
    const [tasks] = await pool.execute(`
      SELECT t.id, t.title, t.completed_at AS happened_at, p.name AS project_name
      FROM tasks t JOIN projects p ON p.id = t.project_id
      WHERE t.assignee_id = ? AND t.status = 'done'
      ORDER BY t.completed_at DESC LIMIT 100
    `, [userId])
    const [commits] = await pool.execute(`
      SELECT c.id, c.message, c.committed_at AS happened_at, c.task_id, p.name AS project_name
      FROM github_commits c JOIN projects p ON p.id = c.project_id
      WHERE c.user_id = ?
      ORDER BY c.committed_at DESC LIMIT 100
    `, [userId])
    const [memberships] = await pool.execute(`
      SELECT p.id, p.name FROM projects p
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      ORDER BY p.name
    `, [userId])
    const contributions = await getContributions(memberships.map((project) => project.id))

    const events = [
      ...tasks.map((row) => ({ key: `task-${row.id}`, type: 'Task completed', title: row.title, projectName: row.project_name, happenedAt: row.happened_at })),
      ...commits.map((row) => ({ key: `commit-${row.id}`, type: row.task_id ? `Commit for task-${row.task_id}` : 'Commit', title: row.message || 'Contribution commit', projectName: row.project_name, happenedAt: row.happened_at })),
    ].sort((a, b) => new Date(b.happenedAt) - new Date(a.happenedAt))

    response.json({
      scores: memberships.map((project) => ({
        projectId: project.id,
        projectName: project.name,
        ...contributions.get(project.id).find((member) => member.userId === userId),
      })),
      events,
    })
  } catch (error) { next(error) }
}

async function listAlerts(request, response, next) {
  try {
    const { role, id } = request.user
    const filter = role === 'administrator' ? '' : role === 'instructor' ? 'AND p.instructor_id = ?' : 'AND a.user_id = ?'
    const [alerts] = await pool.query(`
      SELECT a.id, a.message, a.days_inactive, a.emailed_at, p.name AS project_name
      FROM inactivity_alerts a JOIN projects p ON p.id = a.project_id
      WHERE a.resolved_at IS NULL ${filter}
      ORDER BY a.days_inactive DESC LIMIT 100
    `, role === 'administrator' ? [] : [id])
    response.json({ alerts: alerts.map((alert) => ({
      id: alert.id,
      message: alert.message,
      daysInactive: alert.days_inactive,
      emailed: Boolean(alert.emailed_at),
      projectName: alert.project_name,
    })) })
  } catch (error) { next(error) }
}

async function checkAlerts(request, response, next) {
  try {
    const projects = await managedProjects(request.user)
    response.json(await checkInactivity(projects.map((project) => project.id)))
  } catch (error) { next(error) }
}

module.exports = { monitoring, history, listAlerts, checkAlerts }
