import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate, useParams } from 'react-router-dom'

export default function CreateSuggestionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const trimmedQuery = query.trim()
    if (trimmedQuery.length < 2) return undefined

    let cancelled = false
    const timer = setTimeout(async () => {
      setSearching(true)
      setSearchError(null)

      try {
        const response = await axios.get(
          `/api/movies/search?q=${encodeURIComponent(trimmedQuery)}`,
        )
        if (cancelled) return
        const movies = response.data.results || response.data
        setResults(movies.slice(0, 6))
      } catch (requestError) {
        console.error('Virhe elokuvahaussa:', requestError)
        if (!cancelled) {
          setResults([])
          setSearchError('Elokuvien haku epäonnistui.')
        }
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 400)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!selectedMovie) {
      setError('Valitse ehdotukseen yksi elokuva.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      await axios.post(
        `/api/groups/${id}/suggestions`,
        {
          tmdb_movie_id: selectedMovie.id,
          description_md: description.trim(),
        },
        { withCredentials: true },
      )
      navigate(`/groups/${id}`)
    } catch (requestError) {
      console.error('Virhe ehdotuksen luonnissa:', requestError)
      setError(
        requestError.response?.data?.message || 'Ehdotuksen luonti epäonnistui.',
      )
    } finally {
      setSaving(false)
    }
  }

  const selectedPoster = selectedMovie?.poster_path
    ? `https://image.tmdb.org/t/p/w92${selectedMovie.poster_path}`
    : null

  return (
    <div className="mx-auto max-w-2xl text-[#1C1819] dark:text-[#F5F1EE]">
      <Link
        to={`/groups/${id}`}
        className="mb-6 inline-flex items-center gap-2 rounded-lg border border-[#E3DAD6] bg-[#FFFDFB] px-4 py-2 text-sm font-semibold text-[#B81F2F] transition hover:bg-[#FAF7F5] dark:border-[#322C30] dark:bg-[#181517] dark:text-[#FF4D5E] dark:hover:bg-[#231F22]"
      >
        ← Takaisin ryhmään
      </Link>

      <div className="rounded-xl border border-[#E3DAD6] bg-[#FFFDFB] p-6 dark:border-[#322C30] dark:bg-[#181517]">
        <h1 className="mb-5 text-xl font-bold">Luo elokuvaehdotus</h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="suggestion-movie-search"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3]"
            >
              Etsi elokuva (nimi toimii otsikkona)
            </label>
            <input
              id="suggestion-movie-search"
              type="search"
              autoFocus
              value={query}
              disabled={Boolean(selectedMovie)}
              onChange={(event) => {
                setQuery(event.target.value)
                setResults([])
                setSearching(false)
                setSearchError(null)
                setError(null)
              }}
              placeholder="Elokuvan nimi"
              className="w-full rounded-xl border border-[#E3DAD6] bg-[#FAF7F5] px-3.5 py-2.5 text-sm text-[#1C1819] focus:border-[#B81F2F] focus:outline-none disabled:opacity-60 dark:border-[#322C30] dark:bg-[#0F0D0E] dark:text-[#F5F1EE]"
            />

            {selectedMovie ? (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-[#B81F2F]/40 bg-[#D62839]/10 p-3">
                {selectedPoster ? (
                  <img
                    src={selectedPoster}
                    alt=""
                    className="h-16 w-11 rounded object-cover"
                  />
                ) : (
                  <div className="h-16 w-11 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {selectedMovie.title || 'Tuntematon elokuva'}
                  </p>
                  {selectedMovie.release_date && (
                    <p className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
                      {selectedMovie.release_date.slice(0, 4)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMovie(null)
                    setResults([])
                  }}
                  className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-[#B81F2F] hover:bg-[#D62839]/10 dark:text-[#FF4D5E]"
                >
                  Vaihda
                </button>
              </div>
            ) : (
              <>
                {searching && (
                  <p className="mt-2 text-xs text-[#5F565A] dark:text-[#A89FA3]">
                    Haetaan elokuvia...
                  </p>
                )}
                {searchError && (
                  <p className="mt-2 text-xs text-[#C2410C] dark:text-[#FF7A45]">
                    {searchError}
                  </p>
                )}
                {query.trim().length >= 2 &&
                  !searching &&
                  results.length > 0 && (
                    <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-xl border border-[#E3DAD6] p-2 dark:border-[#322C30]">
                      {results.map((movie) => (
                        <li key={movie.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMovie(movie)
                              setQuery('')
                              setResults([])
                              setError(null)
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-[#FAF7F5] dark:hover:bg-[#231F22]"
                          >
                            {movie.poster_path ? (
                              <img
                                src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                                alt=""
                                className="h-14 w-10 shrink-0 rounded object-cover"
                              />
                            ) : (
                              <div className="h-14 w-10 shrink-0 rounded bg-[#F3EEEB] dark:bg-[#231F22]" />
                            )}
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold">
                                {movie.title || 'Tuntematon elokuva'}
                              </span>
                              {movie.release_date && (
                                <span className="block text-xs text-[#5F565A] dark:text-[#A89FA3]">
                                  {movie.release_date.slice(0, 4)}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                {query.trim().length >= 2 &&
                  !searching &&
                  !searchError &&
                  results.length === 0 && (
                    <p className="mt-2 text-xs text-[#5F565A] dark:text-[#A89FA3]">
                      Elokuvia ei löytynyt.
                    </p>
                  )}
              </>
            )}
          </div>

          <div>
            <label
              htmlFor="suggestion-description"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3]"
            >
              Kuvaus
            </label>
            <textarea
              id="suggestion-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value)
                setError(null)
              }}
              maxLength={5000}
              rows={5}
              placeholder="Miksi ehdotat tätä elokuvaa?"
              className="w-full resize-y rounded-xl border border-[#E3DAD6] bg-[#FAF7F5] px-3.5 py-2.5 text-sm text-[#1C1819] focus:border-[#B81F2F] focus:outline-none dark:border-[#322C30] dark:bg-[#0F0D0E] dark:text-[#F5F1EE]"
            />
            <p className="mt-1 text-right text-xs text-[#5F565A] dark:text-[#A89FA3]">
              {description.length}/5000
            </p>
          </div>

          {error && (
            <p className="text-sm text-[#C2410C] dark:text-[#FF7A45]">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <Link
              to={`/groups/${id}`}
              className="rounded-xl bg-[#F3EEEB] px-4 py-2 text-sm font-semibold transition hover:bg-[#E3DAD6] dark:bg-[#231F22] dark:hover:bg-[#322C30]"
            >
              Peruuta
            </Link>
            <button
              type="submit"
              disabled={saving || !selectedMovie}
              className="cursor-pointer rounded-xl bg-[#D62839] px-4 py-2 text-sm font-semibold text-[#F5F1EE] shadow transition hover:bg-[#C41F31] disabled:opacity-50"
            >
              {saving ? 'Tallennetaan...' : 'Tallenna ehdotus'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
