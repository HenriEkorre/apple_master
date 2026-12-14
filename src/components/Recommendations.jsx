import { useCallback, useEffect, useState } from 'react'
import MovieRow from './MovieRow'

export default function Recommendations() {
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthenticated, setIsAuthenticated] = useState(true)

  // Hakee kirjautuneen käyttäjän ja hänelle tarkoitetut elokuvasuositukset
  const fetchRecommendations = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const authResponse = await fetch('/api/auth/me')

      // Uloskirjautuneelle käyttäjälle ei näytetä henkilökohtaisia suosituksia
      if (authResponse.status === 401) {
        setIsAuthenticated(false)
        setRecommendations([])
        return
      }

      if (!authResponse.ok) {
        throw new Error('Käyttäjätietojen haku epäonnistui')
      }

      const authData = await authResponse.json()
      const userId = authData.user?.id

      if (!userId) {
        throw new Error('Käyttäjätunnusta ei löytynyt')
      }

      setIsAuthenticated(true)

      const recommendationsResponse = await fetch(
        `/api/profile/${userId}/recommendations?limit=10`,
      )

      if (!recommendationsResponse.ok) {
        const errorData = await recommendationsResponse
          .json()
          .catch(() => null)

        const message =
          errorData?.error?.message ||
          `Suositusten haku epäonnistui (${recommendationsResponse.status})`

        throw new Error(message)
      }

      const data = await recommendationsResponse.json()

      // Muuntaa backendin DTO:n MovieCard-komponentin käyttämään muotoon
      const movies = (data.recommendations ?? []).map((movie) => ({
        id: movie.tmdbId,
        title: movie.title,
        poster_path: movie.posterPath,
        release_date: movie.releaseDate,
        vote_average: movie.voteAverage,
        streaming: movie.streaming ?? null,
      }))

      setRecommendations(movies)
    } catch (err) {
      console.error('Virhe suositusten haussa:', err)
      setRecommendations([])
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRecommendations()

    const handleAuthChange = () => {
      fetchRecommendations()
    }

    window.addEventListener('auth-change', handleAuthChange)
    return () => {
      window.removeEventListener('auth-change', handleAuthChange)
    }
  }, [fetchRecommendations])

  // Henkilökohtainen osio piilotetaan, jos käyttäjä ei ole kirjautunut
  if (!isAuthenticated) {
    return null
  }

  return (
    <section aria-label="Voisit olla kiinnostunut näistä">
      <MovieRow
        title="Voisit olla kiinnostunut näistä"
        movies={recommendations}
        loading={loading}
        error={null}
      />

      {!loading && !error && recommendations.length === 0 && (
        <p
          className="mx-4 mt-3 text-sm text-[#5F565A] dark:text-[#A89FA3]"
          role="status"
        >
          Suosituksia ei ole vielä saatavilla. Arvioi elokuvia, jotta voimme
          ehdottaa sinulle sopivaa katsottavaa.
        </p>
      )}

      {error && (
        <div
          className="mx-4 mt-3 text-sm text-[#C2410C] dark:text-[#FF7A45]"
          role="alert"
        >
          <p>Suosituksia ei voitu ladata juuri nyt.</p>
          <button
            className="mt-3 rounded-lg border border-[#E3DAD6] px-4 py-2 text-[#1C1819] hover:bg-[#FAF7F5] focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-[#322C30] dark:text-[#F5F1EE] dark:hover:bg-[#181517]"
            type="button"
            onClick={fetchRecommendations}
          >
            Yritä uudelleen
          </button>
        </div>
      )}
    </section>
  )
}