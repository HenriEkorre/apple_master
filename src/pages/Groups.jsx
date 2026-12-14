import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import CreateGroupModal from '../components/CreateGroupModal'
import { UsersIcon } from '../components/Icons'

export default function Groups() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const navigate = useNavigate()

  // Haetaan käyttäjän omat ryhmät backendistä
  useEffect(() => {
    const fetchGroups = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await axios.get('/api/groups/my', { withCredentials: true })
        setGroups(response.data)
      } catch (err) {
        console.error('Virhe ryhmien haussa:', err)
        const status = err?.response?.status ?? err?.status
        setError(
          status === 401
            ? 'Kirjaudu sisään nähdäksesi omat ryhmäsi.'
            : 'Omien ryhmien lataaminen ei onnistunut juuri nyt. Yritä hetken kuluttua uudelleen.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchGroups()
  }, [])

  // Kutsutaan kun uusi ryhmä on luotu onnistuneesti modaalissa
  const handleGroupCreated = (newGroup) => {
    // Lisätään uusi ryhmä suoraan listan alkuun
    setGroups((prevGroups) => [newGroup, ...prevGroups])
  }

  const isAuthError = error?.includes('Kirjaudu sisään')

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]">
      {/* Otsikko ja toiminnot */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Omat ryhmät</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">Ryhmät, joiden jäsen tai ylläpitäjä olet</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] text-sm font-semibold px-4 py-2 rounded-lg transition shadow cursor-pointer"
          >
            + Luo ryhmä
          </button>
          <Link
            to="/groups/browse"
            className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition"
          >
            ← Selaa muita ryhmiä
          </Link>
        </div>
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
        <div className="text-center py-12 text-[#5F565A] dark:text-[#A89FA3] text-sm">
          Ladataan ryhmiä...
        </div>
      ) : (
        !error && (
          /* Ryhmälista */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                          group.type === 'public'
                            ? 'bg-[#2E7D4A]/20 text-[#2E7D4A] dark:text-[#4CAF6A]'
                            : 'bg-[#B26F0A]/20 text-[#B26F0A] dark:text-[#F5B83D]'
                        }`}
                      >
                        {group.type}
                      </span>
                    </div>

                    <p className="text-[#5F565A] dark:text-[#A89FA3] text-sm mb-4 line-clamp-2">
                      {group.description || 'Ei kuvausta'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#E3DAD6] dark:border-[#322C30] text-xs text-[#5F565A] dark:text-[#A89FA3]">
                    <span className="flex items-center gap-1.5">
                      <UsersIcon /> Jäsen
                    </span>
                    <span className="text-[#B81F2F] dark:text-[#FF4D5E] group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] font-semibold transition flex items-center gap-1">
                      Avaa ryhmä →
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-2 text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
                <p className="mb-3">Et kuulu vielä mihinkään ryhmään.</p>
                <Link
                  to="/groups/browse"
                  className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition"
                >
                  Etsi kiinnostavia ryhmiä selaamalla →
                </Link>
              </div>
            )}
          </div>
        )
      )}

      <CreateGroupModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onGroupCreated={handleGroupCreated}
      />
    </div>
  )
}