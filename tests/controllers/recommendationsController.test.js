import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getUserRecommendations } from '../../api/controllers/recommendationsController.js'
import {
  getRecommendationsForUser,
  RecommendationError,
} from '../../api/services/recommendationsService.js'

// Korvaa suosituspalvelun tietokanta- ja TMDB-logiikan mock-toteutuksella
vi.mock('../../api/services/recommendationsService.js', async () => {
  const actual = await vi.importActual('../../api/services/recommendationsService.js')

  return {
    ...actual,
    getRecommendationsForUser: vi.fn(),
  }
})

// Luo Express-vastauksen mock-toteutuksen
const createResponse = () => {
  const res = {}
  res.status = vi.fn(() => res)
  res.json = vi.fn(() => res)
  return res
}

describe('getUserRecommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('palauttaa suositukset ja tulosten määrän', async () => {
    const recommendations = [{ tmdbId: 603, title: 'The Matrix' }]
    getRecommendationsForUser.mockResolvedValue(recommendations)
    const req = { params: { id: '42' }, query: { limit: '1' } }
    const res = createResponse()
    const next = vi.fn()

    await getUserRecommendations(req, res, next)

    expect(getRecommendationsForUser).toHaveBeenCalledWith(42, 1)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      userId: 42,
      recommendations,
      count: 1,
    })
    expect(next).not.toHaveBeenCalled()
  })

  it('palauttaa tyhjän tuloksen onnistuneena vastauksena', async () => {
    getRecommendationsForUser.mockResolvedValue([])
    const req = { params: { id: '42' }, query: {} }
    const res = createResponse()

    await getUserRecommendations(req, res, vi.fn())

    expect(getRecommendationsForUser).toHaveBeenCalledWith(42, 10)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      userId: 42,
      recommendations: [],
      count: 0,
    })
  })

  it.each(['', '0', '-1', '1.5', 'abc'])(
    'hylkää virheellisen käyttäjätunnuksen %s',
    async (id) => {
      const req = { params: { id }, query: {} }
      const res = createResponse()

      await getUserRecommendations(req, res, vi.fn())

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'INVALID_USER_ID',
          message: 'User id must be a positive integer.',
        },
      })
      expect(getRecommendationsForUser).not.toHaveBeenCalled()
    },
  )

  it.each(['0', '-1', '1.5', 'abc', '51'])(
    'hylkää virheellisen limit-arvon %s',
    async (limit) => {
      const req = { params: { id: '42' }, query: { limit } }
      const res = createResponse()

      await getUserRecommendations(req, res, vi.fn())

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.json).toHaveBeenCalledWith({
        error: {
          code: 'INVALID_LIMIT',
          message: 'Limit must be an integer between 1 and 50.',
        },
      })
      expect(getRecommendationsForUser).not.toHaveBeenCalled()
    },
  )

  it.each(['1', '50'])(
    'hyväksyy limit-raja-arvon %s',
    async (limit) => {
      getRecommendationsForUser.mockResolvedValue([])
      const req = { params: { id: '42' }, query: { limit } }
      const res = createResponse()

      await getUserRecommendations(req, res, vi.fn())

      expect(getRecommendationsForUser).toHaveBeenCalledWith(42, Number(limit))
      expect(res.status).toHaveBeenCalledWith(200)
    },
  )

  it.each([
    [404, 'USER_NOT_FOUND', 'User was not found.'],
    [502, 'TMDB_UNAVAILABLE', 'Recommendations are temporarily unavailable.'],
    [504, 'TMDB_TIMEOUT', 'Recommendations are temporarily unavailable.'],
  ])(
    'palauttaa tunnetun virheen statuskoodilla %i',
    async (status, code, message) => {
      getRecommendationsForUser.mockRejectedValue(
        new RecommendationError(code, message, status),
      )
      const req = { params: { id: '42' }, query: {} }
      const res = createResponse()
      const next = vi.fn()

      await getUserRecommendations(req, res, next)

      expect(res.status).toHaveBeenCalledWith(status)
      expect(res.json).toHaveBeenCalledWith({ error: { code, message } })
      expect(next).not.toHaveBeenCalled()
    },
  )

  it('välittää odottamattoman virheen Expressin virheenkäsittelijälle', async () => {
    const error = new Error('Unexpected error')
    getRecommendationsForUser.mockRejectedValue(error)
    const req = { params: { id: '42' }, query: {} }
    const res = createResponse()
    const next = vi.fn()

    await getUserRecommendations(req, res, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(res.status).not.toHaveBeenCalled()
    expect(res.json).not.toHaveBeenCalled()
  })
})
