import { beforeEach, expect, test, vi } from 'vitest'
import { pool } from '../../api/models/db.js'
import {
  getMovieReviews,
  saveMyReview,
  getUserReviews,
} from '../../api/controllers/reviewController.js'

vi.mock('../../api/models/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}))

const createResponse = () => ({
  status: vi.fn().mockReturnThis(),
  json: vi.fn(),
})

const groupReviewRows = [
  {
    group_id: 10,
    group_name: 'Friends',
    id: 8,
    user_id: 2,
    username: 'other',
    visibility: 'public',
  },
  {
    group_id: 20,
    group_name: 'Family',
    id: 8,
    user_id: 2,
    username: 'other',
    visibility: 'public',
  },
]

beforeEach(() => {
  vi.clearAllMocks()
})

test('returns group reviews separately for each active shared group', async () => {
  const response = createResponse()
  pool.query
    .mockResolvedValueOnce({
      rows: [{ review_count: 1, average_rating: 4 }],
    })
    .mockResolvedValueOnce({ rows: [{ id: 8, user_id: 2, username: 'other' }] })
    .mockResolvedValueOnce({ rows: groupReviewRows })
    .mockResolvedValueOnce({
      rows: [{ id: 3, rating: 5, comment: 'Great', created_at: 'date' }],
    })

  await getMovieReviews(
    { params: { tmdbId: '123' }, user: { id: 1, username: 'me' } },
    response,
    vi.fn()
  )

  expect(response.status).toHaveBeenCalledWith(200)
  expect(response.json).toHaveBeenCalledWith(
    expect.objectContaining({
      group_reviews: [
        {
          group_id: 10,
          group_name: 'Friends',
          reviews: [expect.objectContaining({ id: 8, visibility: 'public' })],
        },
        {
          group_id: 20,
          group_name: 'Family',
          reviews: [expect.objectContaining({ id: 8, visibility: 'public' })],
        },
      ],
    })
  )

  const groupQuery = pool.query.mock.calls[2][0]
  expect(groupQuery).toContain('gm_other.status = \'active\'')
  expect(groupQuery).toContain('gm_me.status = \'active\'')
  expect(groupQuery).toContain('PARTITION BY g.id')
})

test('returns an empty group_reviews list to anonymous users', async () => {
  const response = createResponse()
  pool.query
    .mockResolvedValueOnce({
      rows: [{ review_count: 0, average_rating: null }],
    })
    .mockResolvedValueOnce({ rows: [] })

  await getMovieReviews({ params: { tmdbId: '123' } }, response, vi.fn())

  expect(response.json).toHaveBeenCalledWith(
    expect.objectContaining({ group_reviews: [] })
  )
  expect(pool.query).toHaveBeenCalledTimes(2)
})

test('creates or updates a review with private group visibility', async () => {
  const response = createResponse()
  pool.query
    .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
    .mockResolvedValueOnce({
      rows: [{
        id: 12,
        rating: 4,
        comment: 'Hyvä',
        visibility: 'private',
        created_at: 'date',
        inserted: true,
      }],
    })

  await saveMyReview(
    {
      params: { tmdbId: '123' },
      user: { id: 7, username: 'matti' },
      body: { rating: 4, comment: 'Hyvä', visibility: 'private' },
    },
    response,
    vi.fn()
  )

  expect(response.status).toHaveBeenCalledWith(201)
  expect(pool.query.mock.calls[1][1]).toEqual([7, 123, 4, 'Hyvä', 'private'])
  expect(pool.query.mock.calls[1][0]).toContain('visibility = EXCLUDED.visibility')
})

test('rejects an invalid review visibility', async () => {
  const response = createResponse()

  await saveMyReview(
    {
      params: { tmdbId: '123' },
      user: { id: 7, username: 'matti' },
      body: { rating: 4, comment: '', visibility: 'secret' },
    },
    response,
    vi.fn()
  )

  expect(response.status).toHaveBeenCalledWith(400)
  expect(response.json).toHaveBeenCalledWith({
    message: 'Virheellinen arvostelun näkyvyys',
  })
  expect(pool.query).not.toHaveBeenCalled()
})

test('profiles include public and shared group review visibility rules', async () => {
  const response = createResponse()
  pool.query.mockResolvedValueOnce({ rows: [] })

  await getUserReviews(
    {
      params: { userId: '7' },
      user: { id: 3 },
    },
    response,
    vi.fn()
  )

  expect(response.status).toHaveBeenCalledWith(200)
  expect(response.json).toHaveBeenCalledWith([])
  const [query, parameters] = pool.query.mock.calls[0]
  expect(query).toContain('r.visibility = \'public\'')
  expect(query).toContain('r.visibility IN (\'private\', \'shared\')')
  expect(parameters).toEqual([7, 3, 100])
})
