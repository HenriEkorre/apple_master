import {
  getRecommendationsForUser,
  parseLimit,
  RecommendationError,
} from '../services/recommendationsService.js'

// Palauttaa käyttäjälle suositellut elokuvat
export const getUserRecommendations = async (req, res, next) => {
  try {
    const userId = req.params.id

    // Käyttäjätunnuksen on oltava positiivinen kokonaisluku
    if (!/^\d+$/.test(String(userId)) || Number(userId) < 1) {
      return res.status(400).json({
        error: {
          code: 'INVALID_USER_ID',
          message: 'User id must be a positive integer.',
        },
      })
    }

    const parsedUserId = Number(userId)
    const limit = parseLimit(req.query.limit)
    const recommendations = await getRecommendationsForUser(parsedUserId, limit)

    return res.status(200).json({
      userId: parsedUserId,
      recommendations,
      count: recommendations.length,
    })
  } catch (error) {
    // Palauttaa tunnetut suositusvirheet niille määritetyllä tilakoodilla
    if (error instanceof RecommendationError) {
      return res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
        },
      })
    }

    return next(error)
  }
}
