import { Router } from 'express'
import { getProfile } from '../controllers/profileController.js'
import { getUserRecommendations } from '../controllers/recommendationsController.js'

const router = Router()

// Palauttaa valitulle käyttäjälle suositellut elokuvat
router.get('/:id/recommendations', getUserRecommendations)

// Palauttaa valitun käyttäjän profiilin
router.get('/:id', getProfile)

export default router