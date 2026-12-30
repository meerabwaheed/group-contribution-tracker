const express = require('express')
const { z } = require('zod')
const projectController = require('../controllers/project.controller')
const monitoringController = require('../controllers/monitoring.controller')
const { requireAuth, requireRole } = require('../middleware/auth.middleware')

const router = express.Router()

function validate(schema) {
  return (request, response, next) => {
    const result = schema.safeParse(request.body)
    if (!result.success) return response.status(400).json({ error: result.error.issues[0]?.message || 'The request data is invalid.' })
    request.validatedBody = result.data
    next()
  }
}

const projectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(''),
  repositoryUrl: z.string().trim().max(500).optional().default(''),
  memberIds: z.array(z.number().int().positive()).optional().default([]),
})

const taskSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).optional().default(''),
  assigneeId: z.number().int().positive().nullable().optional().default(null),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().default(null),
})

const taskUpdateSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']),
  progress: z.number().int().min(0).max(100),
})

router.use(requireAuth)
router.get('/dashboard', projectController.dashboard)
router.get('/history', monitoringController.history)
router.get('/monitoring', requireRole('administrator', 'instructor'), monitoringController.monitoring)
router.get('/alerts', monitoringController.listAlerts)
router.post('/alerts/check', requireRole('administrator', 'instructor'), monitoringController.checkAlerts)
router.get('/', projectController.listProjects)
router.post('/', requireRole('administrator', 'instructor'), validate(projectSchema), projectController.createProject)
router.get('/:id', projectController.getProject)
router.patch('/:id', requireRole('administrator', 'instructor'), validate(projectSchema.partial()), projectController.updateProject)
router.delete('/:id', requireRole('administrator', 'instructor'), projectController.deleteProject)
router.post('/:id/members', requireRole('administrator', 'instructor'), projectController.addMember)
router.delete('/:id/members/:userId', requireRole('administrator', 'instructor'), projectController.removeMember)
router.post('/:id/tasks', validate(taskSchema), projectController.createTask)
router.patch('/tasks/:id', validate(taskUpdateSchema), projectController.updateTask)
router.post('/:id/github/sync', projectController.syncGitHub)

module.exports = router
