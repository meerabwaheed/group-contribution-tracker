const pool = require('../config/database')
const { scoreMembers } = require('./scoring')

// Returns a Map of project id -> scored members.
async function getContributions(projectIds) {
  const byProject = new Map(projectIds.map((id) => [id, []]))
  if (!projectIds.length) return byProject

  const [rows] = await pool.query(`
    SELECT pm.project_id, u.id, u.full_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = pm.project_id AND t.assignee_id = u.id) AS assigned_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = pm.project_id AND t.assignee_id = u.id AND t.status = 'done') AS completed_tasks,
      (SELECT COUNT(*) FROM github_commits c WHERE c.project_id = pm.project_id AND c.user_id = u.id) AS commits,
      TIMESTAMPDIFF(DAY, GREATEST(
        pm.joined_at,
        COALESCE((SELECT MAX(t.updated_at) FROM tasks t WHERE t.project_id = pm.project_id AND t.assignee_id = u.id), pm.joined_at),
        COALESCE((SELECT MAX(c.committed_at) FROM github_commits c WHERE c.project_id = pm.project_id AND c.user_id = u.id), pm.joined_at)
      ), NOW()) AS days_inactive
    FROM project_members pm JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id IN (?)
  `, [projectIds])

  for (const row of rows) {
    byProject.get(row.project_id).push({
      userId: row.id,
      fullName: row.full_name,
      assignedTasks: Number(row.assigned_tasks),
      completedTasks: Number(row.completed_tasks),
      commits: Number(row.commits),
      daysInactive: Math.max(0, Number(row.days_inactive)),
    })
  }
  for (const [id, members] of byProject) byProject.set(id, scoreMembers(members))
  return byProject
}

module.exports = { getContributions }
