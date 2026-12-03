import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../AuthProvider'
import { CheckIcon, CloseIcon } from './Icons'

function ListRow({
  list,
  subtitle = null,
  busyKey,
  justAddedKey,
  onAdd,
  onRemove,
}) {
  const rowKey = `${list.owner_type}-${list.id}`
  const isBusy = busyKey === rowKey
  const isJustAdded = justAddedKey === rowKey

  return (
    <li
      className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors ${
        list.contains_movie
          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
          : 'hover:bg-gray-50/80 dark:hover:bg-gray-700/40'
      }`}
    >
      <div className="min-w-0">
        <p className="font-medium text-gray-900 dark:text-white truncate">
          {list.title}
        </p>
        {subtitle && (
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
            {subtitle}
          </p>
        )}
      </div>

      {list.contains_movie ? (
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {isJustAdded ? 'Lisätty' : 'Listalla'}
            <CheckIcon />
          </span>
          <button
            type="button"
            onClick={() => onRemove(list)}
            disabled={isBusy}
            aria-label={`Poista elokuva listalta ${list.title}`}
            title="Poista listalta"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer disabled:opacity-50"
          >
            <CloseIcon className="size-3.5" />
            <span>{isBusy ? 'Poistetaan...' : 'Poista'}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {list.movie_count} elok.
          </span>
          <button
            type="button"
            onClick={() => onAdd(list)}
            disabled={isBusy}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer disabled:opacity-50"
          >
            {isBusy ? 'Lisätään...' : '+ Lisää'}
          </button>
        </div>
      )}
    </li>
  )
}

export default function AddToListButton({ movieId }) {
  const { user } = useAuth()

  const [isOpen, setIsOpen] = useState(false)
  const [lists, setLists] = useState([])
  const [filterQuery, setFilterQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [busyKey, setBusyKey] = useState(null)
  const [justAddedKey, setJustAddedKey] = useState(null)
  const containerRef = useRef(null)

  // Suljetaan valikko ja tyhjennetään tila, kun elokuva vaihtuu
  useEffect(() => {
    setIsOpen(false)
    setLists([])
    setFilterQuery('')
    setError(null)
    setJustAddedKey(null)
  }, [movieId])

  // Valikko sulkeutuu ulkopuolista klikatessa ja Escape-näppäimellä
  useEffect(() => {
    if (!isOpen) return

    const handleMouseDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // Haetaan omat listat sekä ryhmälistat, joihin käyttäjällä on ylläpitäjäoikeus
  const fetchLists = async () => {
    try {
      setLoading(true)
      setError(null)

      const [myRes, sharedRes] = await Promise.all([
        axios.get(`/api/lists/my?movieId=${movieId}`, {
          withCredentials: true,
        }),
        axios.get(`/api/lists/shared?movieId=${movieId}`, {
          withCredentials: true,
        }),
      ])

      const ownLists = (myRes.data || []).map((list) => ({
        ...list,
        owner_type: 'user',
      }))

      const manageableGroupLists = (sharedRes.data || [])
        .filter((list) => list.is_group_owned && list.can_manage)
        .map((list) => ({
          ...list,
          owner_type: 'group',
        }))

      setLists([...ownLists, ...manageableGroupLists])
    } catch (err) {
      console.error('Virhe listojen haussa:', err)
      setError('Listojen lataaminen epäonnistui.')
    } finally {
      setLoading(false)
    }
  }

  const handleToggle = () => {
    if (isOpen) {
      setIsOpen(false)
      return
    }
    setIsOpen(true)
    setFilterQuery('')
    setJustAddedKey(null)
    fetchLists()
  }

  // Lisää elokuva valitulle omalle tai ryhmän listalle
  const handleAdd = async (list) => {
    const rowKey = `${list.owner_type}-${list.id}`

    try {
      setBusyKey(rowKey)
      setError(null)

      const addUrl =
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${list.id}/movies`
          : `/api/lists/${list.id}/movies`

      await axios.post(
        addUrl,
        { tmdbMovieId: movieId },
        { withCredentials: true },
      )

      setLists((prev) =>
        prev.map((item) =>
          item.owner_type === list.owner_type && item.id === list.id
            ? {
                ...item,
                contains_movie: true,
                movie_count: item.movie_count + 1,
              }
            : item,
        ),
      )
      setJustAddedKey(rowKey)
      window.dispatchEvent(new Event('lists-changed'))
    } catch (err) {
      console.error('Virhe elokuvan lisäyksessä listalle:', err)

      if (err.response?.status === 409) {
        setLists((prev) =>
          prev.map((item) =>
            item.owner_type === list.owner_type && item.id === list.id
              ? { ...item, contains_movie: true }
              : item,
          ),
        )
      }
      setError(err.response?.data?.message || 'Elokuvan lisäys epäonnistui')
    } finally {
      setBusyKey(null)
    }
  }

  // Poista elokuva valitulta omalta tai ryhmän listalta
  const handleRemove = async (list) => {
    const rowKey = `${list.owner_type}-${list.id}`

    try {
      setBusyKey(rowKey)
      setError(null)

      const removeUrl =
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${list.id}/movies/${movieId}`
          : `/api/lists/${list.id}/movies/${movieId}`

      await axios.delete(removeUrl, {
        withCredentials: true,
      })

      setLists((prev) =>
        prev.map((item) =>
          item.owner_type === list.owner_type && item.id === list.id
            ? {
                ...item,
                contains_movie: false,
                movie_count: Math.max(0, item.movie_count - 1),
              }
            : item,
        ),
      )
      if (justAddedKey === rowKey) {
        setJustAddedKey(null)
      }
      window.dispatchEvent(new Event('lists-changed'))
    } catch (err) {
      console.error('Virhe elokuvan poistossa listalta:', err)
      setError(err.response?.data?.message || 'Elokuvan poisto epäonnistui')
    } finally {
      setBusyKey(null)
    }
  }

  // Kirjautumaton käyttäjä ei voi lisätä listalle
  if (!user) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Kirjaudu sisään lisätäksesi elokuvan listalle.
      </p>
    )
  }

  const normalizedQuery = filterQuery.trim().toLowerCase()
  const filteredLists = normalizedQuery
    ? lists.filter(
        (list) =>
          list.title.toLowerCase().includes(normalizedQuery) ||
          (list.group_name &&
            list.group_name.toLowerCase().includes(normalizedQuery)),
      )
    : lists

  const ownLists = filteredLists.filter((list) => list.owner_type === 'user')
  const groupLists = filteredLists.filter((list) => list.owner_type === 'group')

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition cursor-pointer"
      >
        <span>+ Lisää listalle</span>
        <span
          aria-hidden="true"
          className={`text-xs transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        >
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-20 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden text-gray-900 dark:text-white">
          <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Hallitse listoilla
            </p>
            {lists.length > 5 && (
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Suodata listoja..."
                className="mt-2 w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-indigo-500"
              />
            )}
          </div>

          {error && (
            <div className="px-4 py-2.5 text-xs text-red-700 dark:text-red-300 bg-red-500/10 border-b border-red-500/20">
              {error}
            </div>
          )}

          {loading ? (
            <p className="px-4 py-6 text-sm text-center text-gray-500 dark:text-gray-400">
              Ladataan listoja...
            </p>
          ) : lists.length === 0 && !error ? (
            <div className="px-4 py-5 text-sm text-gray-500 dark:text-gray-400">
              <p className="mb-2">Sinulla ei ole vielä listoja.</p>
              <Link
                to="/lists"
                onClick={() => setIsOpen(false)}
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
              >
                Luo ensimmäinen lista →
              </Link>
            </div>
          ) : filteredLists.length === 0 ? (
            <p className="px-4 py-5 text-sm text-center text-gray-500 dark:text-gray-400">
              Ei hakua vastaavia listoja.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-200 dark:divide-gray-700">
              {ownLists.length > 0 && (
                <div>
                  <div className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 bg-gray-50/60 dark:bg-gray-900/30">
                    Omat listat
                  </div>
                  <ul className="divide-y divide-gray-100 dark:divide-gray-700/50">
                    {ownLists.map((list) => (
                      <ListRow
                        key={`user-${list.id}`}
                        list={list}
                        busyKey={busyKey}
                        justAddedKey={justAddedKey}
                        onAdd={handleAdd}
                        onRemove={handleRemove}
                      />
                    ))}
                  </ul>
                </div>
              )}

              {groupLists.length > 0 && (
                <div>
                  <div className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 bg-gray-50/60 dark:bg-gray-900/30">
                    Ryhmälistat
                  </div>
                  <ul className="divide-y divide-gray-100 dark:divide-gray-700/50">
                    {groupLists.map((list) => (
                      <ListRow
                        key={`group-${list.id}`}
                        list={list}
                        subtitle={
                          list.group_name ? `Ryhmä: ${list.group_name}` : null
                        }
                        busyKey={busyKey}
                        justAddedKey={justAddedKey}
                        onAdd={handleAdd}
                        onRemove={handleRemove}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <Link
            to="/lists"
            onClick={() => setIsOpen(false)}
            className="block px-4 py-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
          >
            Hallitse listoja →
          </Link>
        </div>
      )}
    </div>
  )
}