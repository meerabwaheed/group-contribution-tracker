import { useEffect, useState } from 'react'
import { apiRequest } from './api.js'

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date'
}

export function Alerts({ canCheck }) {
  const [alerts, setAlerts] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    try { setAlerts((await apiRequest('/projects/alerts')).alerts) } catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, [])

  async function check() {
    setError('')
    try {
      const result = await apiRequest('/projects/alerts/check', { method: 'POST' })
      await load()
      setMessage(`${result.created} new alert${result.created === 1 ? '' : 's'}, ${result.emailed} emailed.`)
    } catch (e) { setError(e.message) }
  }

  if (!canCheck && !alerts.length && !error) return null
  return (
    <section className="panel stacked-panel">
      <div className="panel-heading"><h2>Inactivity alerts</h2>{canCheck && <button className="secondary-button" type="button" onClick={check}>Check now</button>}</div>
      {message && <p className="form-success" role="status">{message}</p>}
      {error && <p className="form-alert" role="alert">{error}</p>}
      {alerts.length ? <div className="user-list">{alerts.map((alert) => <div className="user-row" key={alert.id}><div><strong>{alert.message}</strong><span>{alert.projectName}</span></div><span className="status-tag warning">{alert.daysInactive} days</span></div>)}</div> : <p className="muted-copy">No open alerts.</p>}
    </section>
  )
}

export function ScoreTable({ members, inactivityDays }) {
  if (!members.length) return <p className="muted-copy">Add students to this project to see their scores.</p>
  return (
    <div className={`report-table ${inactivityDays ? 'with-activity' : ''}`}>
      <div className="report-row report-head"><strong>Student</strong><strong>Score</strong><strong>Tasks done</strong><strong>Commits</strong>{inactivityDays && <strong>Last active</strong>}</div>
      {members.map((row) => <div className="report-row" key={row.userId}><span>{row.fullName}</span><span className="score"><strong>{row.score}/100</strong><span className="progress-track"><span style={{ width: `${row.score}%` }} /></span></span><span>{row.completedTasks} of {row.assignedTasks}</span><span>{row.commits}</span>{inactivityDays && <span className={row.daysInactive >= inactivityDays ? 'inactive' : ''}>{row.daysInactive === 0 ? 'Today' : `${row.daysInactive} day${row.daysInactive === 1 ? '' : 's'} ago`}</span>}</div>)}
    </div>
  )
}

export function Monitoring() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { apiRequest('/projects/monitoring').then(setData).catch((e) => setError(e.message)) }, [])

  if (error) return <p className="form-alert" role="alert">{error}</p>
  if (!data) return <p className="muted-copy">Loading...</p>
  return (
    <>
      {!data.projects.length && <section className="panel"><p className="muted-copy">Create a project to compare its students here.</p></section>}
      {data.projects.map((project) => (
        <section className="panel stacked-panel" key={project.id}>
          <div className="panel-heading"><h2>{project.name}</h2><span className="panel-count">{project.progress}% complete</span></div>
          <ScoreTable members={project.members} inactivityDays={data.inactivityDays} />
        </section>
      ))}
      <Alerts canCheck />
    </>
  )
}

export function History() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { apiRequest('/projects/history').then(setData).catch((e) => setError(e.message)) }, [])

  if (error) return <p className="form-alert" role="alert">{error}</p>
  if (!data) return <p className="muted-copy">Loading...</p>
  return (
    <>
      <section className="panel stacked-panel">
        <div className="panel-heading"><h2>My scores</h2></div>
        {data.scores.length ? <div className="report-table"><div className="report-row report-head"><strong>Project</strong><strong>Score</strong><strong>Tasks done</strong><strong>Commits</strong></div>{data.scores.map((row) => <div className="report-row" key={row.projectId}><span>{row.projectName}</span><strong>{row.score}/100</strong><span>{row.completedTasks} of {row.assignedTasks}</span><span>{row.commits}</span></div>)}</div> : <p className="muted-copy">You are not in a project yet.</p>}
      </section>
      <section className="panel stacked-panel">
        <div className="panel-heading"><h2>My activity</h2><span className="panel-count">{data.events.length} entries</span></div>
        {data.events.length ? <div className="user-list">{data.events.map((event) => <div className="user-row" key={event.key}><div><strong>{event.title}</strong><span>{event.type} · {event.projectName}</span></div><span className="panel-count">{formatDate(event.happenedAt)}</span></div>)}</div> : <p className="muted-copy">Completed tasks and synced commits appear here.</p>}
      </section>
    </>
  )
}

export function Reports({ stats, projects, canCompare }) {
  const [scores, setScores] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (canCompare) apiRequest('/projects/monitoring').then((data) => setScores(data.projects)).catch((e) => setError(e.message))
  }, [canCompare])

  return (
    <>
      <section className="panel stacked-panel">
        <div className="panel-heading"><h2>Workspace summary</h2><button className="secondary-button" type="button" onClick={() => window.print()}>Print report</button></div>
        <p className="muted-copy">{formatDate(new Date())}</p>
        <div className="report-summary"><div><span>Overall progress</span><strong>{stats.progress}%</strong></div><div><span>Completed tasks</span><strong>{stats.completedTasks}</strong></div><div><span>GitHub commits</span><strong>{stats.commits}</strong></div></div>
        <div className="report-table"><div className="report-row report-head"><strong>Project</strong><strong>Members</strong><strong>Status</strong><strong>Repository</strong></div>{projects.map((project) => <div className="report-row" key={project.id}><span>{project.name}</span><span>{project.members.length}</span><span className="capitalize">{project.status}</span><span>{project.repositoryUrl ? 'Linked' : 'Not linked'}</span></div>)}</div>
      </section>
      {error && <p className="form-alert" role="alert">{error}</p>}
      {scores.map((project) => <section className="panel stacked-panel" key={project.id}><div className="panel-heading"><h2>{project.name}: contributions</h2><span className="panel-count">60% tasks · 40% commits</span></div><ScoreTable members={project.members} /></section>)}
    </>
  )
}
