import nodemailer from 'nodemailer'

const transport =
  process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: 'smtp-relay.brevo.com',
        port: 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })
    : null

export async function sendPasswordResetEmail(toEmail, resetUrl) {
  if (!transport) {
    console.log(`[DEV] Salasanan palautuslinkki (${toEmail}): ${resetUrl}`)
    return
  }

  await transport.sendMail({
    from: `"Elokuvasovellus" <${process.env.SMTP_FROM}>`,
    to: toEmail,
    subject: 'Salasanan palautus',
    text: `Aseta uusi salasana tästä linkistä: ${resetUrl}`,
  })
}