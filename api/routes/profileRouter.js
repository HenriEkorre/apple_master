import { Router } from 'express'
import { getProfile } from '../controllers/profileController.js'
import { getUserRecommendations } from '../controllers/recommendationsController.js'

const router = Router()

router.get(
  '/:id/recommendations',
  (req, res, next) => {
    console.log('Suositusreitti saavutettiin:', {
      id: req.params.id,
      limit: req.query.limit,
    })

    next()
  },
  getUserRecommendations
)

// Palauttaa valitulle käyttäjälle suositellut elokuvat
router.get('/:id/recommendations', getUserRecommendations)

// Palauttaa valitun käyttäjän profiilin
router.get('/:id', getProfile)

export default router
