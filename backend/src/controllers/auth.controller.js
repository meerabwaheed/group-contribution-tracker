const bcrypt = require('bcryptjs')
const { timingSafeEqual } = require('node:crypto')
const jwt = require('jsonwebtoken')
const pool = require('../config/database')
const { getJwtSecret } = require('../middleware/auth.middleware')

const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
  maxAge: 8 * 60 * 60 * 1000,
}

function createHttpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function verifySetupKey(providedKey) {
  const configuredKey = process.env.INITIAL_ADMIN_SETUP_KEY
  if (!configuredKey) throw createHttpError(503, 'Administrator setup is not configured on the server.')
  if (typeof providedKey !== 'string') return false
  const provided = Buffer.from(providedKey)
  const configured = Buffer.from(configuredKey)
  return provided.length === configured.length && timingSafeEqual(provided, configured)
}

function issueSession(response, user) {
  const token = jwt.sign({ sub: String(user.id) }, getJwtSecret(), { expiresIn: '8h' })
  response.cookie('gpct_session', token, sessionCookieOptions)
}

function publicUser(user) {
  return { id: user.id, fullName: user.full_name, email: user.email, role: user.role }
}

async function setupAdministrator(request, response, next) {
  let connection
  let lockAcquired = false
  try {
    if (!verifySetupKey(request.get('x-initial-admin-key'))) {
      return response.status(403).json({ error: 'The administrator setup key is invalid.' })
    }
    getJwtSecret()

    connection = await pool.getConnection()
    const [[lock]] = await connection.query('SELECT GET_LOCK(?, 10) AS acquired', ['gpct_initial_admin_setup'])
    lockAcquired = lock.acquired === 1
    if (!lockAcquired) throw createHttpError(503, 'Administrator setup is busy; try again shortly.')

    await connection.beginTransaction()
    const [existing] = await connection.query('SELECT id FROM users LIMIT 1')
    if (existing.length) throw createHttpError(409, 'Administrator setup has already been completed.')

    const { fullName, email, password } = request.validatedBody
    const passwordHash = await bcrypt.hash(password, 12)
    const [result] = await connection.execute(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES (?, ?, ?, 'administrator')`,
      [fullName, email, passwordHash],
    )
    const [[user]] = await connection.execute(
      'SELECT id, full_name, email, role FROM users WHERE id = ?',
      [result.insertId],
    )
    await connection.commit()
    issueSession(response, user)
    response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (connection) await connection.rollback().catch(() => {})
    next(error)
  } finally {
    if (connection) {
      if (lockAcquired) await connection.query('SELECT RELEASE_LOCK(?)', ['gpct_initial_admin_setup']).catch(() => {})
      connection.release()
    }
  }
}

async function login(request, response, next) {
  try {
    getJwtSecret()
    const { email, password } = request.validatedBody
    const [users] = await pool.execute(
      `SELECT id, full_name, email, role, password_hash
       FROM users WHERE email = ? AND is_active = TRUE LIMIT 1`,
      [email],
    )
    const user = users[0]
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return response.status(401).json({ error: 'Email or password is incorrect.' })
    }

    issueSession(response, user)
    response.json({ user: publicUser(user) })
  } catch (error) {
    next(error)
  }
}

function logout(request, response) {
  response.clearCookie('gpct_session', { ...sessionCookieOptions, maxAge: undefined })
  response.status(204).end()
}

function currentUser(request, response) {
  response.json({ user: publicUser(request.user) })
}

async function updateProfile(request, response, next) {
  try {
    const { fullName } = request.validatedBody
    await pool.execute('UPDATE users SET full_name = ? WHERE id = ?', [fullName, request.user.id])
    response.json({ user: publicUser({ ...request.user, full_name: fullName }) })
  } catch (error) { next(error) }
}

async function listUsers(request, response, next) {
  try {
    const [users] = await pool.query(
      `SELECT id, full_name, email, role, github_username, is_active, created_at
       FROM users ORDER BY full_name, id`,
    )
    response.json({ users: users.map((user) => ({
      ...publicUser(user),
      githubUsername: user.github_username || '',
      isActive: Boolean(user.is_active),
      createdAt: user.created_at,
    })) })
  } catch (error) {
    next(error)
  }
}

async function createUser(request, response, next) {
  try {
    const { fullName, email, password, role, githubUsername = '' } = request.validatedBody
    const passwordHash = await bcrypt.hash(password, 12)
    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, password_hash, role, github_username) VALUES (?, ?, ?, ?, ?)',
      [fullName, email, passwordHash, role, githubUsername || null],
    )
    const [[user]] = await pool.execute(
      'SELECT id, full_name, email, role FROM users WHERE id = ?',
      [result.insertId],
    )
    response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return next(createHttpError(409, 'An account with this email already exists.'))
    next(error)
  }
}

async function updateUser(request, response, next) {
  try {
    const userId = Number(request.params.id)
    if (!Number.isInteger(userId) || userId <= 0) throw createHttpError(400, 'A valid account is required.')
    const body = request.validatedBody
    const fields = []
    const values = []
    if (body.email !== undefined) { fields.push('email = ?'); values.push(body.email) }
    if (body.role !== undefined) { fields.push('role = ?'); values.push(body.role) }
    if (body.isActive !== undefined) { fields.push('is_active = ?'); values.push(body.isActive) }
    if (body.githubUsername !== undefined) { fields.push('github_username = ?'); values.push(body.githubUsername || null) }
    values.push(userId)
    const [result] = await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ? AND role != 'administrator'`, values)
    if (!result.affectedRows) throw createHttpError(404, 'The account was not found or cannot be changed.')
    response.json({ user: { id: userId, ...body } })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return next(createHttpError(409, 'An account with this email already exists.'))
    next(error)
  }
}

module.exports = { setupAdministrator, login, logout, currentUser, updateProfile, listUsers, createUser, updateUser }