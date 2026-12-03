import argon2 from 'argon2'
import crypto from 'crypto'
import { issueCookie } from '../middleware/authMiddleware.js'
import { pool } from '../models/db.js'
import { sendPasswordResetEmail } from '../services/emailService.js' 


const RESET_TOKEN_TTL_MINUTES = 30

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

function createResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = hashResetToken(rawToken)
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000)

  return { rawToken, tokenHash, expiresAt }
}


// 1. REKISTERÖITYMINEN
export const registerUser = async (req, res, next) => {
  try {
    const { username, email, password } = req.body

    // Tarkistetaan, että kaikki vaaditut kentät on annettu
    if (!username || !email || !password) {
      return res.status(400).json({
        error: 'Kaikki kentät (username, email, password) ovat pakollisia',
      })
    }

    // Tarkistetaan onko käyttäjänimi tai sähköposti jo olemassa
    const userExists = await pool.query(
      'SELECT id FROM users WHERE username = $1 OR email = $2',
      [username, email],
    )

    if (userExists.rows.length > 0) {
      return res
        .status(400)
        .json({ error: 'Käyttäjänimi tai sähköposti on jo varattu' })
    }

    // Hashataan salasana Argon2:lla
    const password_hash = await argon2.hash(password)

    // Tallennetaan käyttäjä kantaan
    const newUser = await pool.query(
      `INSERT INTO users (username, email, password_hash) 
       VALUES ($1, $2, $3) RETURNING id, username, created_at`,
      [username, email, password_hash],
    )

    // Palautetaan vastauksessa VAIN turvalliset/julkiset tiedot
    res.status(201).json({
      message: 'Rekisteröityminen onnistui!',
    })
  } catch (error) {
    if (
      error.code === '23505' ||
			error.code?.startsWith('SQLITE_CONSTRAINT')
    )
      return res
        .status(409)
        .json({ error: 'Sähköposti tai käyttäjänimi on jo käytössä' })

    next(error)
  }
}

// 2. KIRJAUTUMINEN
export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: 'Sähköposti ja salasana vaaditaan' })
    }

    // Etsitään käyttäjä sähköpostin perusteella
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [
      email,
    ])

    if (result.rows.length === 0) {
      return res
        .status(401)
        .json({ error: 'Virheellinen sähköposti tai salasana' })
    }

    const user = result.rows[0]

    // Tarkistetaan salasana Argon2:n verify-funktiolla
    const isMatch = await argon2.verify(user.password_hash, password)
    if (!isMatch) {
      return res
        .status(401)
        .json({ error: 'Virheellinen sähköposti tai salasana' })
    }

    issueCookie(res, user)
    res.json({
      user: { id: user.id, username: user.username, email: user.email },
    })
  } catch (error) {
    next(error)
  }
}

const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128

// 3. SALASANAN VAIHTO
export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: 'Kirjautuminen vaaditaan' })
    }

    const { currentPassword, newPassword } = req.body

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        error: 'Nykyinen ja uusi salasana vaaditaan',
      })
    }

    if (
      newPassword.length < MIN_PASSWORD_LENGTH ||
      newPassword.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        error: `Uuden salasanan on oltava ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} merkkiä pitkä`,
      })
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        error: 'Uusi salasana ei voi olla sama kuin nykyinen',
      })
    }

    const result = await pool.query(
      'SELECT id, password_hash FROM users WHERE id = $1',
      [userId],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Käyttäjää ei löytynyt' })
    }

    const isMatch = await argon2.verify(
      result.rows[0].password_hash,
      currentPassword,
    )

    if (!isMatch) {
      return res.status(401).json({ error: 'Nykyinen salasana on virheellinen' })
    }

    const newPasswordHash = await argon2.hash(newPassword)

    await pool.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [newPasswordHash, userId],
    )

    return res.status(200).json({ message: 'Salasana vaihdettu onnistuneesti' })
  } catch (error) {
    return next(error)
  }
}

// 4. TILIN POISTO
export const deleteAccount = async (req, res, next) => {
  const client = await pool.connect()
  try {
    const userId = req.user?.id
    if (!userId) {
      return res.status(401).json({ error: 'Kirjautuminen vaaditaan' })
    }

    const password = req.body?.password

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({
        error: 'Nykyinen salasana vaaditaan tilin poistamiseen',
      })
    }

    const result = await client.query(
      'SELECT id, password_hash FROM users WHERE id = $1',
      [userId],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Käyttäjää ei löytynyt' })
    }

    const isMatch = await argon2.verify(result.rows[0].password_hash, password)

    if (!isMatch) {
      return res.status(401).json({ error: 'Virheellinen salasana' })
    }

    await client.query('BEGIN')

    const adminGroupsResult = await client.query(
      `SELECT
         gm.group_id,
         g.name,
         (
           SELECT COUNT(*)
           FROM group_members other_gm
           WHERE other_gm.group_id = gm.group_id
             AND other_gm.user_id <> $1
             AND other_gm.status = 'active'
         )::int AS other_members,
         (
           SELECT COUNT(*)
           FROM group_members other_admin
           WHERE other_admin.group_id = gm.group_id
             AND other_admin.user_id <> $1
             AND other_admin.role = 'admin'
             AND other_admin.status = 'active'
         )::int AS other_admins,
         (
           SELECT other_admin.user_id
           FROM group_members other_admin
           WHERE other_admin.group_id = gm.group_id
             AND other_admin.user_id <> $1
             AND other_admin.role = 'admin'
             AND other_admin.status = 'active'
           ORDER BY other_admin.id ASC
           LIMIT 1
         ) AS fallback_admin_id
       FROM group_members gm
       JOIN groups g ON g.id = gm.group_id
       WHERE gm.user_id = $1
         AND gm.role = 'admin'
         AND gm.status = 'active'`,
      [userId],
    )

    const blockingGroups = adminGroupsResult.rows.filter(
      (row) => row.other_members > 0 && row.other_admins === 0,
    )

    if (blockingGroups.length > 0) {
      await client.query('ROLLBACK')
      return res.status(409).json({
        error:
          'Nimeä ensin toinen ylläpitäjä ryhmiin, joissa olet ainoa ylläpitäjä, ennen tilin poistamista',
        groups: blockingGroups.map((g) => ({ id: g.group_id, name: g.name })),
      })
    }

    for (const row of adminGroupsResult.rows) {
      if (row.other_members === 0) {
        await client.query('DELETE FROM group_members WHERE group_id = $1', [
          row.group_id,
        ])
        await client.query('DELETE FROM groups WHERE id = $1', [row.group_id])
      } else if (row.fallback_admin_id) {
        await client.query(
          'UPDATE groups SET creator_id = $1 WHERE id = $2 AND creator_id = $3',
          [row.fallback_admin_id, row.group_id, userId],
        )
      }
    }

    await client.query('DELETE FROM group_members WHERE user_id = $1', [userId])

    const deleteResult = await client.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [userId],
    )

    if (deleteResult.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'Käyttäjää ei löytynyt' })
    }

    await client.query('COMMIT')
    return res.status(200).json({ message: 'Tili poistettu pysyvästi' })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    return next(error)
  } finally {
    client.release()
  }
}

// 5. SALASANAN PALAUTUSPYYNTÖ 
export const requestPasswordReset = async (req, res, next) => {
  const genericMessage =
    'Jos sähköpostiosoite on rekisteröity, lähetimme ohjeet salasanan vaihtamiseen.'

  try {
    const rawEmail = req.body?.email
    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Sähköposti vaaditaan' })
    }

    const normalizedEmail = rawEmail.trim().toLowerCase()

    const userResult = await pool.query(
      'SELECT id, email FROM users WHERE LOWER(email) = $1',
      [normalizedEmail],
    )

    if (userResult.rows.length === 0) {
      return res.status(200).json({ message: genericMessage })
    }

    const user = userResult.rows[0]
    const { rawToken, tokenHash, expiresAt } = createResetToken()

    await pool.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL`,
      [user.id],
    )

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt],
    )

    const rawOrigin = (process.env.APP_ORIGIN || process.env.APP_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '')
    const resetUrl = `${rawOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`

    await sendPasswordResetEmail(user.email, resetUrl)

    return res.status(200).json({ message: genericMessage })
  } catch (error) {
    return next(error)
  }
}

export const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body

    if (typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({ error: 'Palautuslinkin tunniste puuttuu' })
    }

    if (
      typeof newPassword !== 'string' ||
      newPassword.length < MIN_PASSWORD_LENGTH ||
      newPassword.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        error: `Uuden salasanan on oltava ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} merkkiä pitkä`,
      })
    }

    const tokenHash = hashResetToken(token.trim())

    const tokenResult = await pool.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND used_at IS NULL
         AND expires_at > NOW()`,
      [tokenHash],
    )

    if (tokenResult.rows.length === 0) {
      return res
        .status(400)
        .json({ error: 'Linkki on virheellinen, jo käytetty tai vanhentunut' })
    }

    const { id: tokenId, user_id: userId } = tokenResult.rows[0]
    const newPasswordHash = await argon2.hash(newPassword)

    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [
      newPasswordHash,
      userId,
    ])

    await pool.query(
      'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1',
      [tokenId],
    )

    return res.status(200).json({ message: 'Salasana vaihdettu onnistuneesti' })
  } catch (error) {
    return next(error)
  }
}