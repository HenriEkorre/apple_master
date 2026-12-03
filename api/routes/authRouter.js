import express from 'express'
import { registerUser, loginUser, deleteAccount, changePassword, requestPasswordReset, resetPassword } from '../controllers/authController.js'
import {
  protect,
  cookieName,
  cookieOptions,
} from '../middleware/authMiddleware.js'

const router = express.Router()

// POST /api/auth/register
router.post('/register', registerUser)

// POST /api/auth/login
router.post('/login', loginUser)

router.post('/forgot-password', requestPasswordReset)

router.get('/me', protect, (req, res) => res.json({ user: req.user }))

// PATCH /api/auth/password
router.patch('/password', protect, changePassword)

// DELETE /api/auth/account
router.delete('/account', protect, deleteAccount)

router.post('/reset-password', resetPassword)

router.post('/logout', (req, res) => {
  res.clearCookie(cookieName, cookieOptions)
  res.json({ message: 'Kirjauduttu ulos' })
})

export default router
