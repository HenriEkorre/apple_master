import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  getProfile: vi.fn(),
  getUserRecommendations: vi.fn(),
}))

vi.mock('express', () => ({
  Router: vi.fn(() => ({ get: mocks.get })),
}))
vi.mock('../../api/controllers/profileController.js', () => ({
  getProfile: mocks.getProfile,
}))
vi.mock('../../api/controllers/recommendationsController.js', () => ({
  getUserRecommendations: mocks.getUserRecommendations,
}))

describe('profileRouter', () => {
  beforeEach(() => {
    vi.resetModules()
    mocks.get.mockClear()
  })

  it('rekisteröi suositusreitin ennen yleistä profiilireittiä', async () => {
    await import('../../api/routes/profileRouter.js')

    expect(mocks.get).toHaveBeenNthCalledWith(
      1,
      '/:id/recommendations',
      mocks.getUserRecommendations,
    )
    expect(mocks.get).toHaveBeenNthCalledWith(
      2,
      '/:id',
      mocks.getProfile,
    )
  })
})
