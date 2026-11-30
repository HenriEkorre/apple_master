import { useEffect, useState } from 'react'
import axios from 'axios'
import { CloseIcon } from './Icons'

export default function CreateSuggestionModal({
  groupId,
  onClose,
  onCreated,
}) {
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

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!selectedMovie) {
      setError('Valitse ehdotukseen yksi elokuva.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      const response = await axios.post(
        `/api/groups/${groupId}/suggestions`,
        {
          tmdb_movie_id: selectedMovie.id,
          description_md: description.trim(),
        },
        { withCredentials: true },
      )
      await onCreated(response.data)
      onClose()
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose()
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl dark:border-gray-700 dark:bg-gray-800 dark:text-white">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Luo elokuvaehdotus</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Sulje"
            className="cursor-pointer px-2 text-lg font-bold text-gray-500 hover:text-gray-900 disabled:opacity-50 dark:text-gray-400 dark:hover:text-white"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="suggestion-movie-search"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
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
              className="w-full rounded-xl border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />

            {selectedMovie ? (
              <div className="mt-3 flex items-center gap-3 rounded-lg border border-indigo-500/40 bg-indigo-500/10 p-3">
                {selectedPoster ? (
                  <img
                    src={selectedPoster}
                    alt=""
                    className="h-16 w-11 rounded object-cover"
                  />
                ) : (
                  <div className="h-16 w-11 rounded bg-gray-200 dark:bg-gray-700" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {selectedMovie.title || 'Tuntematon elokuva'}
                  </p>
                  {selectedMovie.release_date && (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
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
                  className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/10 dark:text-indigo-300"
                >
                  Vaihda
                </button>
              </div>
            ) : (
              <>
                {searching && (
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Haetaan elokuvia...
                  </p>
                )}
                {searchError && (
                  <p className="mt-2 text-xs text-red-600 dark:text-red-300">
                    {searchError}
                  </p>
                )}
                {query.trim().length >= 2 && !searching && results.length > 0 && (
                  <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-xl border border-gray-200 p-2 dark:border-gray-700">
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
                          className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          {movie.poster_path ? (
                            <img
                              src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                              alt=""
                              className="h-14 w-10 shrink-0 rounded object-cover"
                            />
                          ) : (
                            <div className="h-14 w-10 shrink-0 rounded bg-gray-200 dark:bg-gray-700" />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {movie.title || 'Tuntematon elokuva'}
                            </span>
                            {movie.release_date && (
                              <span className="block text-xs text-gray-500 dark:text-gray-400">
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
                results.length === 0 ? (
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      Elokuvia ei löytynyt.
                    </p>
                  ) : null}
              </>
            )}
          </div>

          <div>
            <label
              htmlFor="suggestion-description"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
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
              className="w-full resize-y rounded-xl border border-gray-200 bg-gray-100 px-3.5 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
            <p className="mt-1 text-right text-xs text-gray-500 dark:text-gray-400">
              {description.length}/5000
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl bg-gray-200 px-4 py-2 text-sm font-semibold transition hover:bg-gray-300 disabled:opacity-50 dark:bg-gray-700 dark:hover:bg-gray-600"
            >
              Peruuta
            </button>
            <button
              type="submit"
              disabled={saving || !selectedMovie}
              className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Tallennetaan...' : 'Tallenna ehdotus'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
