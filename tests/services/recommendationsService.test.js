import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { pool } from '../../api/models/db.js'
import {
  getRecommendationsForUser,
  parseLimit,
} from '../../api/services/recommendationsService.js'

vi.mock('axios')
vi.mock('../../api/models/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}))

const userFound = { rowCount: 1, rows: [{ id: 42 }] }

const historyRows = (...movieIds) => ({
  rows: movieIds.map((movieId) => ({ movie_id: movieId })),
})

// Määrittää käyttäjä-, katseluhistoria- ja lähtöelokuvakyselyiden vastaukset
const mockDatabase = ({ watchedIds = [], seedIds = [] } = {}) => {
  pool.query
    .mockResolvedValueOnce(userFound)
    .mockResolvedValueOnce(historyRows(...watchedIds))
    .mockResolvedValueOnce(historyRows(...seedIds))
}

describe('parseLimit', () => {
  it('palauttaa oletusarvon, kun limit puuttuu', () => {
    expect(parseLimit(undefined)).toBe(10)
  })

  it.each([
    ['1', 1],
    ['50', 50],
  ])('hyväksyy arvon %s', (value, expected) => {
    expect(parseLimit(value)).toBe(expected)
  })

  it.each(['', '0', '-1', '1.5', 'abc', '51'])(
    'hylkää arvon %s',
    (value) => {
      expect(() => parseLimit(value)).toThrow(
        expect.objectContaining({
          code: 'INVALID_LIMIT',
          status: 400,
        }),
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

  it('palauttaa USER_NOT_FOUND-virheen, kun käyttäjää ei löydy', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0, rows: [] })

    await expect(getRecommendationsForUser(999, 10)).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      status: 404,
    })

    expect(pool.query).toHaveBeenCalledTimes(1)
    expect(axios.get).not.toHaveBeenCalled()
  })

  it('hakee kaikki katsotut elokuvat ja enintään 10 viimeisintä lähtöelokuvaa', async () => {
    mockDatabase({ watchedIds: [100, 200], seedIds: [200, 100] })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(pool.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('SELECT DISTINCT movie_id'),
      [42],
    )
    expect(pool.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('ORDER BY watched_at DESC'),
      [42, 10],
    )
  })

  it('hakee TMDB-suositukset jokaiselle yksilölliselle lähtöelokuvalle', async () => {
    mockDatabase({ watchedIds: [100, 200], seedIds: [100, 100, 200] })
    axios.get
      .mockResolvedValueOnce({ data: { results: [] } })
      .mockResolvedValueOnce({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledTimes(2)
    expect(axios.get).toHaveBeenNthCalledWith(
      1,
      'https://api.themoviedb.org/3/movie/100/recommendations',
      {
        params: {
          api_key: 'test-api-key',
          language: 'fi-FI',
          page: '1',
        },
        timeout: 5000,
      },
    )
    expect(axios.get).toHaveBeenNthCalledWith(
      2,
      'https://api.themoviedb.org/3/movie/200/recommendations',
      expect.any(Object),
    )
  })

  it('käyttää suosittuja elokuvia fallbackina ilman katseluhistoriaa', async () => {
    mockDatabase()
    axios.get.mockResolvedValue({
      data: {
        results: [
          {
            id: 10,
            title: 'Suosittu elokuva',
            poster_path: '/poster.jpg',
            release_date: '2025-01-01',
            vote_average: 8,
          },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      {
        params: {
          api_key: 'test-api-key',
          language: 'fi-FI',
          page: '1',
        },
        timeout: 5000,
      },
    )
    expect(result).toEqual([
      {
        tmdbId: 10,
        title: 'Suosittu elokuva',
        posterPath: '/poster.jpg',
        releaseDate: '2025-01-01',
        voteAverage: 8,
      },
    ])
  })

  it('poistaa jo katsotut, virheelliset ja nimettömät elokuvat', async () => {
    mockDatabase({ watchedIds: [2, 3], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: 1, title: 'Sopiva', vote_average: 7 },
          { id: 2, title: 'Katsottu', vote_average: 9 },
          { id: '3', title: 'Virheellinen tunnus', vote_average: 10 },
          { id: 4, vote_average: 10 },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result).toEqual([
      {
        tmdbId: 1,
        title: 'Sopiva',
        posterPath: null,
        releaseDate: null,
        voteAverage: 7,
      },
    ])
  })

  it('järjestää elokuvat ensisijaisesti esiintymismäärän perusteella', async () => {
    mockDatabase({ watchedIds: [100, 200, 300], seedIds: [100, 200, 300] })
    axios.get
      .mockResolvedValueOnce({
        data: {
          results: [
            { id: 10, title: 'Yhteinen', vote_average: 6, vote_count: 10 },
            { id: 20, title: 'Harvinainen', vote_average: 10, vote_count: 1000 },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          results: [
            { id: 10, title: 'Yhteinen', vote_average: 7, vote_count: 20 },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          results: [
            { id: 10, title: 'Yhteinen', vote_average: 8, vote_count: 30 },
          ],
        },
      })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([10, 20])
    expect(result[0].voteAverage).toBe(8)
  })

  it('laskee saman elokuvan vain kerran yhden TMDB-vastauksen sisällä', async () => {
    mockDatabase({ watchedIds: [100, 200], seedIds: [100, 200] })
    axios.get
      .mockResolvedValueOnce({
        data: {
          results: [
            { id: 10, title: 'Duplikaatti', vote_average: 7 },
            { id: 10, title: 'Duplikaatti', vote_average: 7 },
            { id: 20, title: 'Toinen', vote_average: 9 },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          results: [{ id: 20, title: 'Toinen', vote_average: 9 }],
        },
      })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([20, 10])
  })

  it('ratkaisee esiintymismäärän tasatilanteen arvosanalla, äänimäärällä ja ID:llä', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: 30, title: 'C', vote_average: 8, vote_count: 100 },
          { id: 20, title: 'B', vote_average: 8, vote_count: 200 },
          { id: 10, title: 'A', vote_average: 9, vote_count: 10 },
          { id: 15, title: 'D', vote_average: 8, vote_count: 200 },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([10, 15, 20, 30])
  })

  it('rajaa palautettavien suositusten määrän limit-arvolla', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: 1, title: 'A', vote_average: 9 },
          { id: 2, title: 'B', vote_average: 8 },
          { id: 3, title: 'C', vote_average: 7 },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 2)

    expect(result).toHaveLength(2)
    expect(result.map((movie) => movie.tmdbId)).toEqual([1, 2])
  })

  it('käsittelee puuttuvan results-kentän tyhjänä listana', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({ data: {} })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([])
  })

  it('palauttaa null-arvot puuttuville valinnaisille DTO-kentille', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: { results: [{ id: 1, title: 'Elokuva' }] },
    })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([
      {
        tmdbId: 1,
        title: 'Elokuva',
        posterPath: null,
        releaseDate: null,
        voteAverage: null,
      },
    ])
  })

  it('palauttaa TMDB_TIMEOUT-virheen aikakatkaisusta', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockRejectedValue({ code: 'ECONNABORTED' })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_TIMEOUT',
      status: 504,
    })
  })

  it.each([401, 404, 429, 500, 503])(
    'palauttaa TMDB_UNAVAILABLE-virheen, kun suosituspyyntö palauttaa HTTP %i',
    async (status) => {
      mockDatabase({ watchedIds: [100], seedIds: [100] })
      axios.get.mockRejectedValue({
        response: {
          status,
          data: { status_message: 'TMDB request failed' },
        },
      })

      await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
        code: 'TMDB_UNAVAILABLE',
        status: 502,
        message: 'Recommendations are temporarily unavailable.',
      })
    },
  )

  it('palauttaa TMDB_TIMEOUT-virheen, jos yksi suosituspyynnöistä aikakatkaistaan', async () => {
    mockDatabase({ watchedIds: [100, 200], seedIds: [100, 200] })
    axios.get
      .mockResolvedValueOnce({ data: { results: [] } })
      .mockRejectedValueOnce({ code: 'ECONNABORTED' })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_TIMEOUT',
      status: 504,
    })
  })

  it('palauttaa TMDB_UNAVAILABLE-virheen, kun popular-fallback epäonnistuu', async () => {
    mockDatabase()
    axios.get.mockRejectedValue({
      response: {
        status: 503,
      },
    })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_UNAVAILABLE',
      status: 502,
    })
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
  })

  it('palauttaa TMDB_TIMEOUT-virheen, kun popular-fallback aikakatkaistaan', async () => {
    mockDatabase()
    axios.get.mockRejectedValue({ code: 'ECONNABORTED' })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_TIMEOUT',
      status: 504,
    })
  })


  it('ei kutsu TMDB:tä, jos käyttäjän tarkistava tietokantakysely epäonnistuu', async () => {
    const databaseError = new Error('Database connection failed')
    pool.query.mockRejectedValueOnce(databaseError)

    await expect(getRecommendationsForUser(42, 10)).rejects.toBe(databaseError)
    expect(pool.query).toHaveBeenCalledTimes(1)
    expect(axios.get).not.toHaveBeenCalled()
  })

  it('välittää katseluhistorian tietokantavirheen eikä kutsu TMDB:tä', async () => {
    const databaseError = new Error('Watch history query failed')
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockRejectedValueOnce(databaseError)
      .mockResolvedValueOnce(historyRows(100))

    await expect(getRecommendationsForUser(42, 10)).rejects.toBe(databaseError)
    expect(axios.get).not.toHaveBeenCalled()
  })

  it('palauttaa TMDB_UNAVAILABLE-virheen verkkovirheestä ilman HTTP-vastausta', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockRejectedValue({
      code: 'ENETUNREACH',
      request: {},
      message: 'Network is unreachable',
    })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      name: 'RecommendationError',
      code: 'TMDB_UNAVAILABLE',
      status: 502,
      message: 'Recommendations are temporarily unavailable.',
    })
  })

  it.each(['ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN'])(
    'palauttaa TMDB_UNAVAILABLE-virheen yhteysvirheestä %s',
    async (code) => {
      mockDatabase({ watchedIds: [100], seedIds: [100] })
      axios.get.mockRejectedValue({ code })

      await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
        code: 'TMDB_UNAVAILABLE',
        status: 502,
      })
    },
  )

  it('palauttaa TMDB_UNAVAILABLE-virheen virheellisestä JSON-vastauksesta', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockRejectedValue(new SyntaxError('Unexpected token'))

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_UNAVAILABLE',
      status: 502,
    })
  })

  it('ei palauta osittaista tulosta, jos myöhempi rinnakkainen TMDB-pyyntö epäonnistuu', async () => {
    mockDatabase({ watchedIds: [100, 200, 300], seedIds: [100, 200, 300] })
    axios.get
      .mockResolvedValueOnce({
        data: { results: [{ id: 10, title: 'Ensimmäinen suositus' }] },
      })
      .mockRejectedValueOnce({ response: { status: 500 } })
      .mockResolvedValueOnce({
        data: { results: [{ id: 30, title: 'Kolmas suositus' }] },
      })

    await expect(getRecommendationsForUser(42, 10)).rejects.toMatchObject({
      code: 'TMDB_UNAVAILABLE',
      status: 502,
    })
    expect(axios.get).toHaveBeenCalledTimes(3)
  })

  it('säilyttää alkuperäisen aikakatkaisuvirheen RecommendationErrorin causena', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    const timeoutError = { code: 'ECONNABORTED', message: 'timeout exceeded' }
    axios.get.mockRejectedValue(timeoutError)

    try {
      await getRecommendationsForUser(42, 10)
      throw new Error('Pyynnön odotettiin epäonnistuvan')
    } catch (error) {
      expect(error).toMatchObject({
        code: 'TMDB_TIMEOUT',
        status: 504,
        cause: timeoutError,
      })
    }
  })

  it('säilyttää alkuperäisen TMDB-virheen RecommendationErrorin causena', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    const tmdbError = { response: { status: 503 } }
    axios.get.mockRejectedValue(tmdbError)

    try {
      await getRecommendationsForUser(42, 10)
      throw new Error('Pyynnön odotettiin epäonnistuvan')
    } catch (error) {
      expect(error).toMatchObject({
        code: 'TMDB_UNAVAILABLE',
        status: 502,
        cause: tmdbError,
      })
    }
  })

  it.each([
    ['null-vastauksen', null],
    ['undefined-vastauksen', undefined],
    ['merkkijonovastauksen', 'invalid response'],
    ['numerovastauksen', 123],
    ['taulukkovastauksen', []],
  ])('käsittelee virheellisen TMDB-datan %s tyhjänä tuloksena', async (_label, data) => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({ data })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([])
  })

  it.each([
    ['null-arvon', null],
    ['objektin', {}],
    ['merkkijonon', 'invalid results'],
    ['numeron', 123],
  ])('käsittelee virheellisen results-kentän %s tyhjänä listana', async (_label, results) => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({ data: { results } })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([])
  })

  it('ohittaa null-, undefined- ja primitiiviset elokuvarivit', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          null,
          undefined,
          'invalid movie',
          123,
          { id: 10, title: 'Kelvollinen elokuva', vote_average: 8 },
        ],
      },
    })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([
      {
        tmdbId: 10,
        title: 'Kelvollinen elokuva',
        posterPath: null,
        releaseDate: null,
        voteAverage: 8,
      },
    ])
  })

  it('muuntaa virheelliset valinnaiset DTO-kentät turvallisiksi arvoiksi', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [{
          id: 10,
          title: 'Elokuva',
          poster_path: null,
          release_date: '',
          vote_average: '8.5',
        }],
      },
    })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([
      {
        tmdbId: 10,
        title: 'Elokuva',
        posterPath: null,
        releaseDate: null,
        voteAverage: null,
      },
    ])
  })

  it('käsittelee virheellisen popular-fallback-vastauksen tyhjänä tuloksena', async () => {
    mockDatabase()
    axios.get.mockResolvedValue({ data: { results: 'invalid results' } })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([])
  })


  it.each([
    ['puuttuvan', { title: 'Tunnus puuttuu' }],
    ['null-arvoisen', { id: null, title: 'Null-tunnus' }],
    ['nolla-arvoisen', { id: 0, title: 'Nollatunnus' }],
    ['negatiivisen', { id: -10, title: 'Negatiivinen tunnus' }],
    ['desimaalimuotoisen', { id: 1.5, title: 'Desimaalitunnus' }],
    ['merkkijonomuotoisen', { id: '10', title: 'Merkkijonotunnus' }],
    ['NaN-arvoisen', { id: Number.NaN, title: 'NaN-tunnus' }],
    ['Infinity-arvoisen', { id: Number.POSITIVE_INFINITY, title: 'Infinity-tunnus' }],
  ])('ohittaa %s TMDB-ID:n', async (_label, movie) => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({ data: { results: [movie] } })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([])
  })

  it('poistaa virheelliset katseluhistorian ID:t ennen TMDB-pyyntöjä', async () => {
    mockDatabase({
      watchedIds: [100, null, 0, -1, 'abc'],
      seedIds: [100, null, 0, -1, 'abc', 100],
    })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledTimes(1)
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it('käyttää popular-fallbackia, jos historiassa on vain virheellisiä ID-arvoja', async () => {
    mockDatabase({
      watchedIds: [null, 0, -1, 'abc'],
      seedIds: [null, 0, -1, 'abc'],
    })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
  })

  it.each([
    ['puuttuvan', undefined],
    ['null-arvoisen', null],
    ['merkkijonomuotoisen', '8.5'],
    ['NaN-arvoisen', Number.NaN],
    ['Infinity-arvoisen', Number.POSITIVE_INFINITY],
    ['negatiivisen', -1],
    ['yli kymmenen olevan', 10.1],
  ])('muuntaa %s vote_average-arvon null-arvoksi', async (_label, voteAverage) => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [{ id: 10, title: 'Elokuva', vote_average: voteAverage }],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result[0].voteAverage).toBeNull()
  })

  it.each([0, 5.5, 10])(
    'säilyttää kelvollisen vote_average-arvon %s',
    async (voteAverage) => {
      mockDatabase({ watchedIds: [100], seedIds: [100] })
      axios.get.mockResolvedValue({
        data: {
          results: [{ id: 10, title: 'Elokuva', vote_average: voteAverage }],
        },
      })

      const result = await getRecommendationsForUser(42, 10)

      expect(result[0].voteAverage).toBe(voteAverage)
    },
  )

  it('käsittelee virheelliset arvosanat nollana järjestyksessä', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: 10, title: 'NaN', vote_average: Number.NaN, vote_count: 1000 },
          { id: 20, title: 'Liian suuri', vote_average: 11, vote_count: 1000 },
          { id: 30, title: 'Kelvollinen', vote_average: 1, vote_count: 1 },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([30, 10, 20])
  })

  it.each([
    ['puuttuvan', undefined],
    ['null-arvoisen', null],
    ['merkkijonomuotoisen', '100'],
    ['NaN-arvoisen', Number.NaN],
    ['Infinity-arvoisen', Number.POSITIVE_INFINITY],
    ['negatiivisen', -1],
  ])('käsittelee %s vote_count-arvon nollana', async (_label, voteCount) => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({
      data: {
        results: [
          { id: 10, title: 'Virheellinen', vote_average: 8, vote_count: voteCount },
          { id: 20, title: 'Kelvollinen', vote_average: 8, vote_count: 1 },
        ],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([20, 10])
  })


  it('ohittaa virheelliset katseluhistorian rivit ja käyttää vain kelvollisia ID-arvoja', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({
        rows: [
          null,
          undefined,
          'virheellinen rivi',
          123,
          {},
          { movie_id: null },
          { movie_id: 0 },
          { movie_id: -1 },
          { movie_id: 'abc' },
          { movie_id: 100 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          null,
          undefined,
          'virheellinen rivi',
          123,
          {},
          { movie_id: null },
          { movie_id: 0 },
          { movie_id: -1 },
          { movie_id: 'abc' },
          { movie_id: 100 },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it.each([
    ['puuttuvan rows-kentän', {}],
    ['null-arvoisen rows-kentän', { rows: null }],
    ['objektimuotoisen rows-kentän', { rows: {} }],
    ['merkkijonomuotoisen rows-kentän', { rows: 'invalid rows' }],
  ])('käsittelee lähtöhistorian %s tyhjänä historiana', async (_label, seedResult) => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows())
      .mockResolvedValueOnce(seedResult)
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
  })

  it.each([
    ['puuttuvan rows-kentän', {}],
    ['null-arvoisen rows-kentän', { rows: null }],
    ['objektimuotoisen rows-kentän', { rows: {} }],
    ['merkkijonomuotoisen rows-kentän', { rows: 'invalid rows' }],
  ])('käsittelee katsottujen elokuvien %s tyhjänä listana', async (_label, watchedResult) => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(watchedResult)
      .mockResolvedValueOnce(historyRows(100))
    axios.get.mockResolvedValue({
      data: {
        results: [{ id: 200, title: 'Suositus', vote_average: 8 }],
      },
    })

    await expect(getRecommendationsForUser(42, 10)).resolves.toEqual([
      {
        tmdbId: 200,
        title: 'Suositus',
        posterPath: null,
        releaseDate: null,
        voteAverage: 8,
      },
    ])
  })

  it('poistaa lähtöhistorian duplikaatit myös numero- ja merkkijonomuotojen välillä', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100))
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 100 },
          { movie_id: '100' },
          { movie_id: 100 },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it('ei lisää virheellisistä katseluhistorian riveistä NaN-arvoa suodatusjoukkoon', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({
        rows: [{}, { movie_id: 'abc' }, { movie_id: Number.NaN }],
      })
      .mockResolvedValueOnce(historyRows(100))
    axios.get.mockResolvedValue({
      data: {
        results: [{ id: 200, title: 'Kelvollinen suositus' }],
      },
    })

    const result = await getRecommendationsForUser(42, 10)

    expect(result.map((movie) => movie.tmdbId)).toEqual([200])
  })


  it.each([
    ['puuttuvan katselupäivän', undefined],
    ['null-arvoisen katselupäivän', null],
    ['tyhjän katselupäivän', ''],
    ['virheellisen päivämäärämerkkijonon', 'ei-päivämäärä'],
    ['mahdottoman päivämäärän', '2026-02-30T12:00:00.000Z'],
    ['numeerisen katselupäivän', 12345],
    ['objektimuotoisen katselupäivän', { value: '2026-01-01' }],
  ])('käsittelee rivin, jolla on %s, movie_id-arvon perusteella', async (_label, watchedAt) => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({
        rows: [{ movie_id: 100, watched_at: watchedAt }],
      })
      .mockResolvedValueOnce({
        rows: [{ movie_id: 100, watched_at: watchedAt }],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it('ohittaa virheellisen historiarivin riippumatta kelvollisesta katselupäivästä', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 'abc', watched_at: '2026-12-01T10:00:00.000Z' },
          { movie_id: 100, watched_at: 'virheellinen päivämäärä' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 'abc', watched_at: '2026-12-01T10:00:00.000Z' },
          { movie_id: 100, watched_at: 'virheellinen päivämäärä' },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it('poistaa lähtöelokuvien duplikaatit, vaikka katselupäivät poikkeavat tai ovat virheellisiä', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100))
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 100, watched_at: '2026-12-01T10:00:00.000Z' },
          { movie_id: 100, watched_at: null },
          { movie_id: '100', watched_at: 'ei-päivämäärä' },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it('käyttää popular-fallbackia, jos virheellisiä katselupäiviä sisältävillä riveillä ei ole kelvollisia ID-arvoja', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({
        rows: [
          { movie_id: null, watched_at: 'ei-päivämäärä' },
          { movie_id: -1, watched_at: null },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { movie_id: null, watched_at: 'ei-päivämäärä' },
          { movie_id: -1, watched_at: null },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/popular',
      expect.any(Object),
    )
  })


  it('käyttää tietokannan palauttamaa katseluhistorian järjestystä TMDB-pyyntöihin', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100, 200, 300))
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 300, watched_at: '2026-12-03T10:00:00.000Z' },
          { movie_id: 200, watched_at: '2026-12-02T10:00:00.000Z' },
          { movie_id: 100, watched_at: '2026-12-01T10:00:00.000Z' },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    expect(axios.get).toHaveBeenNthCalledWith(
      1,
      'https://api.themoviedb.org/3/movie/300/recommendations',
      expect.any(Object),
    )
    expect(axios.get).toHaveBeenNthCalledWith(
      2,
      'https://api.themoviedb.org/3/movie/200/recommendations',
      expect.any(Object),
    )
    expect(axios.get).toHaveBeenNthCalledWith(
      3,
      'https://api.themoviedb.org/3/movie/100/recommendations',
      expect.any(Object),
    )
  })

  it.each([
    [
      'vanhimmasta uusimpaan',
      [
        { movie_id: 100, watched_at: '2026-12-01T10:00:00.000Z' },
        { movie_id: 200, watched_at: '2026-12-02T10:00:00.000Z' },
      ],
      [100, 200],
    ],
    [
      'satunnaisessa järjestyksessä',
      [
        { movie_id: 300, watched_at: '2026-12-03T10:00:00.000Z' },
        { movie_id: 100, watched_at: '2026-12-01T10:00:00.000Z' },
        { movie_id: 200, watched_at: '2026-12-02T10:00:00.000Z' },
      ],
      [300, 100, 200],
    ],
    [
      'samoilla katselupäivillä',
      [
        { movie_id: 200, watched_at: '2026-12-01T10:00:00.000Z' },
        { movie_id: 100, watched_at: '2026-12-01T10:00:00.000Z' },
      ],
      [200, 100],
    ],
  ])('ei järjestä uudelleen tietokannan palauttamaa historiaa, kun järjestys on %s', async (_label, rows, expectedIds) => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce({ rows })
      .mockResolvedValueOnce({ rows })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    const calledIds = axios.get.mock.calls.map(([url]) =>
      Number(url.match(/\/movie\/(\d+)\/recommendations$/)?.[1]),
    )
    expect(calledIds).toEqual(expectedIds)
  })

  it('säilyttää ensimmäisen esiintymän järjestyksen poistaessaan historian duplikaatit', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100, 200, 300))
      .mockResolvedValueOnce({
        rows: [
          { movie_id: 200, watched_at: '2026-12-03T10:00:00.000Z' },
          { movie_id: 100, watched_at: '2026-12-02T10:00:00.000Z' },
          { movie_id: 200, watched_at: '2026-12-01T10:00:00.000Z' },
          { movie_id: 300, watched_at: '2026-11-30T10:00:00.000Z' },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    const calledIds = axios.get.mock.calls.map(([url]) =>
      Number(url.match(/\/movie\/(\d+)\/recommendations$/)?.[1]),
    )
    expect(calledIds).toEqual([200, 100, 300])
  })

  it('säilyttää kelvollisten rivien keskinäisen järjestyksen virheellisten rivien poistamisen jälkeen', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100, 200, 300))
      .mockResolvedValueOnce({
        rows: [
          null,
          { movie_id: 300, watched_at: '2026-12-03T10:00:00.000Z' },
          { movie_id: 'abc', watched_at: '2026-12-02T10:00:00.000Z' },
          { movie_id: 100, watched_at: null },
          'virheellinen rivi',
          { movie_id: 200, watched_at: 'ei-päivämäärä' },
        ],
      })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    const calledIds = axios.get.mock.calls.map(([url]) =>
      Number(url.match(/\/movie\/(\d+)\/recommendations$/)?.[1]),
    )
    expect(calledIds).toEqual([300, 100, 200])
  })

  it('varmistaa SQL-kyselyn järjestävän historian katselupäivän mukaan laskevasti ennen rajausta', async () => {
    mockDatabase({ watchedIds: [100], seedIds: [100] })
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    const seedQuery = pool.query.mock.calls[2][0]
    expect(seedQuery).toMatch(/ORDER BY\s+watched_at\s+DESC/i)
    expect(seedQuery).toMatch(/LIMIT\s+\$2/i)
    expect(seedQuery.indexOf('ORDER BY')).toBeLessThan(seedQuery.indexOf('LIMIT'))
    expect(pool.query.mock.calls[2][1]).toEqual([42, 10])
  })

  it('ei käytä suodatuskyselyn rivijärjestystä lähtöelokuvien järjestyksenä', async () => {
    pool.query
      .mockResolvedValueOnce(userFound)
      .mockResolvedValueOnce(historyRows(100, 200, 300))
      .mockResolvedValueOnce(historyRows(300, 100, 200))
    axios.get.mockResolvedValue({ data: { results: [] } })

    await getRecommendationsForUser(42, 10)

    const calledIds = axios.get.mock.calls.map(([url]) =>
      Number(url.match(/\/movie\/(\d+)\/recommendations$/)?.[1]),
    )
    expect(calledIds).toEqual([300, 100, 200])
  })

})
