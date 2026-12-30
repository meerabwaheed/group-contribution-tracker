// Contribution score (0-100): 60% from the student's share of the project's completed
// tasks and 40% from their share of the project's matched GitHub commits.
const TASK_WEIGHT = 60
const COMMIT_WEIGHT = 40

function scoreMembers(members) {
  const totalCompleted = members.reduce((sum, member) => sum + member.completedTasks, 0)
  const totalCommits = members.reduce((sum, member) => sum + member.commits, 0)

  return members
    .map((member) => {
      const taskScore = totalCompleted ? (member.completedTasks / totalCompleted) * TASK_WEIGHT : 0
      const commitScore = totalCommits ? (member.commits / totalCommits) * COMMIT_WEIGHT : 0
      return { ...member, score: Math.round(taskScore + commitScore) }
    })
    .sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName))
}

// Reads the task number from commit messages such as "task-12: add login" or "Task #12".
function findTaskId(message) {
  const match = String(message || '').match(/\btask[\s#-]*(\d+)\b/i)
  return match ? Number(match[1]) : null
}

module.exports = { scoreMembers, findTaskId }
