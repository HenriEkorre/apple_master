import axios from 'axios'
import { pool } from '../models/db.js'
import { buildAvailabilityFields } from './availabilityService.js'

const DEFAULT_LIMIT = 10
const MAX_LIMIT = 50
const RECOMMENDATION_SEED_LIMIT = 10
const MAX_COMBINED_SEEDS = 20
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
const buildRecommendations = (weightedPayloads, excludedIds, limit) => {
  const recommendations = new Map()

  for (const { payload, weight } of weightedPayloads) {
    // Sama elokuva lasketaan vain kerran yhden lähtöelokuvan suosituksista
    const seenInPayload = new Set()
    const results = Array.isArray(payload?.results) ? payload.results : []

    for (const movie of results) {
      if (
        !movie ||
        typeof movie !== 'object' ||
        !isValidTmdbId(movie.id) ||
        excludedIds.has(movie.id) ||
        !movie.title ||
        seenInPayload.has(movie.id)
      ) {
        continue
      }

      seenInPayload.add(movie.id)
      const previous = recommendations.get(movie.id)

      if (previous) {
        previous.recommendationCount += weight

        if (
          getVoteAverage(movie) >
          getVoteAverage(previous.movie)
        ) {
          previous.movie = movie
        }
      } else {
        recommendations.set(movie.id, {
          movie,
          recommendationCount: weight,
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

// Lisää lähtöelokuvan painon ja yhdistää saman elokuvan eri lähteistä
const addSeed = (seeds, value, weight) => {
  const tmdbId = Number(value)
  if (!isValidTmdbId(tmdbId)) return
  seeds.set(tmdbId, (seeds.get(tmdbId) ?? 0) + weight)
}

const normalizeRows = (result) =>
  Array.isArray(result?.rows)
    ? result.rows.filter((row) => row && typeof row === 'object')
    : []

// Muodostaa suositukset käyttäjän omien listojen ja hyvien arvioiden perusteella
export const getRecommendationsForUser = async (userId, limit) => {
  const user = await pool.query('SELECT id FROM users WHERE id = $1', [userId])

  if (!user || user.rowCount !== 1) {
    throw new RecommendationError('USER_NOT_FOUND', 'User was not found.', 404)
  }

  const [knownResult, listResult, reviewResult] = await Promise.all([
    pool.query(
      `SELECT lm.tmdb_movie_id
       FROM list_movies lm
       JOIN lists l ON l.id = lm.list_id
       WHERE l.owner_type = 'user' AND l.owner_id = $1
       UNION
       SELECT tmdb_movie_id FROM reviews WHERE user_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT tmdb_movie_id
       FROM (
         SELECT lm.tmdb_movie_id, MAX(lm.added_at) AS latest_added_at
         FROM list_movies lm
         JOIN lists l ON l.id = lm.list_id
         WHERE l.owner_type = 'user' AND l.owner_id = $1
         GROUP BY lm.tmdb_movie_id
       ) user_list_movies
       ORDER BY latest_added_at DESC
       LIMIT $2`,
      [userId, RECOMMENDATION_SEED_LIMIT],
    ),
    pool.query(
      `SELECT tmdb_movie_id, rating
       FROM reviews
       WHERE user_id = $1 AND rating >= 4
       ORDER BY rating DESC, created_at DESC
       LIMIT $2`,
      [userId, RECOMMENDATION_SEED_LIMIT],
    ),
  ])

  const excludedIds = new Set(
    normalizeRows(knownResult)
      .map((row) => Number(row.tmdb_movie_id))
      .filter(isValidTmdbId),
  )
  const seeds = new Map()

  for (const row of normalizeRows(listResult)) {
    addSeed(seeds, row.tmdb_movie_id, 1)
  }

  for (const row of normalizeRows(reviewResult)) {
    const rating = Number(row.rating)
    addSeed(seeds, row.tmdb_movie_id, rating >= 4.5 ? 3 : 2)
  }

const weightedSeeds = [...seeds.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, MAX_COMBINED_SEEDS)

  const baseRecommendations =
    weightedSeeds.length === 0
      ? buildRecommendations(
          [
            {
              payload: await tmdbFetch('/movie/popular', {
                language: 'fi-FI',
                page: '1',
              }),
              weight: 1,
            },
          ],
          excludedIds,
          limit,
        )
      : buildRecommendations(
          await Promise.all(
            weightedSeeds.map(async ([tmdbId, weight]) => ({
              payload: await tmdbFetch(`/movie/${tmdbId}/recommendations`, {
                language: 'fi-FI',
                page: '1',
              }),
              weight,
            })),
          ),
          excludedIds,
          limit,
        )

  const apiKey = process.env.TMDB_API_KEY
  if (!apiKey) {
    return baseRecommendations
  }

  return Promise.all(
    baseRecommendations.map(async (item) => {
      const { streaming } = await buildAvailabilityFields(
        apiKey,
        item.tmdbId,
        new Set(),
      )

      return {
        ...item,
        streaming,
      }
    }),
  )

  const weightedPayloads = await Promise.all(
    weightedSeeds.map(async ([tmdbId, weight]) => ({
      payload: await tmdbFetch(`/movie/${tmdbId}/recommendations`, {
        language: 'fi-FI',
        page: '1',
      }),
      weight,
    })),
  )

  return buildRecommendations(weightedPayloads, excludedIds, limit)
}
