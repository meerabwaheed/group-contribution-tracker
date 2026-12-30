const express = require('express')
const authController = require('../controllers/auth.controller')
const { requireAuth, requireRole } = require('../middleware/auth.middleware')
const validate = require('../middleware/validate.middleware')
const {
  administratorSetupSchema,
  loginSchema,
  createUserSchema,
  accountUpdateSchema,
  profileSchema,
} = require('../validation/auth.schemas')

const router = express.Router()

router.post('/setup/administrator', validate(administratorSetupSchema), authController.setupAdministrator)
router.post('/login', validate(loginSchema), authController.login)
router.post('/logout', authController.logout)
router.get('/me', requireAuth, authController.currentUser)
router.patch('/me', requireAuth, validate(profileSchema), authController.updateProfile)
router.get('/users', requireAuth, requireRole('administrator', 'instructor'), authController.listUsers)
router.post('/users', requireAuth, requireRole('administrator'), validate(createUserSchema), authController.createUser)
router.patch('/users/:id', requireAuth, requireRole('administrator'), validate(accountUpdateSchema), authController.updateUser)

module.exports = router