import axios from 'axios'
import { pool } from '../models/db.js'

const attachReviewRatings = async (movies, userId) => {
  if (movies.length === 0) return movies

  const result = await pool.query(
    `WITH friend_reviewers AS (
       SELECT DISTINCT gm_other.user_id
       FROM group_members gm_me
       JOIN group_members gm_other ON gm_other.group_id = gm_me.group_id
       WHERE gm_me.user_id = $2
         AND gm_me.status = 'active'
         AND gm_other.status = 'active'
         AND gm_other.user_id <> $2
     )
     SELECT r.tmdb_movie_id,
            ROUND(AVG(r.rating) FILTER (
              WHERE r.visibility = 'public'
            ), 1)::float8 AS global_review_average,
            COUNT(*) FILTER (
              WHERE r.visibility = 'public'
            )::int AS global_review_count,
            ROUND(AVG(r.rating) FILTER (
              WHERE friend_reviewers.user_id IS NOT NULL
                AND r.visibility IN ('public', 'private')
            ), 1)::float8 AS friends_average,
            COUNT(*) FILTER (
              WHERE friend_reviewers.user_id IS NOT NULL
                AND r.visibility IN ('public', 'private')
            )::int AS friends_review_count
     FROM reviews r
     LEFT JOIN friend_reviewers ON friend_reviewers.user_id = r.user_id
     WHERE r.tmdb_movie_id = ANY($1::int[])
     GROUP BY r.tmdb_movie_id`,
    [movies.map((movie) => movie.id), userId]
  )

  const ratingsByMovieId = new Map(
    result.rows.map((row) => [row.tmdb_movie_id, row])
  )

  return movies.map((movie) => {
    const ratings = ratingsByMovieId.get(movie.id)
    return {
      ...movie,
      global_review_average: ratings?.global_review_average ?? null,
      global_review_count: ratings?.global_review_count ?? 0,
      friends_average: ratings?.friends_average ?? null,
      friends_review_count: ratings?.friends_review_count ?? 0,
    }
  })
}

const WATCH_PROVIDERS_TTL_MS = 24 * 60 * 60 * 1000 // 24 tuntia
const TMDB_LOGO_BASE_URL = 'https://image.tmdb.org/t/p/w92'
const watchProvidersCache = new Map()

const NOW_PLAYING_TTL_MS = 24 * 60 * 60 * 1000 // 24 tuntia
let nowPlayingCache = {
  movieIds: null,
  dates: null,
  expiresAt: 0,
}

const formatWatchProviders = (providers = []) =>
  providers.map((item) => ({
    provider_id: item.provider_id,
    provider_name: item.provider_name,
    logo_url: item.logo_path ? `${TMDB_LOGO_BASE_URL}${item.logo_path}` : null,
  }))

const fetchFinnishWatchProviders = async (apiKey, movieId) => {
  const cacheKey = `fi:${movieId}`
  const cachedEntry = watchProvidersCache.get(cacheKey)
  const now = Date.now()

  if (cachedEntry && cachedEntry.expiresAt > now) {
    return {
      payload: cachedEntry.payload,
      cached: true,
    }
  }

  const response = await axios.get(
    `https://api.themoviedb.org/3/movie/${movieId}/watch/providers`,
    {
      params: {
        api_key: apiKey,
      },
    },
  )

  const fiProviders = response.data?.results?.FI ?? null
  const flatrate = formatWatchProviders(fiProviders?.flatrate)
  const rent = formatWatchProviders(fiProviders?.rent)
  const buy = formatWatchProviders(fiProviders?.buy)

  const hasProviders =
    flatrate.length > 0 || rent.length > 0 || buy.length > 0

  const payload = {
    movie_id: movieId,
    region: 'FI',
    available: hasProviders,
    link: fiProviders?.link ?? null,
    providers: {
      flatrate,
      rent,
      buy,
    },
  }

  watchProvidersCache.set(cacheKey, {
    payload,
    expiresAt: now + WATCH_PROVIDERS_TTL_MS,
  })

  return {
    payload,
    cached: false,
  }
}

const fetchFinnishNowPlayingIds = async (apiKey) => {
  const now = Date.now()
  if (nowPlayingCache.movieIds && nowPlayingCache.expiresAt > now) {
    return {
      movieIds: nowPlayingCache.movieIds,
      dates: nowPlayingCache.dates,
      cached: true,
    }
  }

  const firstResponse = await axios.get(
    'https://api.themoviedb.org/3/movie/now_playing',
    {
      params: {
        api_key: apiKey,
        region: 'FI',
        language: 'fi-FI',
        page: 1,
      },
    },
  )

  const ids = new Set(
    (firstResponse.data.results || []).map((movie) => movie.id),
  )
  const totalPages = Math.min(firstResponse.data.total_pages || 1, 10)
  const dates = firstResponse.data.dates ?? null

  if (totalPages > 1) {
    const pageRequests = []
    for (let page = 2; page <= totalPages; page += 1) {
      pageRequests.push(
        axios.get('https://api.themoviedb.org/3/movie/now_playing', {
          params: {
            api_key: apiKey,
            region: 'FI',
            language: 'fi-FI',
            page,
          },
        }),
      )
    }

    const pageResponses = await Promise.all(pageRequests)
    for (const res of pageResponses) {
      for (const movie of res.data.results || []) {
        ids.add(movie.id)
      }
    }
  }

  nowPlayingCache = {
    movieIds: ids,
    dates,
    expiresAt: now + NOW_PLAYING_TTL_MS,
  }

  return {
    movieIds: ids,
    dates,
    cached: false,
  }
}

const buildAvailabilityFields = async (apiKey, movieId, nowPlayingIds) => {
  let streaming = {
    available: false,
    link: null,
    providers: {
      flatrate: [],
      rent: [],
      buy: [],
    },
  }

  try {
    const { payload } = await fetchFinnishWatchProviders(apiKey, movieId)
    streaming = {
      available: payload.available,
      link: payload.link,
      providers: payload.providers,
    }
  } catch (error) {
    console.error(`Watch providers -haku epäonnistui elokuvalle ${movieId}:`, error.message)
  }

  return {
    streaming,
    theatres: {
      in_theaters: nowPlayingIds.has(movieId),
      region: 'FI',
    },
  }
}

const attachAvailability = async (apiKey, movies) => {
  if (movies.length === 0) return movies

  let nowPlayingIds = new Set()
  try {
    const nowPlayingResult = await fetchFinnishNowPlayingIds(apiKey)
    nowPlayingIds = nowPlayingResult.movieIds
  } catch (error) {
    console.error('Now playing -haku epäonnistui:', error.message)
  }

  return Promise.all(
    movies.map(async (movie) => {
      const availability = await buildAvailabilityFields(
        apiKey,
        movie.id,
        nowPlayingIds,
      )
      return {
        ...movie,
        ...availability,
      }
    }),
  )
}

// Kontrollerifunktio suosittujen elokuvien hakemiseen TMDB:stä
const getPopularMovies = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY

    // Tehdään GET-pyyntö TMDB:n popular-rajapintaan
    const response = await axios.get(
      'https://api.themoviedb.org/3/movie/popular',
      {
        params: {
          api_key: apiKey,
          language: 'fi-FI',
        },
      },
    )

    const moviesWithRatings = await attachReviewRatings(
      response.data.results || [],
      req.user?.id ?? null
    )
    const movies = await attachAvailability(apiKey, moviesWithRatings)
    res.status(200).json(movies)
  } catch (error) {
    // Siirretään virhe eteenpäin virheenkäsittelijälle (errorHandler)
    next(error)
  }
}

// Kontrollerifunktio elokuvien hakuun hakutermin perusteella
const searchMovies = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY
    const queryTerm = req.query.q // Otetaan hakutermi URL-parametrista

    // Tarkistetaan, että hakutermi on annettu
    if (!queryTerm) {
      return res.status(400).json({ error: 'Hakutermi (q) puuttuu' })
    }

    const response = await axios.get(
      'https://api.themoviedb.org/3/search/movie',
      {
        params: {
          api_key: apiKey,
          query: queryTerm,
          language: 'fi-FI',
        },
      },
    )
    res.status(200).json(response.data.results || [])
  } catch (error) {
    // Siirretään virhe eteenpäin virheenkäsittelijälle
    next(error)
  }
}

// Hae yksittäisen elokuvan tiedot ID:n perusteella
const getMovieDetails = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY
    const movieId = req.params.id // Ottaa elokuvan ID:n URL-osoitteesta

    const movieResponse = await axios.get(
      `https://api.themoviedb.org/3/movie/${movieId}`,
      {
        params: {
          api_key: apiKey,
          language: 'fi-FI',
        },
      },
    )

    // Haetaan erillisellä kutsulla Youtube-trailerit
    const videosResponse = await axios.get(
      `https://api.themoviedb.org/3/movie/${movieId}/videos`,
      {
        params: {
          api_key: apiKey,
          language: 'en-US', // Videotiedot haetaan englanniksi, koska trailerit voivat olla kansainvälisiä
        },
      },
    )

    const videos = videosResponse.data.results || []

    const trailer =
      videos.find(
        (video) =>
          video.site === 'YouTube' &&
					video.type === 'Trailer' &&
					video.iso_639_1 === 'fi', // TMDB:n videodatan kieli
      ) ||
			videos.find(
			  (video) => video.site === 'YouTube' && video.type === 'Trailer',
			) ||
			videos.find(
			  (video) => video.site === 'YouTube' && video.type === 'Teaser',
			)

    const numericMovieId = Number(movieResponse.data.id)
    let nowPlayingIds = new Set()
    try {
      const nowPlayingResult = await fetchFinnishNowPlayingIds(apiKey)
      nowPlayingIds = nowPlayingResult.movieIds
    } catch (error) {
      console.error('Now playing -haku epäonnistui:', error.message)
    }

    const availability = await buildAvailabilityFields(
      apiKey,
      numericMovieId,
      nowPlayingIds,
    )

    res.status(200).json({
      ...movieResponse.data,
      ...availability,
      trailer: trailer
        ? {
          name: trailer.name,
          key: trailer.key,
          embedUrl: `https://www.youtube-nocookie.com/embed/${trailer.key}`,
        }
        : null,
    })
  } catch (error) {
    next(error)
  }
}

// Kontrollerifunktio parhaiten arvioitujen elokuvien hakemiseen TMDB:stä
const getTopRatedMovies = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY

    // Tehdään GET-pyyntö TMDB:n top_rated-rajapintaan
    const response = await axios.get(
      'https://api.themoviedb.org/3/movie/top_rated',
      {
        params: {
          api_key: apiKey,
          language: 'fi-FI',
        },
      },
    )

    const moviesWithRatings = await attachReviewRatings(
      response.data.results || [],
      req.user?.id ?? null
    )
    const movies = await attachAvailability(apiKey, moviesWithRatings)
    res.status(200).json(movies)
  } catch (error) {
    // Siirretään virhe eteenpäin virheenkäsittelijälle (errorHandler)
    next(error)
  }
}

// Kontrollerifunktio striimauspalvelutietojen hakuun (TMDB Watch Providers, FI)
const getMovieWatchProviders = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY
    const movieId = Number(req.params.id)

    if (!Number.isInteger(movieId) || movieId <= 0) {
      return res.status(400).json({ error: 'Virheellinen elokuvan ID' })
    }

    const { payload, cached } = await fetchFinnishWatchProviders(apiKey, movieId)

    return res.status(200).json({
      ...payload,
      cached,
    })
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({ error: 'Elokuvaa ei löytynyt TMDB:stä' })
    }
    next(error)
  }
}

// Kontrollerifunktio teatteriesitysten tarkistukseen (TMDB now_playing, FI)
const getMovieNowPlaying = async (req, res, next) => {
  try {
    const apiKey = process.env.TMDB_API_KEY
    const movieId = Number(req.params.id)

    if (!Number.isInteger(movieId) || movieId <= 0) {
      return res.status(400).json({ error: 'Virheellinen elokuvan ID' })
    }

    const { movieIds, dates, cached } = await fetchFinnishNowPlayingIds(apiKey)

    return res.status(200).json({
      movie_id: movieId,
      region: 'FI',
      in_theaters: movieIds.has(movieId),
      dates,
      cached,
    })
  } catch (error) {
    next(error)
  }
}

export { getPopularMovies, getTopRatedMovies, searchMovies, getMovieDetails, getMovieWatchProviders, getMovieNowPlaying }