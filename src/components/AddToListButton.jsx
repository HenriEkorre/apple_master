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
          ? 'bg-[#2E7D4A]/40 dark:bg-[#4CAF6A]/20'
          : 'hover:bg-[#F3EEEB]/80 dark:hover:bg-[#231F22]/40'
      }`}
    >
      <div className="min-w-0">
        <p className="font-medium text-[#1C1819] dark:text-[#F5F1EE] truncate">
          {list.title}
        </p>
        {subtitle && (
          <p className="text-xs text-[#5F565A] dark:text-[#A89FA3] truncate">
            {subtitle}
          </p>
        )}
      </div>

      {list.contains_movie ? (
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E7D4A] dark:text-[#4CAF6A]">
            {isJustAdded ? 'Lisätty' : 'Listalla'}
            <CheckIcon />
          </span>
          <button
            type="button"
            onClick={() => onRemove(list)}
            disabled={isBusy}
            aria-label={`Poista elokuva listalta ${list.title}`}
            title="Poista listalta"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#5F565A] dark:text-[#A89FA3] hover:text-[#C2410C] dark:hover:text-[#FF7A45] hover:bg-[#C2410C]/10 transition cursor-pointer disabled:opacity-50"
          >
            <CloseIcon className="size-3.5" />
            <span>{isBusy ? 'Poistetaan...' : 'Poista'}</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
            {list.movie_count} elok.
          </span>
          <button
            type="button"
            onClick={() => onAdd(list)}
            disabled={isBusy}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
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
      <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">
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
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] shadow-sm transition cursor-pointer"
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
        <div className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-20 bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl shadow-2xl overflow-hidden text-[#1C1819] dark:text-[#F5F1EE]">
          <div className="px-4 py-3 bg-[#F3EEEB] dark:bg-[#0F0D0E]/50 border-b border-[#E3DAD6] dark:border-[#322C30]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3]">
              Hallitse listoilla
            </p>
            {lists.length > 5 && (
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Suodata listoja..."
                className="mt-2 w-full px-3 py-1.5 text-xs rounded-lg bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] placeholder:text-[#8C8387] focus:outline-none focus:border-[#B81F2F]"
              />
            )}
          </div>

          {error && (
            <div className="px-4 py-2.5 text-xs text-[#C2410C] dark:text-[#FF7A45] bg-[#C2410C]/10 border-b border-[#C2410C]/20">
              {error}
            </div>
          )}

          {loading ? (
            <p className="px-4 py-6 text-sm text-center text-[#5F565A] dark:text-[#A89FA3]">
              Ladataan listoja...
            </p>
          ) : lists.length === 0 && !error ? (
            <div className="px-4 py-5 text-sm text-[#5F565A] dark:text-[#A89FA3]">
              <p className="mb-2">Sinulla ei ole vielä listoja.</p>
              <Link
                to="/lists"
                onClick={() => setIsOpen(false)}
                className="text-[#B81F2F] dark:text-[#FF4D5E] font-semibold hover:underline"
              >
                Luo ensimmäinen lista →
              </Link>
            </div>
          ) : filteredLists.length === 0 ? (
            <p className="px-4 py-5 text-sm text-center text-[#5F565A] dark:text-[#A89FA3]">
              Ei hakua vastaavia listoja.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-[#E3DAD6] dark:divide-[#322C30]">
              {ownLists.length > 0 && (
                <div>
                  <div className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8C8387] dark:text-[#A89FA3] bg-[#F3EEEB]/60 dark:bg-[#0F0D0E]/30">
                    Omat listat
                  </div>
                  <ul className="divide-y divide-[#F3EEEB] dark:divide-[#322C30]/50">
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
                  <div className="px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8C8387] dark:text-[#A89FA3] bg-[#F3EEEB]/60 dark:bg-[#0F0D0E]/30">
                    Ryhmälistat
                  </div>
                  <ul className="divide-y divide-[#F3EEEB] dark:divide-[#322C30]/50">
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
            className="block px-4 py-2.5 text-xs font-semibold text-[#B81F2F] dark:text-[#FF4D5E] bg-[#F3EEEB] dark:bg-[#0F0D0E]/50 border-t border-[#E3DAD6] dark:border-[#322C30] hover:bg-[#FAF7F5] dark:hover:bg-[#181517] transition"
          >
            Hallitse listoja →
          </Link>
        </div>
      )}
    </div>
  )
}