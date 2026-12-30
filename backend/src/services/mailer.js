// Email is optional: it is only used when SMTP_HOST is set in backend/.env.
let transport

function getTransport() {
  if (!process.env.SMTP_HOST) return null
  if (!transport) {
    const nodemailer = require('nodemailer')
    const port = Number(process.env.SMTP_PORT) || 587
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    })
  }
  return transport
}

async function sendMail({ to, subject, text }) {
  const mailer = getTransport()
  if (!mailer) return false
  await mailer.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text })
  return true
}

module.exports = { sendMail }
