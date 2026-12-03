import express from 'express'
import request from 'supertest'
import axios from '../../api/node_modules/axios/index.js'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { pool } from '../../api/models/db.js'
import movieRouter from '../../api/routes/movieRouter.js'

vi.mock('../../api/node_modules/axios/index.js')
vi.mock('../../api/models/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}))

const app = express()
app.use('/api/movies', movieRouter)

describe('movieRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    pool.query.mockResolvedValue({ rows: [] })
    axios.get.mockResolvedValue({ data: { results: [] } })
  })

  test('routes popular movies to the popular controller', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/movie/popular')) {
        return Promise.resolve({ data: { results: [{ id: 1 }] } })
      }
      if (url.includes('/watch/providers')) {
        return Promise.resolve({ data: { results: {} } })
      }
      if (url.includes('/movie/now_playing')) {
        return Promise.resolve({ data: { results: [] } })
      }
      return Promise.resolve({ data: { results: [] } })
    })

    const response = await request(app).get('/api/movies/popular')

    expect(response.status).toBe(200)
    expect(response.body).toEqual([
      {
        id: 1,
        global_review_average: null,
        global_review_count: 0,
        friends_average: null,
        friends_review_count: 0,
        streaming: {
          available: false,
          link: null,
          providers: { flatrate: [], rent: [], buy: [] },
        },
        theatres: {
          in_theaters: false,
          region: 'FI',
        },
      },
    ])
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
  })

  test('routes searches and preserves the q query parameter', async () => {
    axios.get.mockResolvedValueOnce({ data: { results: [{ id: 2 }] } })

    const response = await request(app).get('/api/movies/search?q=star%20wars')

    expect(response.status).toBe(200)
    expect(response.body).toEqual([{ id: 2 }])
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/search/movie',
      {
        params: {
          api_key: undefined,
          query: 'star wars',
          language: 'fi-FI',
        },
      },
    )
  })

  test('routes movie IDs to the details controller', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/movie/550/videos')) {
        return Promise.resolve({ data: { results: [] } })
      }
      if (url.includes('/movie/550/watch/providers')) {
        return Promise.resolve({ data: { results: {} } })
      }
      if (url.includes('/movie/now_playing')) {
        return Promise.resolve({ data: { results: [] } })
      }
      if (url.includes('/movie/550')) {
        return Promise.resolve({ data: { id: 550, title: 'Fight Club' } })
      }
      return Promise.resolve({ data: { results: [] } })
    })

    const response = await request(app).get('/api/movies/550')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      id: 550,
      title: 'Fight Club',
      trailer: null,
      streaming: {
        available: false,
        link: null,
        providers: { flatrate: [], rent: [], buy: [] },
      },
      theatres: {
        in_theaters: false,
        region: 'FI',
      },
    })
  })
})