const test = require('node:test')
const assert = require('node:assert/strict')
const { scoreMembers, findTaskId } = require('../src/services/scoring')

const member = (fullName, completedTasks, commits) => ({ fullName, completedTasks, commits })

test('splits the score by share of tasks (60) and commits (40)', () => {
  const [first, second] = scoreMembers([member('Sara', 1, 1), member('Ali', 3, 1)])
  assert.deepEqual([first.fullName, first.score], ['Ali', 65])
  assert.deepEqual([second.fullName, second.score], ['Sara', 35])
})

test('gives zero when there is no work yet', () => {
  assert.deepEqual(scoreMembers([member('Ali', 0, 0)]).map((row) => row.score), [0])
  assert.deepEqual(scoreMembers([]), [])
})

test('counts only tasks while there are no commits', () => {
  assert.equal(scoreMembers([member('Ali', 2, 0)])[0].score, 60)
})

test('finds task numbers in commit messages', () => {
  assert.equal(findTaskId('task-12: add login'), 12)
  assert.equal(findTaskId('Fix header (Task #7)'), 7)
  assert.equal(findTaskId('Merge pull request #5'), null)
  assert.equal(findTaskId(null), null)
})
