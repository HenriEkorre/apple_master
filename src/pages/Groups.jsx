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
    <div className="max-w-4xl mx-auto p-4 md:p-6 text-gray-900 dark:text-white">
      {/* Otsikko ja toiminnot */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Omat ryhmät</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Ryhmät, joiden jäsen tai ylläpitäjä olet</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition shadow cursor-pointer"
          >
            + Luo ryhmä
          </button>
          <Link
            to="/groups/browse"
            className="text-sm bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 px-4 py-2 rounded-lg text-indigo-600 dark:text-indigo-400 font-semibold transition"
          >
            ← Selaa muita ryhmiä
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3.5 bg-red-500/15 border border-red-500/40 text-red-700 dark:text-red-300 text-xs rounded-xl"
        >
          <p className="font-medium">{error}</p>
          {isAuthError && (
            <p className="mt-1 text-gray-600 dark:text-gray-400">
              Avaa kirjautuminen ylä- tai sivupalkin Kirjaudu-painikkeesta.
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400 text-sm">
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
                  className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 flex flex-col justify-between hover:border-indigo-500/60 hover:bg-gray-50 dark:hover:bg-gray-800/80 transition cursor-pointer group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-lg group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                        {group.name}
                      </h3>

                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                          group.type === 'public'
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {group.type}
                      </span>
                    </div>

                    <p className="text-gray-500 dark:text-gray-400 text-sm mb-4 line-clamp-2">
                      {group.description || 'Ei kuvausta'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5">
                      <UsersIcon /> Jäsen
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 font-semibold transition flex items-center gap-1">
                      Avaa ryhmä →
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-2 text-center py-12 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/50 rounded-xl text-gray-500 dark:text-gray-400 text-sm">
                <p className="mb-3">Et kuulu vielä mihinkään ryhmään.</p>
                <Link
                  to="/groups/browse"
                  className="text-sm bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 px-4 py-2 rounded-lg text-indigo-600 dark:text-indigo-400 font-semibold transition"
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