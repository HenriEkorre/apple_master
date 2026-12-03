import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import axios from 'axios'
import { useTheme } from '../ThemeProvider'
import { useAuth } from '../AuthProvider'
import Logo from './Logo'

export default function Header({ onOpenAuth }) {
  const [query, setQuery] = useState('')
  const [movieSuggestions, setMovieSuggestions] = useState([])
  const [peopleSuggestions, setPeopleSuggestions] = useState([])
  const [groupSuggestions, setGroupSuggestions] = useState([])
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()

  // Live-haku: hakee elokuvat, henkilöt ja ryhmät backendistä kun query muuttuu
  useEffect(() => {
    const trimmedQuery = query.trim()

    if (trimmedQuery === '') {
      setMovieSuggestions([])
      setPeopleSuggestions([])
      setGroupSuggestions([])
      return
    }

    // Estää vanhentuneen vastauksen ylikirjoittamasta uudempaa hakua
    let cancelled = false

    const delayDebounceFn = setTimeout(() => {
      // 1. Hae elokuvat backendistä (max 3 kpl)
      axios
        .get(`/api/movies/search?q=${encodeURIComponent(trimmedQuery)}`)
        .then((response) => {
          if (cancelled) return
          const results = response.data.results || response.data
          setMovieSuggestions(results.slice(0, 3))
        })
        .catch((error) => {
          console.error('Virhe ehdotusten haussa:', error)
          if (!cancelled) setMovieSuggestions([])
        })

      // 2. Hae henkilöt backendistä (max 1 kpl)
      axios
        .get(`/api/people/search?q=${encodeURIComponent(trimmedQuery)}`)
        .then((response) => {
          if (cancelled) return
          const results = response.data.results || response.data
          setPeopleSuggestions(results.slice(0, 1))
        })
        .catch((error) => {
          console.error('Virhe henkilöehdotusten haussa:', error)
          if (!cancelled) setPeopleSuggestions([])
        })

      // 3. Hae ryhmät backendistä (max 3 kpl). Ryhmähaku vaatii kirjautumisen.
      if (user) {
        axios
          .get(`/api/groups/search?q=${encodeURIComponent(trimmedQuery)}&limit=3`, {
            withCredentials: true,
          })
          .then((response) => {
            if (cancelled) return
            setGroupSuggestions(response.data.slice(0, 3))
          })
          .catch((error) => {
            console.error('Virhe ryhmäehdotusten haussa:', error)
            if (!cancelled) setGroupSuggestions([])
          })
      } else {
        setGroupSuggestions([])
      }
    }, 300)

    return () => {
      cancelled = true
      clearTimeout(delayDebounceFn)
    }
  }, [query, user?.id])

  const handleSearch = (e) => {
    e.preventDefault()
    if (!query.trim()) return

    // Ohjataan käyttäjä hakutulossivulle, jossa näkyvät kaikki tulokset
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)

    setMovieSuggestions([])
    setPeopleSuggestions([])
    setGroupSuggestions([])
    setQuery('')
  }

  const handleLogout = async () => {
  try {
    await logout()
    window.dispatchEvent(new Event('auth-change'))
      } finally {
    navigate('/', { replace: true })
      }
  }

  const hasSuggestions = movieSuggestions.length > 0 || peopleSuggestions.length > 0 || groupSuggestions.length > 0

  return (
    <header className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 z-30 px-4 md:px-6 py-4 flex items-center justify-between gap-3">
      {/* 1. Logo (vain mobiilissa, pelkkä omena) */}
      <Link
        to="/"
        aria-label="apple_master – etusivu"
        className="md:hidden shrink-0 text-gray-900 dark:text-white hover:text-indigo-500 transition"
      >
        <Logo collapsed className="size-8" />
      </Link>

      {/* 2. Hakukenttä ja live-ehdotukset */}
      <div className="relative flex-1 max-w-md">
        <form onSubmit={handleSearch} className="flex items-center w-full">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hae elokuvaa, henkilöä tai ryhmää..." 
            className="w-full px-3 py-1.5 md:px-4 md:py-2 text-sm bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="ml-2 px-3 py-1.5 md:px-4 md:py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition cursor-pointer shrink-0"
          >
            <svg
              className="size-5 fill-none stroke-current"
              viewBox="0 0 24 24"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="6" />
              <path d="m16 16 4 4" />
            </svg>
          </button>
        </form>

        {/* Live-ehdotukset (Dropdown) */}
        {hasSuggestions && (
          <div className="absolute left-0 right-14 mt-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-2xl overflow-hidden z-50">
            
            {/* ELOKUVAT */}
            {movieSuggestions.length > 0 && (
              <div>
                <div className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  Elokuvat
                </div>
                {movieSuggestions.map((movie) => (
                  <Link
                    key={`movie-${movie.id}`}
                    to={`/movie/${movie.id}`}
                    onClick={() => {
                      setMovieSuggestions([])
                      setPeopleSuggestions([])
                      setGroupSuggestions([])
                      setQuery('')
                    }}
                    className="flex items-center gap-3 p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 transition border-b border-gray-100 dark:border-gray-800"
                  >
                    <img 
                      src={movie.poster_path ? `https://image.tmdb.org/t/p/w92${movie.poster_path}` : 'https://via.placeholder.com/40x60?text=Ei+kuvaa'} 
                      alt={movie.title}
                      className="w-8 h-12 object-cover rounded shadow"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs md:text-sm font-bold text-gray-900 dark:text-white truncate">{movie.title}</h4>
                      <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400">
                        {movie.release_date ? movie.release_date.split('-')[0] : 'Ei vuotta'}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* HENKILÖT */}
            {peopleSuggestions.length > 0 && (
              <div>
                <div className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider border-t border-gray-200 dark:border-gray-700">
                  Henkilöt
                </div>
                {peopleSuggestions.map((person) => (
                  <Link
                    key={`person-${person.id}`}
                    to={`/person/${person.id}`}
                    onClick={() => {
                      setMovieSuggestions([])
                      setPeopleSuggestions([])
                      setGroupSuggestions([])
                      setQuery('')
                    }}
                    className="flex items-center gap-3 p-2.5 border-b border-gray-100 dark:border-gray-800"
                  >
                    {person.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w92${person.profile_path}`}
                        alt={person.name}
                        className="w-8 h-12 object-cover rounded shadow"
                      />
                    ) : (
                      <div className="w-8 h-12 rounded bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs font-bold text-gray-700 dark:text-gray-300">
                        {person.name?.charAt(0) || '?'}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs md:text-sm font-bold text-gray-900 dark:text-white truncate">
                        {person.name}
                      </h4>
                      {person.known_for_department && (
                        <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400">
                          {person.known_for_department}
                        </p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* RYHMÄT */}
            {groupSuggestions.length > 0 && (
              <div>
                <div className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider border-t border-gray-200 dark:border-gray-700">
                  Ryhmät
                </div>
                {groupSuggestions.map((group) => (
                  <Link
                    key={`group-${group.id}`}
                    to={`/groups/${group.id}`}
                    onClick={() => {
                      setMovieSuggestions([])
                      setPeopleSuggestions([])
                      setGroupSuggestions([])
                      setQuery('')
                    }}
                    className="flex items-center justify-between p-2.5 hover:bg-gray-100 dark:hover:bg-gray-800 transition border-b border-gray-100 dark:border-gray-800 last:border-none"
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <h4 className="text-xs md:text-sm font-bold text-gray-900 dark:text-white truncate">{group.name}</h4>
                      <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 truncate">
                        {group.type === 'closed' ? 'Suljettu · ' : ''}
                        {group.description || 'Ei kuvausta'}
                      </p>
                    </div>
                    <span className="text-[10px] bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded font-semibold shrink-0">
                      {group.member_count ?? 0} jäs.
                    </span>
                  </Link>
                ))}
              </div>
            )}

          </div>
        )}
      </div>

      {/* Teeman vaihto & käyttäjän painikkeet */}
      <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan'}
        className="group rounded-lg p-2 text-gray-700 transition-colors duration-200 hover:bg-gray-100 hover:text-gray-950 active:scale-95 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white"
      >
        {theme === 'dark' ? (
          <svg
            className="size-5 fill-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-12 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M12.7 2.1a9.5 9.5 0 1 0 9.2 12.1A8 8 0 0 1 12.7 2.1Z" />
          </svg>
        ) : (
          <svg
            className="size-5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-45 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        )}
      </button>


        {user && (
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Kirjaudu ulos"
            title="Kirjaudu ulos"
            className="shrink-0 rounded-lg bg-gray-700 p-2 text-white hover:bg-gray-600 transition cursor-pointer md:px-3 md:py-2 md:text-sm"
          >
            {/* Mobiili: vain kuvake */}
            <svg
              className="size-5 fill-current md:hidden"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z" />
            </svg>

            {/* Isompi näyttö: teksti */}
            <span className="hidden md:inline">Kirjaudu ulos</span>
          </button>
        )}
      </div>
    </header>
  )
}