import argon2 from 'argon2'
import { issueCookie } from '../middleware/authMiddleware.js'
import { pool } from '../models/db.js'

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

    const result = await pool.query(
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

    const deleteResult = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [userId],
    )

    if (deleteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Käyttäjää ei löytynyt' })
    }

    return res.status(200).json({ message: 'Tili poistettu pysyvästi' })
  } catch (error) {
    return next(error)
  }
}
