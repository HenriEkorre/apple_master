import nodemailer from 'nodemailer'
import { MailtrapTransport } from 'mailtrap'

const token = process.env.MAILTRAP_TOKEN

const transport = token
  ? nodemailer.createTransport(
      MailtrapTransport({
        token,
      })
    )
  : null

const sender = {
  address: 'hello@demomailtrap.co',
  name: 'Elokuvasovellus',
}

export async function sendPasswordResetEmail(toEmail, resetUrl) {
  if (!transport) {
    console.log(`[DEV] Salasanan palautuslinkki (${toEmail}): ${resetUrl}`)
    return
  }

  try {
    const info = await transport.sendMail({
      from: sender,
      to: toEmail,
      subject: 'Salasanan palautus',
      text: `Aseta uusi salasana tästä linkistä: ${resetUrl}`,
      category: 'Password Reset',
    })
    console.log('Mailtrap lähetetty:', info?.messageId || info)
  } catch (err) {
    console.error('Mailtrap lähetysvirhe:', err?.message || err)
    throw err
  }
}