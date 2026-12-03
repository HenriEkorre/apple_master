import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../AuthProvider'
import { CheckIcon } from './Icons'

function ListRow({ list, subtitle = null, addingId, justAddedId, onAdd }) {
  const rowKey = `${list.owner_type}-${list.id}`
  const isAdding = addingId === rowKey
  const isJustAdded = justAddedId === rowKey

  if (list.contains_movie) {
    return (
      <li className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm bg-emerald-50/40 dark:bg-emerald-950/20">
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
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
          {isJustAdded ? 'Lisätty' : 'Listalla'}
          <CheckIcon />
        </span>
      </li>
    )
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => onAdd(list)}
        disabled={isAdding}
        className="group w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-indigo-50/70 dark:hover:bg-gray-700/70 transition cursor-pointer disabled:opacity-50"
      >
        <div className="min-w-0">
          <p className="font-medium text-gray-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 truncate transition-colors">
            {list.title}
          </p>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {subtitle}
            </p>
          )}
        </div>

        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 shrink-0 transition-colors">
          {isAdding ? 'Lisätään...' : `${list.movie_count} elok.`}
        </span>
      </button>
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
  const [addingId, setAddingId] = useState(null)
  const [justAddedId, setJustAddedId] = useState(null)
  const containerRef = useRef(null)

  // Suljetaan valikko ja tyhjennetään tila, kun elokuva vaihtuu
  useEffect(() => {
    setIsOpen(false)
    setLists([])
    setFilterQuery('')
    setError(null)
    setJustAddedId(null)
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
    setJustAddedId(null)
    fetchLists()
  }

  // Lisää elokuva valitulle omalle tai ryhmän listalle
  const handleAdd = async (list) => {
    const rowKey = `${list.owner_type}-${list.id}`

    try {
      setAddingId(rowKey)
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
      setJustAddedId(rowKey)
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
      setAddingId(null)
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
          {/* Yläpalkki ja nopea suodatus, jos listoja on yli 5 */}
          <div className="px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Valitse lista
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
                        addingId={addingId}
                        justAddedId={justAddedId}
                        onAdd={handleAdd}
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
                        addingId={addingId}
                        justAddedId={justAddedId}
                        onAdd={handleAdd}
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