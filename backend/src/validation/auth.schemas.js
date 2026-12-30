const { z } = require('zod')

const emailSchema = z.string().trim().email().max(255).transform((email) => email.toLowerCase())
const passwordSchema = z.string().min(10).max(128)

const administratorSetupSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
})

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
})

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(['instructor', 'student']),
  githubUsername: z.string().trim().max(39).optional().default(''),
})

const accountUpdateSchema = z.object({
  email: emailSchema.optional(),
  role: z.enum(['instructor', 'student']).optional(),
  isActive: z.boolean().optional(),
  githubUsername: z.string().trim().max(39).optional(),
}).refine((value) => Object.keys(value).length > 0, 'At least one account field is required.')

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'The name must have at least 2 characters.').max(120),
})

module.exports = { profileSchema, administratorSetupSchema, loginSchema, createUserSchema, accountUpdateSchema }