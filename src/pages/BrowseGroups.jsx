import { useState, useEffect, useCallback, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import CreateGroupModal from '../components/CreateGroupModal'
import Pagination from '../components/Pagination'
import { UsersIcon } from '../components/Icons'

const PAGE_SIZE = 12

export default function BrowseGroups() {
  const [searchParams, setSearchParams] = useSearchParams()

  // Hakusana ja sivunumero luetaan osoitteesta (toimii takaisin-napin ja päivityksen kanssa)
  const urlQuery = searchParams.get('q') || ''
  const parsedPage = parseInt(searchParams.get('page'), 10)
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1

  const [searchInput, setSearchInput] = useState(urlQuery)
  const [groups, setGroups] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const navigate = useNavigate()

  const topRef = useRef(null)
  // Ohitetaan vanhentuneet vastaukset (esim. sivu tai hakusana vaihtuu kesken latauksen)
  const requestIdRef = useRef(0)

  // Päivittää osoitteen parametrit. null/tyhjä arvo poistaa parametrin.
  const updateParams = useCallback(
    (changes, { replace = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          Object.entries(changes).forEach(([key, value]) => {
            if (value === null || value === undefined || value === '') next.delete(key)
            else next.set(key, String(value))
          })
          return next
        },
        { replace },
      )
    },
    [setSearchParams],
  )

  // Hakusana siirretään osoitteeseen vasta, kun kirjoittaminen on tauonnut hetkeksi.
  // Uusi haku palaa aina ensimmäiselle sivulle.
  useEffect(() => {
    const trimmed = searchInput.trim()
    if (trimmed === urlQuery) return

    const timer = setTimeout(() => {
      updateParams({ q: trimmed, page: null }, { replace: true })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, urlQuery, updateParams])

  // Kun osoite muuttuu muuten (esim. takaisin-nappi), päivitetään hakukenttä vastaamaan sitä
  useEffect(() => {
    setSearchInput((current) => (current.trim() === urlQuery ? current : urlQuery))
  }, [urlQuery])

  // Haetaan nykyinen sivu palvelimelta
  useEffect(() => {
    const requestId = ++requestIdRef.current

    const fetchGroups = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await axios.get('/api/groups/browse', {
          params: { q: urlQuery, page, limit: PAGE_SIZE },
          withCredentials: true,
        })

        if (requestId !== requestIdRef.current) return

        setGroups(response.data.groups)
        setTotal(response.data.total)
      } catch (err) {
        console.error('Virhe ryhmien haussa:', err)
        if (requestId === requestIdRef.current) {
          setError('Ryhmien lataaminen epäonnistui.')
        }
      } finally {
        if (requestId === requestIdRef.current) setLoading(false)
      }
    }

    fetchGroups()
  }, [urlQuery, page, refreshKey])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Jos osoitteen sivunumero ylittää sivujen määrän (esim. käsin muokattu tai ryhmiä poistettu),
  // siirrytään viimeiselle sivulle
  useEffect(() => {
    if (!loading && !error && page > totalPages) {
      updateParams({ page: totalPages === 1 ? null : totalPages }, { replace: true })
    }
  }, [loading, error, page, totalPages, updateParams])

  // Sivun vaihto: osoite päivittyy ja näkymä vierittyy listan alkuun
  const goToPage = (nextPage) => {
    updateParams({ page: nextPage === 1 ? null : nextPage })
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Kun uusi ryhmä on luotu onnistuneesti modaalissa
  const handleGroupCreated = () => {
    // Palataan ensimmäiselle sivulle ja haetaan lista uudelleen
    updateParams({ page: null })
    setRefreshKey((key) => key + 1)
  }

  // "Näytetään 13–24 / 150 ryhmää"
  const rangeStart = (page - 1) * PAGE_SIZE + 1
  const rangeEnd = rangeStart + groups.length - 1

  return (
    <div
      ref={topRef}
      className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE] scroll-mt-24"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Selaa ryhmiä</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">Löydä uusia elokuvakerhoja ja siirry tarkastelemaan niitä</p>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] text-sm font-semibold px-4 py-2 rounded-lg transition shadow cursor-pointer"
          >
            + Luo ryhmä
          </button>
          <Link to="/groups" className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition">
            ← Omat ryhmät
          </Link>
        </div>
      </div>

      {/* Hakukenttä */}
      <div className="mb-2">
        <label htmlFor="group-search" className="sr-only">
          Hae ryhmiä
        </label>
        <input 
          id="group-search"
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Hae ryhmiä nimellä tai kuvauksella..."
          className="w-full px-4 py-2.5 bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F]"
        />
      </div>

      {/* Tulosten määrä */}
      <p
        className="mb-6 text-xs text-[#5F565A] dark:text-[#A89FA3] min-h-4"
        aria-live="polite"
      >
        {!error && total > 0 && groups.length > 0 &&
          `Näytetään ${rangeStart}–${rangeEnd} / ${total} ryhmää`}
      </p>

      {error && (
        <div className="mb-4 p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl">
          {error}
        </div>
      )}

      {loading && groups.length === 0 ? (
        <div className="text-center py-12 text-[#5F565A] dark:text-[#A89FA3] text-sm">
          Ladataan ryhmiä...
        </div>
      ) : (
        <>
          {/* Ryhmälista. Sivua vaihtaessa vanha lista näkyy himmeänä, kunnes uusi on ladattu. */}
          <div
            aria-busy={loading}
            className={`grid grid-cols-1 md:grid-cols-2 gap-4 transition-opacity ${
              loading ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            {groups.length > 0 ? (
              groups.map((group) => (
                <div 
                  key={group.id} 
                  onClick={() => navigate(`/groups/${group.id}`)}
                  className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-5 flex flex-col justify-between hover:border-[#B81F2F]/60 hover:bg-[#F3EEEB] dark:hover:bg-[#181517]/80 transition cursor-pointer group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-lg group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] transition">
                        {group.name}
                      </h3>
                      
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                          group.type === 'public' ? 'bg-[#2E7D4A]/20 text-[#2E7D4A] dark:text-[#4CAF6A]' : 'bg-[#B26F0A]/20 text-[#B26F0A] dark:text-[#F5B83D]'
                        }`}>
                          {group.type}
                        </span>
                      </div>
                    </div>

                    <p className="text-[#5F565A] dark:text-[#A89FA3] text-sm mb-4 line-clamp-2">
                      {group.description || 'Ei kuvausta'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E3DAD6] dark:border-[#322C30] text-xs text-[#5F565A] dark:text-[#A89FA3]">
                    <span className="flex items-center gap-1.5">
                      <UsersIcon />{' '}
                      {group.member_count === 1
                        ? '1 jäsen'
                        : `${group.member_count ?? 0} jäsentä`}
                    </span>
                    
                    <span className="text-[#B81F2F] dark:text-[#FF4D5E] group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] font-semibold transition flex items-center gap-1">
                      Näytä ryhmä →
                    </span>
                  </div>
                </div>
              ))
            ) : (
              !error && !loading && (
                <div className="col-span-2 text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
                  <p>Ei löydettyjä ryhmiä.</p>
                </div>
              )
            )}
          </div>

          {/* Sivutus */}
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={goToPage}
            disabled={loading}
          />
        </>
      )}

      {/* Ryhmän luontimodali */}
      <CreateGroupModal 
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onGroupCreated={handleGroupCreated}
      />
    </div>
  )
}