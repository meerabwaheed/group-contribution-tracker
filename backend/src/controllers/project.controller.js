const pool = require('../config/database')
const { getContributions } = require('../services/contributions')
const { findTaskId } = require('../services/scoring')

function httpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

async function canAccessProject(projectId, user) {
  const [[project]] = await pool.execute(
    'SELECT id, instructor_id FROM projects WHERE id = ? LIMIT 1',
    [projectId],
  )
  if (!project) throw httpError(404, 'Project was not found.')
  if (user.role === 'administrator' || project.instructor_id === user.id) return project
  const [membership] = await pool.execute(
    'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ? LIMIT 1',
    [projectId, user.id],
  )
  if (!membership.length) throw httpError(403, 'You do not have access to this project.')
  return project
}

async function listProjects(request, response, next) {
  try {
    let rows
    if (request.user.role === 'student') {
      ;[rows] = await pool.query(`
        SELECT p.*, u.full_name AS instructor_name
        FROM projects p
        JOIN users u ON u.id = p.instructor_id
        JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
        ORDER BY p.updated_at DESC
      `, [request.user.id])
    } else if (request.user.role === 'instructor') {
      ;[rows] = await pool.query(`
        SELECT p.*, u.full_name AS instructor_name
        FROM projects p JOIN users u ON u.id = p.instructor_id
        WHERE p.instructor_id = ? ORDER BY p.updated_at DESC
      `, [request.user.id])
    } else {
      ;[rows] = await pool.query(`
        SELECT p.*, u.full_name AS instructor_name
        FROM projects p JOIN users u ON u.id = p.instructor_id
        ORDER BY p.updated_at DESC
      `)
    }

    const ids = rows.map((row) => row.id)
    const memberMap = new Map()
    if (ids.length) {
      const [members] = await pool.query(`
        SELECT pm.project_id, u.id, u.full_name, u.email, u.role
        FROM project_members pm JOIN users u ON u.id = pm.user_id
        WHERE pm.project_id IN (?) ORDER BY u.full_name
      `, [ids])
      for (const member of members) {
        if (!memberMap.has(member.project_id)) memberMap.set(member.project_id, [])
        memberMap.get(member.project_id).push({ id: member.id, fullName: member.full_name, email: member.email, role: member.role })
      }
    }

    response.json({ projects: rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      repositoryUrl: row.repository_url,
      status: row.status,
      instructorId: row.instructor_id,
      instructorName: row.instructor_name,
      updatedAt: row.updated_at,
      members: memberMap.get(row.id) || [],
    })) })
  } catch (error) {
    next(error)
  }
}

async function createProject(request, response, next) {
  let connection
  try {
    const { name, description = '', repositoryUrl = '', memberIds = [] } = request.validatedBody
    connection = await pool.getConnection()
    await connection.beginTransaction()
    const [result] = await connection.execute(
      'INSERT INTO projects (name, description, repository_url, instructor_id) VALUES (?, ?, ?, ?)',
      [name, description || null, repositoryUrl || null, request.user.id],
    )
    for (const userId of [...new Set(memberIds)].slice(0, 50)) {
      await connection.execute(
        'INSERT IGNORE INTO project_members (project_id, user_id) SELECT ?, id FROM users WHERE id = ? AND role = ?',
        [result.insertId, userId, 'student'],
      )
    }

    await connection.commit()
    response.status(201).json({ project: { id: result.insertId, name, description, repositoryUrl, status: 'active', members: [] } })
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {})
    next(error)
  } finally {
    if (connection) connection.release()
  }

}

async function updateProject(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    const project = await canAccessProject(projectId, request.user)
    if (request.user.role !== 'administrator' && project.instructor_id !== request.user.id) throw httpError(403, 'Only the instructor can update this project.')
    const body = request.validatedBody
    const fields = []
    const values = []
    for (const [key, column] of [['name', 'name'], ['description', 'description'], ['repositoryUrl', 'repository_url']]) {
      if (body[key] !== undefined) { fields.push(`${column} = ?`); values.push(body[key] || null) }
    }
    if (!fields.length) return response.json({ project: { id: projectId } })
    values.push(projectId)
    await pool.execute(`UPDATE projects SET ${fields.join(', ')} WHERE id = ?`, values)
    response.json({ project: { id: projectId, ...body } })
  } catch (error) { next(error) }
}

async function deleteProject(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    const project = await canAccessProject(projectId, request.user)
    if (request.user.role !== 'administrator' && project.instructor_id !== request.user.id) throw httpError(403, 'Only the instructor can delete this project.')
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId])
    response.status(204).end()
  } catch (error) { next(error) }
}

async function getProject(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    await canAccessProject(projectId, request.user)
    const [[project]] = await pool.execute(`
      SELECT p.*, u.full_name AS instructor_name
      FROM projects p JOIN users u ON u.id = p.instructor_id WHERE p.id = ?
    `, [projectId])
    const [tasks] = await pool.execute(`
      SELECT t.*, u.full_name AS assignee_name
      FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id
      WHERE t.project_id = ? ORDER BY t.created_at DESC
    `, [projectId])
    const [members] = await pool.execute(`
      SELECT u.id, u.full_name, u.email
      FROM project_members pm JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ? ORDER BY u.full_name
    `, [projectId])
    const [commits] = await pool.execute(`
      SELECT commit_sha, author_name, author_email, message, committed_at, task_id
      FROM github_commits WHERE project_id = ? ORDER BY committed_at DESC LIMIT 100
    `, [projectId])
    // Students only receive their own score; administrators and instructors receive everyone's.
    const contributions = (await getContributions([projectId])).get(projectId)
      .filter((member) => request.user.role !== 'student' || member.userId === request.user.id)

    response.json({
      contributions,
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        repositoryUrl: project.repository_url,
        status: project.status,
        instructorName: project.instructor_name,
      },
      members: members.map((member) => ({ id: member.id, fullName: member.full_name, email: member.email })),
      tasks: tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        assigneeId: task.assignee_id,
        assigneeName: task.assignee_name,
        status: task.status,
        progress: task.progress,
        dueDate: task.due_date,
        updatedAt: task.updated_at,
      })),
      commits,
    })
  } catch (error) {
    next(error)
  }
}

async function addMember(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    const project = await canAccessProject(projectId, request.user)
    if (request.user.role !== 'administrator' && project.instructor_id !== request.user.id) throw httpError(403, 'Only the instructor can manage members.')
    const userId = Number(request.body.userId)
    if (!Number.isInteger(userId)) throw httpError(400, 'A valid student account is required.')
    await pool.execute(`
      INSERT IGNORE INTO project_members (project_id, user_id)
      SELECT ?, id FROM users WHERE id = ? AND role = 'student'
    `, [projectId, userId])
    response.status(204).end()
  } catch (error) {
    next(error)
  }

}

async function removeMember(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    const project = await canAccessProject(projectId, request.user)
    if (request.user.role !== 'administrator' && project.instructor_id !== request.user.id) throw httpError(403, 'Only the instructor can manage members.')
    const userId = Number(request.params.userId)
    await pool.execute('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, userId])
    response.status(204).end()
  } catch (error) { next(error) }
}

async function createTask(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    const project = await canAccessProject(projectId, request.user)
    const isInstructor = request.user.role === 'administrator' || project.instructor_id === request.user.id
    const { title, description = '', dueDate = null } = request.validatedBody
    // Students can only create tasks for themselves.
    const assigneeId = isInstructor ? request.validatedBody.assigneeId : request.user.id
    if (isInstructor && assigneeId) {
      const [membership] = await pool.execute('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, assigneeId])
      if (!membership.length) throw httpError(400, 'The assignee must be a member of this project.')
    }
    const [result] = await pool.execute(`
      INSERT INTO tasks (project_id, title, description, assignee_id, due_date, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [projectId, title, description || null, assigneeId || null, dueDate || null, request.user.id])
    response.status(201).json({ task: { id: result.insertId, title, description, assigneeId, status: 'todo', progress: 0, dueDate } })
  } catch (error) {
    next(error)
  }
}

async function updateTask(request, response, next) {
  try {
    const taskId = Number(request.params.id)
    const [[task]] = await pool.execute('SELECT * FROM tasks WHERE id = ? LIMIT 1', [taskId])
    if (!task) throw httpError(404, 'Task was not found.')
    const project = await canAccessProject(task.project_id, request.user)
    const isInstructor = request.user.role === 'administrator' || project.instructor_id === request.user.id
    if (!isInstructor && task.assignee_id !== request.user.id) throw httpError(403, 'Only the assigned student can update this task.')

    const { status, progress } = request.validatedBody
    let nextStatus = status
    let nextProgress = progress
    if (typeof nextProgress === 'number' && nextProgress === 100) nextStatus = 'done'
    if (typeof nextStatus === 'string' && nextStatus === 'done') nextProgress = 100
    await pool.execute(`
      UPDATE tasks
      SET completed_at = IF(? = 'done', COALESCE(completed_at, NOW()), NULL), status = ?, progress = ?
      WHERE id = ?
    `, [nextStatus, nextStatus, nextProgress, taskId])
    response.json({ task: { id: taskId, status: nextStatus, progress: nextProgress } })
  } catch (error) {
    next(error)
  }
}

async function syncGitHub(request, response, next) {
  try {
    const projectId = Number(request.params.id)
    await canAccessProject(projectId, request.user)
    const [[project]] = await pool.execute('SELECT repository_url FROM projects WHERE id = ?', [projectId])
    if (!project?.repository_url) throw httpError(400, 'Add a GitHub repository URL to this project first.')

    const match = project.repository_url.match(/github\.com[/:]([^/]+)\/([^/#]+)/i)
    if (!match) throw httpError(400, 'The repository URL must be a valid GitHub URL.')
    const owner = match[1]
    const repo = match[2].replace(/\.git$/, '')
    const githubHeaders = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'GPCT-application' }
    if (process.env.GITHUB_TOKEN) githubHeaders.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
    const githubResponse = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=100`, {
      headers: githubHeaders,
    })
    if (githubResponse.status === 403 || githubResponse.status === 429) throw httpError(503, 'GitHub rate limit reached. Try again later or configure GITHUB_TOKEN.')
    if (githubResponse.status === 404) throw httpError(400, 'GitHub repository was not found or is private.')
    if (!githubResponse.ok) throw httpError(502, `GitHub request failed (${githubResponse.status}).`)
    const commits = await githubResponse.json()

    const [taskRows] = await pool.execute('SELECT id FROM tasks WHERE project_id = ?', [projectId])
    const taskIds = new Set(taskRows.map((row) => row.id))

    let imported = 0
    for (const commit of commits) {
      const authorEmail = commit.commit?.author?.email || null
      const authorName = commit.commit?.author?.name || null
      let userId = null
      if (authorEmail) {
        const [[matched]] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [authorEmail.toLowerCase()])
        userId = matched?.id || null
      }
      for (const username of [commit.author?.login, authorName]) {
        if (userId || !username) continue
        const [[matched]] = await pool.execute('SELECT id FROM users WHERE github_username = ? LIMIT 1', [username])
        userId = matched?.id || null
      }
      const mentionedTask = findTaskId(commit.commit?.message)
      const taskId = taskIds.has(mentionedTask) ? mentionedTask : null
      const [result] = await pool.execute(`
        INSERT IGNORE INTO github_commits
          (project_id, commit_sha, author_name, author_email, message, committed_at, user_id, task_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [projectId, commit.sha, authorName, authorEmail, commit.commit?.message?.slice(0, 500) || null, commit.commit?.author?.date?.replace('T', ' ').replace('Z', '') || null, userId, taskId])
      imported += result.affectedRows
      // Commits synced before the student or task existed are matched on a later sync.
      if (!result.affectedRows && (userId || taskId)) {
        await pool.execute(`
          UPDATE github_commits SET user_id = COALESCE(user_id, ?), task_id = COALESCE(task_id, ?)
          WHERE project_id = ? AND commit_sha = ?
        `, [userId, taskId, projectId, commit.sha])
      }
    }
    response.json({ imported, total: commits.length })
  } catch (error) {
    next(error)
  }
}

async function dashboard(request, response, next) {
  try {
    const [projects] = await pool.query(request.user.role === 'student'
      ? `SELECT p.id FROM projects p JOIN project_members pm ON pm.project_id=p.id AND pm.user_id=?`
      : request.user.role === 'instructor'
        ? 'SELECT id FROM projects WHERE instructor_id=?'
        : 'SELECT id FROM projects',
      request.user.role === 'administrator' ? [] : [request.user.id])
    const projectIds = projects.map((row) => row.id)
    if (!projectIds.length) return response.json({ activeProjects: 0, openTasks: 0, completedTasks: 0, commits: 0, progress: 0 })

    const [taskStats] = await pool.query(`
      SELECT COUNT(*) AS total_tasks,
             SUM(status='done') AS completed_tasks,
             SUM(status!='done') AS open_tasks,
             ROUND(AVG(progress)) AS progress
      FROM tasks WHERE project_id IN (?)
    `, [projectIds])
    const [commitStats] = await pool.query('SELECT COUNT(*) AS commits FROM github_commits WHERE project_id IN (?)', [projectIds])
    const stats = taskStats[0]
    response.json({
      activeProjects: projectIds.length,
      openTasks: Number(stats.open_tasks || 0),
      completedTasks: Number(stats.completed_tasks || 0),
      commits: Number(commitStats[0].commits || 0),
      progress: Number(stats.progress || 0),
    })
  } catch (error) {
    next(error)
  }
}

module.exports = { listProjects, createProject, updateProject, deleteProject, getProject, addMember, removeMember, createTask, updateTask, syncGitHub, dashboard }
