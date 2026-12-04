import axios from 'axios'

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

export const fetchFinnishWatchProviders = async (apiKey, movieId) => {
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

export const fetchFinnishNowPlayingIds = async (apiKey) => {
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

export const buildAvailabilityFields = async (apiKey, movieId, nowPlayingIds) => {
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

export const attachAvailability = async (apiKey, movies) => {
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