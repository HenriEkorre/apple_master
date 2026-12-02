import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { pool } from '../../api/models/db.js'
import {
  getRecommendationsForUser,
  parseLimit,
} from '../../api/services/recommendationsService.js'

vi.mock('axios')
vi.mock('../../api/models/db.js', () => ({ pool: { query: vi.fn() } }))

const userFound = { rowCount: 1, rows: [{ id: 42 }] }
const idRows = (...ids) => ({
  rows: ids.map((id) => ({ tmdb_movie_id: id })),
})
const movie = (id, overrides = {}) => ({
  id,
  title: `Elokuva ${id}`,
  vote_average: 8,
  vote_count: 100,
  ...overrides,
})

const mockDatabase = ({
  knownIds = [],
  listIds = [],
  reviews = [],
} = {}) => {
  pool.query
    .mockResolvedValueOnce(userFound)
    .mockResolvedValueOnce(idRows(...knownIds))
    .mockResolvedValueOnce(idRows(...listIds))
    .mockResolvedValueOnce({ rows: reviews })
}

const mockTmdbResults = (results) => {
  axios.get.mockResolvedValue({ data: { results } })
}

const recommendationIds = () =>
  axios.get.mock.calls
    .map(([url]) => url.match(/\/movie\/(\d+)\/recommendations$/)?.[1])
    .filter(Boolean)
    .map(Number)

describe('parseLimit', () => {
  it('käyttää oletusarvoa 10', () => {
    expect(parseLimit(undefined)).toBe(10)
  })

  it.each(['0', '-1', 'abc', '51'])(
    'hylkää virheellisen limit-arvon %s',
    (value) => {
      expect(() => parseLimit(value)).toThrow(
        expect.objectContaining({ code: 'INVALID_LIMIT', status: 400 }),
      )
    },
  )
})

describe('getRecommendationsForUser', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    process.env.TMDB_API_KEY = 'test-api-key'
  })

  afterEach(() => {
    delete process.env.TMDB_API_KEY
  })

  it('palauttaa 404-virheen, jos käyttäjää ei löydy', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] })

    await expect(getRecommendationsForUser(999, 10)).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      status: 404,
    })
  })

  it('käyttää listoja ja hyviä arvioita lähtöelokuvina', async () => {
    mockDatabase({
      listIds: [100, 200],
      reviews: [{ tmdb_movie_id: 300, rating: '5.0' }],
    })
    mockTmdbResults([])

    await getRecommendationsForUser(42, 10)

    // Viiden tähden arvio saa suurimman painon.
    expect(recommendationIds()).toEqual([300, 100, 200])
  })

  it('listakysely laskee saman elokuvan vain kerran ennen LIMIT-rajausta', async () => {
    mockDatabase({ listIds: [603] })
    mockTmdbResults([])

    await getRecommendationsForUser(42, 10)

    const listQuery = pool.query.mock.calls[2][0]
    expect(listQuery).toMatch(/GROUP BY\s+lm\.tmdb_movie_id/i)
    expect(listQuery).toMatch(/MAX\s*\(\s*lm\.added_at\s*\)/i)
    expect(listQuery.indexOf('GROUP BY')).toBeLessThan(
      listQuery.indexOf('LIMIT'),
    )
  })

  it('tekee vain yhden TMDB-pyynnön samasta elokuvasta usealla listalla', async () => {
    mockDatabase({ listIds: [603, 603, 603] })
    mockTmdbResults([])

    await getRecommendationsForUser(42, 10)

    expect(recommendationIds()).toEqual([603])
    expect(axios.get).toHaveBeenCalledOnce()
  })

  it('yhdistää saman elokuvan listan ja arvion painot', async () => {
    mockDatabase({
      listIds: [100, 200],
      reviews: [{ tmdb_movie_id: 100, rating: '5.0' }],
    })
    axios.get
      .mockResolvedValueOnce({ data: { results: [movie(10)] } })
      .mockResolvedValueOnce({ data: { results: [movie(20)] } })

    const result = await getRecommendationsForUser(42, 10)

    expect(recommendationIds()).toEqual([100, 200])
    expect(result.map((item) => item.tmdbId)).toEqual([10, 20])
  })

  it('poistaa katsotut, listatut ja arvioidut elokuvat tuloksista', async () => {
    mockDatabase({ knownIds: [1, 2, 3], listIds: [100] })
    mockTmdbResults([movie(1), movie(2), movie(3), movie(4)])

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((item) => item.tmdbId)).toEqual([4])
  })

  it('käyttää suosittuja elokuvia, jos käyttäjällä ei ole lähtöelokuvia', async () => {
    mockDatabase()
    mockTmdbResults([movie(10)])

    const result = await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
    expect(result[0].tmdbId).toBe(10)
  })

  it('järjestää suositukset ensin painotetun esiintymisen mukaan', async () => {
    mockDatabase({
      listIds: [100],
      reviews: [{ tmdb_movie_id: 200, rating: '5.0' }],
    })
    // Painavampi arvioitu lähtöelokuva (200) käsitellään ensin ja suosittelee elokuvaa 20.
    axios.get
      .mockResolvedValueOnce({ data: { results: [movie(20)] } })
      .mockResolvedValueOnce({ data: { results: [movie(10)] } })

    const result = await getRecommendationsForUser(42, 10)

    expect(recommendationIds()).toEqual([200, 100])
    expect(result.map((item) => item.tmdbId)).toEqual([20, 10])
  })

  it('poistaa TMDB-tulosten duplikaatit', async () => {
    mockDatabase({ listIds: [100, 200] })
    axios.get
      .mockResolvedValueOnce({
        data: { results: [movie(10), movie(10), movie(20)] },
      })
      .mockResolvedValueOnce({ data: { results: [movie(20)] } })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((item) => item.tmdbId)).toEqual([20, 10])
  })

  it('rajaa tulosten määrän limit-arvolla', async () => {
    mockDatabase({ listIds: [100] })
    mockTmdbResults([movie(1), movie(2), movie(3)])

    const result = await getRecommendationsForUser(42, 2)

    expect(result).toHaveLength(2)
  })

  it.each([401, 500, 503])(
    'muuntaa TMDB:n HTTP %i -virheen 502-virheeksi',
    async (status) => {
      mockDatabase({ listIds: [100] })
      axios.get.mockRejectedValue({ response: { status } })

      await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
        code: 'TMDB_UNAVAILABLE',
        status: 502,
      })
    },
  )

  it('muuntaa TMDB:n aikakatkaisun 504-virheeksi', async () => {
    mockDatabase({ listIds: [100] })
    axios.get.mockRejectedValue({ code: 'ECONNABORTED' })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_TIMEOUT',
      status: 504,
    })
  })
})
