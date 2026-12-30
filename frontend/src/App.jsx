import { useEffect, useState } from 'react'
import { apiRequest } from './api.js'
import { BRAND } from './brand.js'
import { Alerts, History, Monitoring, Reports, ScoreTable } from './views.jsx'

function Brand({ className = '' }) {
  return <div className={`brand ${className}`}><svg className="brand-mark" viewBox="0 0 60 42" aria-hidden="true"><path d="M15 40a13 13 0 0 1-1.6-25.9A17 17 0 0 1 45.6 12.6 13.8 13.8 0 0 1 45 40Z" /><text x="30" y="32" textAnchor="middle">{BRAND.mark}</text></svg><span>{BRAND.name}</span></div>
}

function initials(name) {
  return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
}

function SidebarProfile({ user, onChange, onSignOut, signingOut }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user.fullName)
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault(); setError('')
    try {
      const result = await apiRequest('/auth/me', { method: 'PATCH', body: { fullName: name } })
      onChange(result.user)
      setEditing(false)
    } catch (e) { setError(e.message) }
  }

  if (editing) return (
    <form className="sidebar-footer profile-form" onSubmit={save}>
      <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} required minLength="2" maxLength="120" autoFocus /></label>
      {error && <span role="alert">{error}</span>}
      <div className="profile-actions"><button className="sign-out" type="submit">Save</button><button className="sign-out" type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>
  )
  return (
    <div className="sidebar-footer">
      <button className="profile-button" type="button" title="Edit your name" onClick={() => { setName(user.fullName); setError(''); setEditing(true) }}>
        <span className="avatar">{initials(user.fullName)}</span>
        <span className="sidebar-user"><strong>{user.fullName}</strong><span>{user.role}</span></span>
      </button>
      <button className="sign-out" type="button" onClick={onSignOut} disabled={signingOut}>{signingOut ? 'Signing out...' : 'Sign out'}</button>
    </div>
  )
}

function AuthForm({ mode, onModeChange, onAuthenticated, apiState }) {
  const isSetup = mode === 'setup'
  const [form, setForm] = useState({ fullName: '', email: '', password: '', setupKey: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await apiRequest(isSetup ? '/auth/setup/administrator' : '/auth/login', {
        method: 'POST',
        headers: isSetup ? { 'x-initial-admin-key': form.setupKey } : undefined,
        body: isSetup
          ? { fullName: form.fullName, email: form.email, password: form.password }
          : { email: form.email, password: form.password },
      })
      onAuthenticated(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <Brand className="auth-brand" />
        <h1>{isSetup ? 'Set up administrator' : 'Welcome back'}</h1>
        <p className="auth-description">{isSetup ? 'Create the first administrator account for this installation.' : 'Sign in with an account provided by your instructor or administrator.'}</p>
        {apiState === 'database-unavailable' && <div className="form-alert" role="alert">MySQL is not connected. Configure backend/.env and run the database setup before signing in.</div>}
        {apiState === 'offline' && <div className="form-alert" role="alert">The API is unavailable. Check that the backend server is running.</div>}

        <form className="auth-form" onSubmit={submit}>
          {isSetup && <label>Full name<input name="fullName" autoComplete="name" value={form.fullName} onChange={updateField} required minLength="2" maxLength="120" /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} required maxLength="255" /></label>
          <label>Password<input name="password" type="password" autoComplete={isSetup ? 'new-password' : 'current-password'} value={form.password} onChange={updateField} required minLength={isSetup ? 10 : 1} maxLength="128" /></label>
          {isSetup && <label>Initial setup key<input name="setupKey" type="password" autoComplete="off" value={form.setupKey} onChange={updateField} required /></label>}
          {error && <div className="form-alert" role="alert">{error}</div>}
          <button className="primary-button" type="submit" disabled={busy || apiState === 'database-unavailable' || apiState === 'offline'}>
            {busy ? 'Please wait...' : isSetup ? 'Create administrator' : 'Sign in'}
          </button>
        </form>

        <button className="text-button" type="button" onClick={() => { setError(''); onModeChange(isSetup ? 'login' : 'setup') }}>
          {isSetup ? 'Return to sign in' : 'First time setup: create the administrator'}
        </button>
      </section>
      <p className="auth-footer">CSC204 Software Engineering <span>·</span> Group project workspace</p>
    </main>
  )
}

function AdministratorAccounts() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'student', githubUsername: '' })

  useEffect(() => {
    apiRequest('/auth/users')
      .then(({ users: rows }) => setUsers(rows))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [])

  async function createAccount(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const { user } = await apiRequest('/auth/users', { method: 'POST', body: form })
      setUsers((current) => [...current, { ...user, githubUsername: form.githubUsername, isActive: true }].sort((a, b) => a.fullName.localeCompare(b.fullName)))
      setForm({ fullName: '', email: '', password: '', role: 'student', githubUsername: '' })
      setMessage(`Account created for ${user.fullName}.`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function updateAccount(user, changes) {
    setError(''); setMessage('')
    try {
      await apiRequest(`/auth/users/${user.id}`, { method: 'PATCH', body: changes })
      setUsers((current) => current.map((row) => row.id === user.id ? { ...row, ...changes } : row))
      setMessage('Account updated.')
    } catch (requestError) { setError(requestError.message) }
  }

  return (
    <section className="panel account-panel">
      <div className="panel-heading"><div><h2>User accounts</h2></div><span className="panel-count">{loading ? 'Loading...' : `${users.length} accounts`}</span></div>
      <form className="account-form" onSubmit={createAccount}>
        <label>Full name<input name="fullName" value={form.fullName} onChange={updateField} required minLength="2" maxLength="120" /></label>
        <label>Email<input name="email" type="email" value={form.email} onChange={updateField} required maxLength="255" /></label>
        <label>Temporary password<input name="password" type="password" value={form.password} onChange={updateField} required minLength="10" maxLength="128" /></label>
        <label>GitHub username<input name="githubUsername" value={form.githubUsername} onChange={updateField} maxLength="39" /></label>
        <label>Role<select name="role" value={form.role} onChange={updateField}><option value="student">Student</option><option value="instructor">Instructor</option></select></label>
        <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create account'}</button>
      </form>
      {message && <p className="form-success" role="status">{message}</p>}
      {error && <p className="form-alert" role="alert">{error}</p>}
      <div className="user-list" aria-live="polite">
        {loading ? <p className="muted-copy">Loading accounts...</p> : users.length === 0 ? <p className="muted-copy">No accounts are recorded.</p> : users.map((user) => (
          <div className="user-row" key={user.id}>
            <div><strong>{user.fullName}</strong>{user.role === 'administrator' ? <span>{user.email}</span> : <input className="user-email" type="email" aria-label={`Email for ${user.fullName}`} defaultValue={user.email} maxLength="255" onBlur={(e) => { const email = e.target.value.trim().toLowerCase(); if (email && email !== user.email) updateAccount(user, { email }) }} />}</div>
            {user.role === 'administrator' ? <span className="role-tag">{user.role}</span> : <><input className="user-github" aria-label={`GitHub username for ${user.fullName}`} placeholder="GitHub username" defaultValue={user.githubUsername || ''} maxLength="39" onBlur={(e) => { const githubUsername = e.target.value.trim(); if (githubUsername !== (user.githubUsername || '')) updateAccount(user, { githubUsername }) }} /><select value={user.role} onChange={(e) => updateAccount(user, { role: e.target.value })}><option value="student">Student</option><option value="instructor">Instructor</option></select><button className="text-button" type="button" onClick={() => updateAccount(user, { isActive: !user.isActive })}>{user.isActive ? 'Deactivate' : 'Activate'}</button></>}
          </div>
        ))}
      </div>
    </section>
  )
}

function Dashboard({ stats, projects, user }) {
  return (
    <>
      <section className="summary-grid">
        <div className="summary-item accent"><span className="summary-label">ACTIVE PROJECTS</span><strong>{stats.activeProjects}</strong><span className="summary-note">Across your workspace</span></div>
        <div className="summary-item"><span className="summary-label">OPEN TASKS</span><strong>{stats.openTasks}</strong><span className="summary-note">Need attention</span></div>
        <div className="summary-item"><span className="summary-label">COMPLETED</span><strong>{stats.completedTasks}</strong><span className="summary-note">Tasks delivered</span></div>
        <div className="summary-item"><span className="summary-label">GITHUB COMMITS</span><strong>{stats.commits}</strong><span className="summary-note">Synced contributions</span></div>
      </section>
      <section className="content-grid">
        <div className="panel"><div className="panel-heading"><div><h2>Current work</h2></div><span className="panel-count">{projects.length} total</span></div>
          {projects.length ? <div className="project-mini-list">{projects.slice(0, 5).map((project) => <div className="project-mini" key={project.id}><div><strong>{project.name}</strong><span>{project.members.length} member{project.members.length === 1 ? '' : 's'}</span></div><span className="status-tag">{project.status}</span></div>)}</div> : <div className="empty-state"><div className="empty-mark">+</div><h3>No projects yet</h3><p>{user.role === 'student' ? 'Wait for an instructor to assign you.' : 'Create a project to begin tracking work.'}</p></div>}
        </div>
        <div className="panel"><div className="panel-heading"><div><h2>Overall progress</h2></div><span className="panel-count">{stats.progress}%</span></div><div className="progress-ring" style={{ '--value': `${stats.progress}%` }}><span>{stats.progress}%</span></div><div className="progress-track"><span style={{ width: `${stats.progress}%` }} /></div></div>
      </section>
      <Alerts canCheck={user.role !== 'student'} />
    </>
  )
}

function Projects({ user, projects, users, onRefresh }) {
  const [selectedId, setSelectedId] = useState(projects[0]?.id || null)
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [creating, setCreating] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [projectForm, setProjectForm] = useState({ name: '', description: '', repositoryUrl: '', memberIds: [] })
  const [taskForm, setTaskForm] = useState({ title: '', assigneeId: '', dueDate: '' })
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', description: '', repositoryUrl: '' })
  const [memberId, setMemberId] = useState('')

  useEffect(() => { setEditing(false); if (selectedId) loadDetail(selectedId) }, [selectedId])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 5000)
    return () => clearTimeout(timer)
  }, [message])
  async function loadDetail(id) { try { setDetail(await apiRequest(`/projects/${id}`)); setError('') } catch (e) { setError(e.message) } }
  function updateProject(event) { setProjectForm((current) => ({ ...current, [event.target.name]: event.target.name === 'memberIds' ? [...event.target.selectedOptions].map((option) => Number(option.value)) : event.target.value })) }
  async function createProject(event) {
    event.preventDefault(); setError('')
    try { const { project } = await apiRequest('/projects', { method: 'POST', body: projectForm }); setProjectForm({ name: '', description: '', repositoryUrl: '', memberIds: [] }); setCreating(false); await onRefresh(); setSelectedId(project.id); setMessage('Project created.') } catch (e) { setError(e.message) }
  }
  async function syncGitHub() {
    setError(''); setMessage(''); setSyncing(true)
    try { const result = await apiRequest(`/projects/${selectedId}/github/sync`, { method: 'POST' }); await loadDetail(selectedId); await onRefresh(); setMessage(result.imported ? `${result.imported} new commit${result.imported === 1 ? '' : 's'} synced.` : `GitHub is up to date. ${result.total} commit${result.total === 1 ? '' : 's'} checked.`) } catch (e) { setError(e.message) } finally { setSyncing(false) }
  }
  async function addTask(event) {
    event.preventDefault(); setError('')
    try { await apiRequest(`/projects/${selectedId}/tasks`, { method: 'POST', body: { title: taskForm.title, assigneeId: taskForm.assigneeId ? Number(taskForm.assigneeId) : null, dueDate: taskForm.dueDate || null } }); setTaskForm({ title: '', assigneeId: '', dueDate: '' }); await loadDetail(selectedId); await onRefresh(); setMessage('Task created.') } catch (e) { setError(e.message) }
  }
  async function updateTask(task, status, progress) { try { await apiRequest(`/projects/tasks/${task.id}`, { method: 'PATCH', body: { status, progress } }); await loadDetail(selectedId); await onRefresh() } catch (e) { setError(e.message) } }
  async function saveProject(event) {
    event.preventDefault(); setError('')
    try { await apiRequest(`/projects/${selectedId}`, { method: 'PATCH', body: editForm }); setEditing(false); await loadDetail(selectedId); await onRefresh(); setMessage('Project updated.') } catch (e) { setError(e.message) }
  }
  async function deleteProject() {
    if (!window.confirm('Delete this project and all of its tasks and commits?')) return
    try { await apiRequest(`/projects/${selectedId}`, { method: 'DELETE' }); setSelectedId(null); setDetail(null); await onRefresh(); setMessage('Project deleted.') } catch (e) { setError(e.message) }
  }
  async function addMember(event) {
    event.preventDefault(); setError('')
    try { await apiRequest(`/projects/${selectedId}/members`, { method: 'POST', body: { userId: Number(memberId) } }); setMemberId(''); await loadDetail(selectedId); await onRefresh(); setMessage('Member added.') } catch (e) { setError(e.message) }
  }
  async function removeMember(userId) {
    if (!window.confirm('Remove this member from the project?')) return
    try { await apiRequest(`/projects/${selectedId}/members/${userId}`, { method: 'DELETE' }); await loadDetail(selectedId); await onRefresh(); setMessage('Member removed.') } catch (e) { setError(e.message) }
  }

  const canManage = user.role !== 'student'
  return (
    <section className="projects-layout">
      <div className="project-sidebar"><div className="panel-heading"><div><h2>Projects</h2></div>{canManage && <button className="icon-button" type="button" onClick={() => setCreating(true)} title="Create project">+</button>}</div>
        {creating && canManage && <form className="inline-form" onSubmit={createProject}><label>Project name<input name="name" value={projectForm.name} onChange={updateProject} required /></label><label>Description<textarea name="description" value={projectForm.description} onChange={updateProject} /></label><label>GitHub repository<input name="repositoryUrl" value={projectForm.repositoryUrl} onChange={updateProject} placeholder="https://github.com/org/repo" /></label><label>Students<select name="memberIds" multiple value={projectForm.memberIds} onChange={updateProject}>{users.filter((row) => row.role === 'student').map((row) => <option value={row.id} key={row.id}>{row.fullName}</option>)}</select></label><div className="button-row"><button className="primary-button" type="submit">Create</button><button className="secondary-button" type="button" onClick={() => setCreating(false)}>Cancel</button></div></form>}
        <div className="project-list">{projects.map((project) => <button type="button" className={`project-row ${selectedId === project.id ? 'active' : ''}`} key={project.id} onClick={() => setSelectedId(project.id)}><strong>{project.name}</strong><span>{project.repositoryUrl ? 'GitHub linked' : 'No repository'}</span></button>)}</div>
      </div>
      <div className="project-main">{(message || error) && <div className={`toast ${error ? 'toast-error' : ''}`} role={error ? 'alert' : 'status'}><span>{error || message}</span><button type="button" aria-label="Close message" onClick={() => { setMessage(''); setError('') }}>×</button></div>}
        {!detail ? <div className="panel empty-state"><h3>Select a project</h3></div> : <>
          <div className="project-header"><div><h2>{detail.project.name}</h2><p className="intro">Instructor: {detail.project.instructorName}</p><p className="intro">{detail.project.description || 'No project description.'}</p></div><div className="button-row"><button className="secondary-button" type="button" onClick={syncGitHub} disabled={syncing || !detail.project.repositoryUrl}>{syncing ? 'Syncing...' : 'Sync GitHub'}</button>{canManage && <><button className="secondary-button" type="button" onClick={() => { setEditForm({ name: detail.project.name, description: detail.project.description || '', repositoryUrl: detail.project.repositoryUrl || '' }); setEditing(true) }}>Edit</button><button className="secondary-button" type="button" onClick={deleteProject}>Delete</button></>}</div></div>
          {editing && <form className="inline-form" onSubmit={saveProject}><label>Project name<input value={editForm.name} onChange={(e) => setEditForm((c) => ({ ...c, name: e.target.value }))} required /></label><label>Description<textarea value={editForm.description} onChange={(e) => setEditForm((c) => ({ ...c, description: e.target.value }))} /></label><label>GitHub repository<input value={editForm.repositoryUrl} onChange={(e) => setEditForm((c) => ({ ...c, repositoryUrl: e.target.value }))} /></label><div className="button-row"><button className="primary-button" type="submit">Save</button><button className="secondary-button" type="button" onClick={() => setEditing(false)}>Cancel</button></div></form>}
          <div className="panel stacked-panel"><div className="panel-heading"><h2>Members</h2><span className="panel-count">{detail.members.length} student{detail.members.length === 1 ? '' : 's'}</span></div>
          {canManage && <form className="task-form" onSubmit={addMember}><label>Add student<select value={memberId} onChange={(e) => setMemberId(e.target.value)} required><option value="">Select a student</option>{users.filter((u) => u.role === 'student').filter((u) => !detail.members.some((m) => m.id === u.id)).map((u) => <option value={u.id} key={u.id}>{u.fullName}</option>)}</select></label><button className="primary-button" type="submit">Add member</button></form>}
          {detail.members.length > 0 && <div className="user-list">{detail.members.map((member) => <div className="user-row" key={member.id}><div><strong>{member.fullName}</strong><span>{member.email}</span></div>{canManage && <button className="text-button" type="button" onClick={() => removeMember(member.id)}>Remove</button>}</div>)}</div>}
          </div>
          <div className="task-grid"><div className="panel task-panel"><div className="panel-heading"><div><h2>{detail.tasks.length} tasks</h2></div></div>
            <form className="task-form" onSubmit={addTask}><label>Task title<input value={taskForm.title} onChange={(e) => setTaskForm((current) => ({ ...current, title: e.target.value }))} required /></label>{canManage && <label>Assignee<select value={taskForm.assigneeId} onChange={(e) => setTaskForm((current) => ({ ...current, assigneeId: e.target.value }))}><option value="">Unassigned</option>{detail.members.map((member) => <option value={member.id} key={member.id}>{member.fullName}</option>)}</select></label>}<label>Due date<input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm((current) => ({ ...current, dueDate: e.target.value }))} /></label><button className="primary-button" type="submit">Add task</button></form>
            <div className="task-list">{detail.tasks.map((task) => <article className="task-row" key={task.id}><div className="task-title"><strong>{task.title}</strong><span>task-{task.id} · {task.assigneeName || 'Unassigned'} · {task.dueDate ? `Due ${task.dueDate}` : 'No due date'}</span></div><div className="task-progress"><div className="progress-track"><span style={{ width: `${task.progress}%` }} /></div>{task.assigneeId === user.id || canManage ? <select className="progress-select" aria-label={`Progress of ${task.title}`} value={task.progress} onChange={(e) => { const progress = Number(e.target.value); updateTask(task, progress === 100 ? 'done' : progress === 0 ? 'todo' : 'in_progress', progress) }}>{[...new Set([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, task.progress])].sort((a, b) => a - b).map((value) => <option value={value} key={value}>{value}%</option>)}</select> : <span>{task.progress}%</span>}</div>{(task.assigneeId === user.id || canManage) && <select className="task-status" value={task.status} onChange={(e) => updateTask(task, e.target.value, e.target.value === 'done' ? 100 : task.progress === 100 ? 0 : task.progress)}><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="done">Done</option></select>}</article>)}</div>
          </div><div className="panel commit-panel"><div className="panel-heading"><div><h2>Recent commits</h2></div><span className="panel-count">{detail.commits.length}</span></div><div className="commit-list">{detail.commits.length ? detail.commits.slice(0, 8).map((commit) => <div className="commit-row" key={commit.commit_sha}><span className="commit-dot" /><div><strong>{commit.message || 'Contribution commit'}</strong><span>{commit.author_name || 'Unknown author'} · {commit.commit_sha.slice(0, 7)}{commit.task_id ? ` · task-${commit.task_id}` : ''}</span></div></div>) : <p className="muted-copy">Sync the linked repository to see commit activity.</p>}</div><p className="muted-copy">Write the task number in a commit message, such as "task-12: add login", to link it.</p></div></div>
          <div className="panel contribution-panel"><div className="panel-heading"><div><h2>{canManage ? 'Student contributions' : 'My contribution'}</h2></div><span className="panel-count">60% tasks · 40% commits</span></div>
            <ScoreTable members={detail.contributions} />
          </div>
        </>}
      </div>
    </section>
  )
}

function App() {
  const [apiState, setApiState] = useState('checking')
  const [user, setUser] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [sessionError, setSessionError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [activeView, setActiveView] = useState('Dashboard')
  const [projects, setProjects] = useState([])
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState({ activeProjects: 0, openTasks: 0, completedTasks: 0, commits: 0, progress: 0 })

  async function loadWorkspace(currentUser = user) {
    try {
      const [projectResult, dashboardResult] = await Promise.all([apiRequest('/projects'), apiRequest('/projects/dashboard')])
      setProjects(projectResult.projects)
      setStats(dashboardResult)
      if (currentUser?.role !== 'student') {
        const userResult = await apiRequest('/auth/users')
        setUsers(userResult.users)
      }
    } catch (error) { setSessionError(error.message) }
  }

  useEffect(() => {
    let active = true
    function checkHealth() {
      apiRequest('/health')
        .then(() => { if (active) setApiState('connected') })
        .catch((error) => { if (active) setApiState(error.status === 503 ? 'database-unavailable' : 'offline') })
    }
    checkHealth()
    const healthTimer = setInterval(checkHealth, 5000)
    apiRequest('/auth/me')
      .then(({ user: currentUser }) => { if (active) setUser(currentUser) })
      .catch((error) => { if (active && error.status !== 401) setSessionError(error.message) })
      .finally(() => { if (active) setSessionReady(true) })
    return () => { active = false; clearInterval(healthTimer) }
  }, [])

  useEffect(() => { if (user) loadWorkspace(user) }, [user, activeView])

  async function signOut() {
    setSigningOut(true)
    setSessionError('')
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
      setUser(null)
      setActiveView('Dashboard')
      setAuthMode('login')
    } catch (error) { setSessionError(error.message) } finally { setSigningOut(false) }
  }

  if (!sessionReady) return <main className="auth-shell"><p className="muted-copy">Checking your session...</p></main>
  if (!user) return <AuthForm mode={authMode} onModeChange={setAuthMode} onAuthenticated={setUser} apiState={apiState} />

  const navItems = ['Dashboard', 'Projects', user.role === 'student' ? 'My history' : 'Monitoring', 'Reports', ...(user.role === 'administrator' ? ['Accounts'] : [])]
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Main navigation">{navItems.map((item) => <button type="button" className={`nav-link ${activeView === item ? 'active' : ''}`} key={item} onClick={() => setActiveView(item)}>{item}</button>)}</nav>
        <SidebarProfile user={user} onChange={setUser} onSignOut={signOut} signingOut={signingOut} />
      </aside>
      <main className="main-content">
        <section className="page-heading"><h1>{activeView}</h1></section>
        {(apiState === 'offline' || apiState === 'database-unavailable') && <p className="form-alert" role="alert">The database is not connected. Check that MySQL and the backend server are running.</p>}
        {sessionError && <p className="form-alert" role="alert">{sessionError}</p>}
        {activeView === 'Dashboard' && <Dashboard stats={stats} projects={projects} user={user} />}
        {activeView === 'Projects' && <Projects user={user} projects={projects} users={users} onRefresh={loadWorkspace} />}
        {activeView === 'Reports' && <Reports stats={stats} projects={projects} canCompare={user.role !== 'student'} />}
        {activeView === 'Monitoring' && user.role !== 'student' && <Monitoring />}
        {activeView === 'My history' && <History />}
        {activeView === 'Accounts' && user.role === 'administrator' && <AdministratorAccounts />}
        <footer className="page-footer">CSC204 Software Engineering <span>·</span> {user.role}</footer>
      </main>
    </div>
  )
}

export default App