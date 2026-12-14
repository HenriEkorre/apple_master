import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import MovieCard from '../components/MovieCard'
import EditListSharingModal from '../components/EditListSharingModal'
import { CloseIcon } from '../components/Icons'

export default function ListDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [list, setList] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Nimen vaihto
  const [isRenaming, setIsRenaming] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [savingTitle, setSavingTitle] = useState(false)
  const [titleError, setTitleError] = useState(null)

  // Listan poisto
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  // Listan näkyvyyden ja ryhmäjakojen muokkaus
  const [isSharingModalOpen, setIsSharingModalOpen] = useState(false)

  // Elokuvan poisto listalta
  const [movieToRemove, setMovieToRemove] = useState(null)
  const [removingId, setRemovingId] = useState(null)
  const [actionError, setActionError] = useState(null)

  // Elokuvahaku ja lisäys
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [addingId, setAddingId] = useState(null)
  const [searchError, setSearchError] = useState(null)

  // Haetaan lista elokuvineen
  useEffect(() => {
    let cancelled = false

    const fetchList = async () => {
      try {
        setLoading(true)
        setError(null)
        setQuery('')
        setResults([])
        setIsRenaming(false)
        setIsDeleteModalOpen(false)
        setIsSharingModalOpen(false)
        setMovieToRemove(null)
        const response = await axios.get(`/api/lists/${id}`, {
          withCredentials: true,
        })
        if (!cancelled) setList(response.data)
      } catch (err) {
        console.error('Virhe listan haussa:', err)
        if (!cancelled) {
          setList(null)
          setError(
            err.response?.status === 404
              ? 'Listaa ei löytynyt.'
              : 'Listan lataaminen epäonnistui.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchList()

    return () => {
      cancelled = true
    }
  }, [id])

  // Elokuvahaku (debounce 400 ms)
  useEffect(() => {
    const trimmed = query.trim()

    if (trimmed.length < 2) return undefined

    let cancelled = false

    const timer = setTimeout(async () => {
      setSearching(true)

      try {
        const response = await axios.get(
          `/api/movies/search?q=${encodeURIComponent(trimmed)}`,
        )
        if (cancelled) return
        const data = response.data.results || response.data
        setResults(data.slice(0, 6))
      } catch (err) {
        console.error('Virhe elokuvahaussa:', err)
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 400)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  // Poistovahvistusten sulkeminen Escape-näppäimellä (ei kesken poiston)
  useEffect(() => {
    if (!isDeleteModalOpen && !movieToRemove) return

    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return

      if (isDeleteModalOpen && !deleting) {
        setIsDeleteModalOpen(false)
        setDeleteError(null)
      } else if (movieToRemove && !removingId) {
        setMovieToRemove(null)
        setActionError(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDeleteModalOpen, deleting, movieToRemove, removingId])

  // --- Nimen vaihto ---

  const startRename = () => {
    setEditTitle(list.title)
    setTitleError(null)
    setIsRenaming(true)
  }

  const cancelRename = () => {
    setIsRenaming(false)
    setTitleError(null)
  }

  const handleRename = async (e) => {
    e.preventDefault()

    // Tyhjää nimeä ei hyväksytä (myöskään pelkkiä välilyöntejä)
    const trimmedTitle = editTitle.trim()
    if (!trimmedTitle) {
      setTitleError('Listan nimi ei voi olla tyhjä')
      return
    }

    // Ei muutosta: suljetaan muokkaus ilman pyyntöä
    if (trimmedTitle === list.title) {
      cancelRename()
      return
    }

    try {
      setSavingTitle(true)
      setTitleError(null)
      const response = await axios.patch(
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${id}`
          : `/api/lists/${id}`,
        { title: trimmedTitle },
        { withCredentials: true },
      )
      setList((prev) => ({ ...prev, title: response.data.title }))
      setIsRenaming(false)
      window.dispatchEvent(new Event('lists-changed'))
    } catch (err) {
      console.error('Virhe nimen vaihdossa:', err)
      setTitleError(err.response?.data?.message || 'Nimen vaihto epäonnistui')
    } finally {
      setSavingTitle(false)
    }
  }

  // Päivitetään listan näkyvyys ja ryhmäjaot ilman uutta hakupyyntöä
  const handleSharingUpdated = (updatedList) => {
    setList((previousList) => ({
      ...previousList,
      visibility: updatedList.visibility,
      groups: updatedList.groups || [],
      can_manage: updatedList.can_manage ?? previousList.can_manage,
    }))
  }

  // --- Koko listan poisto ---

  const openDeleteModal = () => {
    setDeleteError(null)
    setIsDeleteModalOpen(true)
  }

  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false)
    setDeleteError(null)
  }

  const handleDeleteList = async () => {
    try {
      setDeleting(true)
      setDeleteError(null)
      const deleteUrl =
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${id}`
          : `/api/lists/${id}`
      await axios.delete(deleteUrl, {
        withCredentials: true,
      })
      window.dispatchEvent(new Event('lists-changed'))
      navigate('/lists')
    } catch (err) {
      console.error('Virhe listan poistossa:', err)
      setDeleteError(err.response?.data?.message || 'Listan poisto epäonnistui')
      setDeleting(false)
    }
  }

  // --- Elokuvat ---

  // Lisää elokuva listalle
  const handleAddMovie = async (movie) => {
    try {
      setAddingId(movie.id)
      setSearchError(null)
      const response = await axios.post(
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${id}/movies`
          : `/api/lists/${id}/movies`,
        { tmdbMovieId: movie.id },
        { withCredentials: true },
      )
      // Uusin elokuva listan alkuun
      setList((prev) => ({
        ...prev,
        movies: [response.data.movie, ...prev.movies],
      }))
    } catch (err) {
      console.error('Virhe elokuvan lisäyksessä:', err)
      setSearchError(err.response?.data?.message || 'Elokuvan lisäys epäonnistui')
    } finally {
      setAddingId(null)
    }
  }

  // Poista elokuva listalta
  const openRemoveMovieModal = (movie) => {
    setActionError(null)
    setMovieToRemove(movie)
  }

  const closeRemoveMovieModal = () => {
    if (removingId) return
    setMovieToRemove(null)
    setActionError(null)
  }

  const confirmRemoveMovie = async () => {
    if (!movieToRemove) return
    const movie = movieToRemove

    try {
      setRemovingId(movie.id)
      setActionError(null)
      const removeUrl =
        list.owner_type === 'group'
          ? `/api/lists/groups/lists/${id}/movies/${movie.id}`
          : `/api/lists/${id}/movies/${movie.id}`

      await axios.delete(removeUrl, {
        withCredentials: true,
      })
      setList((prev) => ({
        ...prev,
        movies: prev.movies.filter((m) => m.id !== movie.id),
      }))
      setMovieToRemove(null)
    } catch (err) {
      console.error('Virhe elokuvan poistossa:', err)
      setActionError(err.response?.data?.message || 'Elokuvan poisto epäonnistui')
    } finally {
      setRemovingId(null)
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6 text-[#1C1819] dark:text-[#F5F1EE] text-center">
        <p>Ladataan listaa...</p>
      </div>
    )
  }

  if (error || !list) {
    return (
      <div className="max-w-5xl mx-auto p-6 text-[#1C1819] dark:text-[#F5F1EE]">
        <p>{error || 'Listaa ei löytynyt.'}</p>
        <Link
          to="/lists"
          className="text-[#B81F2F] dark:text-[#FF4D5E] hover:underline mt-2 inline-block"
        >
          ← Takaisin listoihin
        </Link>
      </div>
    )
  }

  const movieIdsInList = new Set(list.movies.map((m) => m.id))
  const showResults = query.trim().length >= 2

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]">
      <Link
      to={-1}
      className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition mb-6 inline-flex items-center gap-2"
    >
      ← Takaisin
    </Link>

      {/* Otsikko ja toiminnot */}
      <div className="mb-6">
        {isRenaming ? (
          <form onSubmit={handleRename} noValidate>
            <label
              htmlFor="rename-title"
              className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1"
            >
              Listan nimi
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="rename-title"
                type="text"
                autoFocus
                value={editTitle}
                maxLength={255}
                onChange={(e) => {
                  setEditTitle(e.target.value)
                  if (titleError) setTitleError(null)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelRename()
                }}
                aria-invalid={titleError ? 'true' : 'false'}
                className={`flex-1 min-w-0 px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-lg font-bold focus:outline-none focus:border-[#B81F2F] ${
                  titleError ? 'border-[#C2410C]/70' : 'border-[#E3DAD6] dark:border-[#322C30]'
                }`}
              />
              <div className="flex gap-2 shrink-0">
                <button
                  type="submit"
                  disabled={savingTitle}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
                >
                  {savingTitle ? 'Tallennetaan...' : 'Tallenna'}
                </button>
                <button
                  type="button"
                  onClick={cancelRename}
                  disabled={savingTitle}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
                >
                  Peruuta
                </button>
              </div>
            </div>
            {titleError && (
              <p className="mt-2 text-xs text-[#C2410C] dark:text-[#FF7A45]">{titleError}</p>
            )}
          </form>
        ) : (
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold break-words">{list.title}</h1>
              <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
                {list.movies.length === 1
                  ? '1 elokuva'
                  : `${list.movies.length} elokuvaa`}
              </p>
              {/* Käyttäjän omistaman listan näkyvyys ja valitut ryhmät */}
              {list.owner_type === 'user' && (
                <div className="mt-2 text-sm text-[#5F565A] dark:text-[#A89FA3]">
                  <p>
                    {list.visibility === 'shared'
                      ? 'Jaettu ryhmille'
                      : 'Vain minulle'}
                  </p>

                  {list.visibility === 'shared' && list.groups?.length > 0 && (
                    <p className="mt-1">
                      {list.groups.map((group) => group.name).join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>

            {list.can_manage && (
              <div className="flex flex-wrap gap-2 shrink-0">
                {/* Vain käyttäjän omistaman listan omistaja voi muuttaa ryhmäjakoja */}
                {list.owner_type === 'user' && (
                  <button
                    type="button"
                    onClick={() => setIsSharingModalOpen(true)}
                    className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer"
                  >
                    Muokkaa näkyvyyttä
                  </button>
                )}
                <button
                  type="button"
                  onClick={startRename}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer"
                >
                  Nimeä uudelleen
                </button>
                <button
                  type="button"
                  onClick={openDeleteModal}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#C2410C]/20 text-[#C2410C] dark:text-[#FF7A45] border border-[#C2410C]/30 hover:bg-[#C2410C]/30 transition cursor-pointer"
                >
                  Poista lista
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Elokuvan lisäys hakemalla */}
      {list.can_manage && (
        <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-4 mb-6">
          <label
            htmlFor="add-movie"
            className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-2"
          >
            Lisää elokuva listalle
          </label>
          <input
            id="add-movie"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSearchError(null)
            }}
            placeholder="Hae elokuvaa nimellä..."
            className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F]"
          />

          {searchError && (
            <p className="mt-2 text-xs text-[#C2410C] dark:text-[#FF7A45]">{searchError}</p>
          )}

          {showResults && (
            <div className="mt-3">
              {searching ? (
                <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">Haetaan...</p>
              ) : results.length === 0 ? (
                <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">
                  Ei hakutuloksia.
                </p>
              ) : (
                <ul className="space-y-2">
                  {results.map((movie) => {
                    const alreadyInList = movieIdsInList.has(movie.id)

                    return (
                      <li
                        key={movie.id}
                        className="flex items-center gap-3 p-2 rounded-lg bg-[#F3EEEB] dark:bg-[#0F0D0E]/40 border border-[#E3DAD6] dark:border-[#322C30]/50"
                      >
                        {movie.poster_path ? (
                          <img
                            src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                            alt=""
                            className="w-10 h-14 object-cover rounded shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-14 rounded bg-[#F3EEEB] dark:bg-[#231F22] shrink-0" />
                        )}

                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{movie.title}</p>
                          <p className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
                            {movie.release_date
                              ? movie.release_date.split('-')[0]
                              : 'Ei vuotta'}
                          </p>
                        </div>

                        {alreadyInList ? (
                          <span className="text-xs text-[#2E7D4A] dark:text-[#4CAF6A] font-semibold shrink-0">
                            Listalla
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddMovie(movie)}
                            disabled={addingId === movie.id}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {addingId === movie.id ? 'Lisätään...' : '+ Lisää'}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {actionError && !movieToRemove && (
        <div className="mb-4 p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl">
          {actionError}
        </div>
      )}

      {/* Listan elokuvat */}
      {list.movies.length === 0 ? (
        <div className="text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
          Listalla ei ole vielä elokuvia. Hae elokuvia yllä olevasta kentästä.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-6">
          {list.movies.map((movie) => (
            <div key={movie.id} className="relative">
              {movie.unavailable ? (
                <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl aspect-[2/3] flex items-center justify-center text-center p-4 text-xs text-[#5F565A] dark:text-[#A89FA3]">
                  Elokuvan tietoja ei saatu ladattua (tunnus {movie.id})
                </div>
              ) : (
                <MovieCard movie={movie} />
              )}

              {list.can_manage && (
                <button
                  type="button"
                  onClick={() => openRemoveMovieModal(movie)}
                  disabled={removingId === movie.id}
                  aria-label={`Poista ${movie.title || 'elokuva'} listalta`}
                  className="absolute top-2 right-2 z-10 px-2 py-1 rounded-lg text-xs font-semibold bg-black/70 hover:bg-[#C2410C] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
                >
                  {removingId === movie.id ? (
                    '...'
                  ) : (
                    <>
                      <CloseIcon className="inline size-3.5 mr-1" /> Poista
                    </>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Elokuvan poiston vahvistus */}
      {movieToRemove && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !removingId) closeRemoveMovieModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-movie-title"
            className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl p-6 w-full max-w-sm shadow-2xl text-[#1C1819] dark:text-[#F5F1EE]"
          >
            <h2 id="remove-movie-title" className="text-lg font-bold mb-2">
              Poistetaanko elokuva?
            </h2>
            <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mb-5">
              Poistetaanko elokuva{' '}
              <strong>{movieToRemove.title || 'tämä elokuva'}</strong> listalta{' '}
              <strong>{list.title}</strong>?
            </p>

            {actionError && (
              <div className="mb-4 p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl">
                {actionError}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeRemoveMovieModal}
                disabled={Boolean(removingId)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={confirmRemoveMovie}
                disabled={Boolean(removingId)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#C2410C] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
              >
                {removingId === movieToRemove.id ? 'Poistetaan...' : 'Poista'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Listan poiston vahvistus */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) closeDeleteModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-list-title"
            className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl p-6 w-full max-w-sm shadow-2xl text-[#1C1819] dark:text-[#F5F1EE]"
          >
            <h2 id="delete-list-title" className="text-lg font-bold mb-2">
              Poistetaanko lista?
            </h2>
            <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mb-5">
              Lista <strong>{list.title}</strong>
              {list.movies.length > 0 &&
                ` ja sen ${list.movies.length} elokuvaa`}{' '}
              poistetaan pysyvästi. Toimintoa ei voi perua.
            </p>

            {deleteError && (
              <div className="mb-4 p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
              >
                Peruuta
              </button>
              <button
                type="button"
                onClick={handleDeleteList}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#C2410C] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Poistetaan...' : 'Poista lista'}
              </button>
            </div>
          </div>
        </div>
      )}

      <EditListSharingModal
        list={list}
        isOpen={isSharingModalOpen}
        onClose={() => setIsSharingModalOpen(false)}
        onSharingUpdated={handleSharingUpdated}
      />
    </div>
  )
}