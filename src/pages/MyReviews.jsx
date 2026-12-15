import { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import StarRating from '../components/StarRating'
import Pagination from '../components/Pagination'

const PAGE_SIZE = 10

const SORT_OPTIONS = {
  newest: 'Uusimmat ensin',
  highest: 'Korkein arvosana ensin',
  lowest: 'Matalin arvosana ensin',
  title: 'Nimen mukaan (A–Ö)',
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('fi-FI') : ''

export default function MyReviews() {
  const navigate = useNavigate()
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const topRef = useRef(null)

  useEffect(() => {
    let cancelled = false

    const fetchReviews = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await axios.get('/api/reviews/my', {
          withCredentials: true,
        })
        if (!cancelled) setReviews(response.data)
      } catch (err) {
        console.error('Virhe omien arvostelujen haussa:', err)
        const status = err?.response?.status ?? err?.status
        if (!cancelled) {
          setError(
            status === 401
              ? 'Kirjaudu sisään nähdäksesi omat arvostelusi.'
              : 'Omien arvostelujen lataaminen ei onnistunut juuri nyt. Yritä hetken kuluttua uudelleen.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchReviews()

    return () => {
      cancelled = true
    }
  }, [])

  // Haku: elokuvan nimi tai arvostelun kommentti
  const filteredReviews = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('fi')
    if (!q) return reviews
    return reviews.filter(
      (r) =>
        (r.movie?.title || '').toLocaleLowerCase('fi').includes(q) ||
        (r.comment || '').toLocaleLowerCase('fi').includes(q)
    )
  }, [reviews, query])

  // Järjestys tehdään selaimessa
  const sortedReviews = useMemo(() => {
    const list = [...filteredReviews]
    const byDateDesc = (a, b) => new Date(b.created_at) - new Date(a.created_at)

    if (sortBy === 'highest') {
      return list.sort((a, b) => b.rating - a.rating || byDateDesc(a, b))
    }
    if (sortBy === 'lowest') {
      return list.sort((a, b) => a.rating - b.rating || byDateDesc(a, b))
    }
    if (sortBy === 'title') {
      return list.sort((a, b) => {
        // Elokuvat, joiden tietoja ei saatu, menevät loppuun
        if (!a.movie.title) return 1
        if (!b.movie.title) return -1
        return a.movie.title.localeCompare(b.movie.title, 'fi')
      })
    }
    return list.sort(byDateDesc)
  }, [filteredReviews, sortBy])

  // Sivutus (selaimessa)
  const totalPages = Math.max(1, Math.ceil(sortedReviews.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const pagedReviews = useMemo(
    () =>
      sortedReviews.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
      ),
    [sortedReviews, currentPage]
  )

  const handlePageChange = (newPage) => {
    setPage(newPage)
    // Vierittävä elementti on App.jsx:n sisempi overflow-y-auto-div, ei ikkuna
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length
      : null

  const isAuthError = error?.includes('Kirjaudu sisään')

  return (
    <div
      ref={topRef}
      className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]"
    >
      {/* Otsikko ja yhteenveto */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Arvostelusi</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
            {loading
              ? 'Ladataan...'
              : error
                ? 'Arvosteluja ei voitu näyttää'
                : reviews.length === 0
                  ? 'Et ole vielä arvostellut yhtään elokuvaa'
                  : `${reviews.length === 1 ? '1 arvostelu' : `${reviews.length} arvostelua`} · keskiarvosi ${averageRating
                      .toFixed(1)
                      .replace('.', ',')} / 5`}
          </p>
        </div>

        {!error && reviews.length > 1 && (
          <div className="flex flex-col sm:flex-row gap-2">
            <div>
              <label htmlFor="review-search" className="sr-only">
                Hae arvosteluista
              </label>
              <input
                id="review-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Hae nimellä tai kommentista"
                className="w-full sm:w-64 px-3 py-2 bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-lg text-sm text-[#1C1819] dark:text-[#F5F1EE] placeholder:text-[#5F565A] dark:placeholder:text-[#A89FA3] focus:outline-none focus:border-[#B81F2F]"
              />
            </div>
            <div>
            <label htmlFor="review-sort" className="sr-only">
              Järjestys
            </label>
            <select
              id="review-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value)
                setPage(1)
              }}
              className="px-3 py-2 bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-lg text-sm text-[#1C1819] dark:text-[#F5F1EE] focus:outline-none focus:border-[#B81F2F] cursor-pointer"
            >
              {Object.entries(SORT_OPTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3.5 bg-[#C2410C]/15 border border-[#C2410C]/40 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl"
        >
          <p className="font-medium">{error}</p>
          {isAuthError && (
            <p className="mt-1 text-[#5F565A] dark:text-[#A89FA3]">
              Avaa kirjautuminen ylä- tai sivupalkin Kirjaudu-painikkeesta.
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse" aria-busy="true">
          <span className="sr-only">Ladataan arvosteluja...</span>
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-32 rounded-xl bg-[#F3EEEB] dark:bg-[#231F22]" />
          ))}
        </div>
      ) : error ? null : reviews.length === 0 ? (
        <div className="text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
          <p className="mb-3">Arvostele elokuvia, niin ne ilmestyvät tänne.</p>
          <Link
            to="/"
            className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition"
          >
            Selaa elokuvia →
          </Link>
        </div>
      ) : sortedReviews.length === 0 ? (
        <div className="text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
          <p className="mb-3">Haulla ei löytynyt arvosteluja.</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition cursor-pointer"
          >
            Tyhjennä haku
          </button>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {pagedReviews.map((review) => {
              const { movie } = review
              const year = movie.release_date ? movie.release_date.split('-')[0] : null
              const targetUrl = `/movie/${movie.id}`

              const handleCardClick = (e) => {
                if (e.target.closest('a, button')) return
                if (window.getSelection()?.toString()) return
                navigate(targetUrl)
              }

              const handleCardKeyDown = (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(targetUrl)
                }
              }

              return (
                <li
                  key={review.id}
                  role="link"
                  tabIndex={0}
                  onClick={handleCardClick}
                  onKeyDown={handleCardKeyDown}
                  className="group flex gap-4 bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] hover:border-[#B81F2F]/60 rounded-xl p-4 cursor-pointer transition focus:outline-none focus:border-[#B81F2F]/60"
                >
                  {/* Juliste */}
                  <div className="shrink-0">
                    {movie.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
                        alt={movie.title || `Elokuva ${movie.id}`}
                        loading="lazy"
                        className="w-20 aspect-[2/3] object-cover rounded-lg bg-[#F3EEEB] dark:bg-[#231F22]"
                      />
                    ) : (
                      <div className="w-20 aspect-[2/3] rounded-lg bg-[#F3EEEB] dark:bg-[#231F22] flex items-center justify-center text-[10px] text-[#5F565A] dark:text-[#A89FA3] text-center p-1">
                        Ei kuvaa
                      </div>
                    )}
                  </div>

                  {/* Tiedot */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <Link
                        to={targetUrl}
                        className="font-bold text-lg group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] transition truncate"
                      >
                        {movie.title || `Elokuva ${movie.id}`}
                        {year && (
                          <span className="ml-2 text-sm font-normal text-[#5F565A] dark:text-[#A89FA3]">
                            ({year})
                          </span>
                        )}
                      </Link>
                      <span className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
                        {formatDate(review.created_at)}
                      </span>
                    </div>

                    {movie.unavailable && (
                      <p className="text-xs text-[#5F565A] dark:text-[#A89FA3]">
                        Elokuvan tietoja ei saatu ladattua.
                      </p>
                    )}

                    <div className="mt-1.5 flex items-center gap-2">
                      <StarRating value={review.rating} size="sm" />
                      <span className="text-sm font-semibold">{review.rating} / 5</span>
                    </div>

                    {review.comment && (
                      <p className="mt-2 text-sm text-[#5F565A] dark:text-[#A89FA3] whitespace-pre-wrap break-words">
                        {review.comment}
                      </p>
                    )}

                    <Link
                      to={targetUrl}
                      className="inline-block mt-3 text-xs font-semibold text-[#B81F2F] dark:text-[#FF4D5E] group-hover:underline"
                    >
                      Avaa elokuva ja muokkaa arvostelua →
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  )
}
