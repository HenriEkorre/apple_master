import axios from 'axios'
import { pool } from '../models/db.js'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50
const RECOMMENDATION_SEED_LIMIT = 10
const TMDB_TIMEOUT_MS = 5000

// Suosituspyynnöissä käytettävä virhetyyppi
export class RecommendationError extends Error {
  constructor(code, message, status, cause) {
    super(message, { cause })
    this.name = 'RecommendationError'
    this.code = code
    this.status = status
  }
}

// Validoi pyydetyn suositusten enimmäismäärän
export const parseLimit = (rawLimit) => {
  if (rawLimit === undefined) return DEFAULT_LIMIT

  if (!/^\d+$/.test(String(rawLimit))) {
    throw new RecommendationError(
      'INVALID_LIMIT',
      'Limit must be an integer between 1 and 50.',
      400,
    )
  }

  const limit = Number(rawLimit)

  if (limit < 1 || limit > MAX_LIMIT) {
    throw new RecommendationError(
      'INVALID_LIMIT',
      'Limit must be an integer between 1 and 50.',
      400,
    )
  }

  return limit
}

// Lähettää pyynnön TMDB-rajapintaan
const tmdbFetch = async (path, params = {}) => {
  const apiKey = process.env.TMDB_API_KEY

  if (!apiKey) throw new Error('TMDB_API_KEY is not configured')

  try {
    const response = await axios.get(`https://api.themoviedb.org/3${path}`, {
      params: { api_key: apiKey, ...params },
      timeout: TMDB_TIMEOUT_MS,
    })

    return response.data
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      throw new RecommendationError(
        'TMDB_TIMEOUT',
        'Recommendations are temporarily unavailable.',
        504,
        error,
      )
    }

    throw new RecommendationError(
      'TMDB_UNAVAILABLE',
      'Recommendations are temporarily unavailable.',
      502,
      error,
    )
  }
}

// Hyväksyy vain positiiviset kokonaisluvut TMDB-tunnuksiksi
const isValidTmdbId = (value) => Number.isInteger(value) && value > 0

// Palauttaa kelvollisen TMDB-arvosanan tai vertailussa käytettävän oletusarvon
const getVoteAverage = (movie, fallback = 0) =>
  Number.isFinite(movie?.vote_average) &&
  movie.vote_average >= 0 &&
  movie.vote_average <= 10
    ? movie.vote_average
    : fallback

// Palauttaa kelvollisen äänimäärän tai nollan
const getVoteCount = (movie) =>
  Number.isFinite(movie?.vote_count) && movie.vote_count >= 0
    ? movie.vote_count
    : 0

// Muuntaa TMDB-elokuvan sovelluksen käyttämään vastausmuotoon
const toDto = (movie) => ({
  tmdbId: movie.id,
  title: movie.title,
  posterPath: movie.poster_path ?? null,
  releaseDate: movie.release_date || null,
  voteAverage: getVoteAverage(movie, null),
})

// Suodattaa, järjestää ja rajaa suositukset
const buildRecommendations = (payloads, watchedIds, limit) => {
  const recommendations = new Map()

  for (const payload of payloads) {
    // Sama elokuva lasketaan vain kerran yhden lähtöelokuvan suosituksista
    const seenInPayload = new Set()
    const results = Array.isArray(payload?.results) ? payload.results : []

    for (const movie of results) {
      if (
        !movie ||
        typeof movie !== 'object' ||
        !isValidTmdbId(movie.id) ||
        watchedIds.has(movie.id) ||
        !movie.title ||
        seenInPayload.has(movie.id)
      ) {
        continue
      }

      seenInPayload.add(movie.id)
      const previous = recommendations.get(movie.id)

      if (previous) {
        previous.recommendationCount += 1

        if (
          getVoteAverage(movie) >
          getVoteAverage(previous.movie)
        ) {
          previous.movie = movie
        }
      } else {
        recommendations.set(movie.id, {
          movie,
          recommendationCount: 1,
        })
      }
    }
  }

  return [...recommendations.values()]
    .sort((a, b) =>
      b.recommendationCount - a.recommendationCount ||
      getVoteAverage(b.movie) - getVoteAverage(a.movie) ||
      getVoteCount(b.movie) - getVoteCount(a.movie) ||
      a.movie.id - b.movie.id,
    )
    .slice(0, limit)
    .map(({ movie }) => toDto(movie))
}

// Palauttaa käyttäjälle katseluhistorian perusteella muodostetut suositukset
export const getRecommendationsForUser = async (userId, limit) => {
  const user = await pool.query(
    'SELECT id FROM users WHERE id = $1',
    [userId],
  )

  if (!user || user.rowCount !== 1) {
    throw new RecommendationError(
      'USER_NOT_FOUND',
      'User was not found.',
      404,
    )
  }

  // Hakee kaikki katsotut tunnukset suodatusta varten ja uusimmat lähtöelokuvat
  const [watchedResult, seedResult] = await Promise.all([
    pool.query(
      `SELECT DISTINCT movie_id
       FROM watch_history
       WHERE user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT movie_id
       FROM watch_history
       WHERE user_id = $1
       ORDER BY watched_at DESC
       LIMIT $2`,
      [userId, RECOMMENDATION_SEED_LIMIT],
    ),
  ])

  const watchedRows = Array.isArray(watchedResult?.rows)
    ? watchedResult.rows
    : []
  const seedRows = Array.isArray(seedResult?.rows)
    ? seedResult.rows
    : []

  const watchedIds = new Set(
    watchedRows
      .filter((row) => row && typeof row === 'object')
      .map((row) => Number(row.movie_id))
      .filter(isValidTmdbId),
  )
  const seedIds = [...new Set(
    seedRows
      .filter((row) => row && typeof row === 'object')
      .map((row) => Number(row.movie_id))
      .filter(isValidTmdbId),
  )]

  // Ilman katseluhistoriaa käytetään TMDB:n suosittuja elokuvia fallbackina
  if (seedIds.length === 0) {
    const popular = await tmdbFetch('/movie/popular', {
      language: 'fi-FI',
      page: '1',
    })

    return buildRecommendations([popular], watchedIds, limit)
  }

  const payloads = await Promise.all(
    seedIds.map((tmdbId) =>
      tmdbFetch(`/movie/${tmdbId}/recommendations`, {
        language: 'fi-FI',
        page: '1',
      }),
    ),
  )

  return buildRecommendations(payloads, watchedIds, limit)
}
