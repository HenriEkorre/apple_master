import { useState, useEffect } from 'react'
import axios from 'axios'
import CreateListModal from '../components/CreateListModal'
import { Link } from 'react-router-dom'

export default function Lists() {
  const [lists, setLists] = useState([])
  const [sharedLists, setSharedLists] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Haetaan käyttäjän omat ja ryhmien kautta jaetut listat backendistä
  useEffect(() => {
    let cancelled = false

    const fetchLists = async () => {
      try {
        setLoading(true)
        setError(null)
        // Haetaan omat ja jaetut listat samanaikaisesti
        const [myListsResponse, sharedListsResponse] = await Promise.all([
          axios.get('/api/lists/my', {
            withCredentials: true,
          }),
          axios.get('/api/lists/shared', {
            withCredentials: true,
          }),
        ])

        if (!cancelled) {
          setLists(myListsResponse.data)
          setSharedLists(sharedListsResponse.data)
        }
      } catch (err) {
        console.error('Virhe listojen haussa:', err)
        const status = err?.response?.status ?? err?.status
        if (!cancelled) {
          setError(
            status === 401
              ? 'Kirjaudu sisään nähdäksesi omat ja jaetut listasi.'
              : 'Listojen lataaminen ei onnistunut juuri nyt. Yritä hetken kuluttua uudelleen.'
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchLists()

    return () => {
      cancelled = true
    }
  }, [])

  // Uusi lista lisätään listan loppuun (backend palauttaa vanhimmat ensin)
  const handleListCreated = (newList) => {
    setLists((prevLists) => [...prevLists, newList])
  }

  const isAuthError = error?.includes('Kirjaudu sisään')

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]">
      {/* Otsikko ja toiminnot */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Omat listat</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">
            Omat elokuvalistasi, esimerkiksi "Katso yksin" tai "Katso ryhmässä"
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] text-sm font-semibold px-4 py-2 rounded-lg transition shadow cursor-pointer shrink-0"
        >
          + Luo lista
        </button>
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
          Ladataan listoja...
        </div>
      ) : (
        !error && (
          <>
            {lists.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lists.map((list) => (
                  <Link
                    key={list.id}
                    to={`/lists/${list.id}`}
                    className="block bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] hover:border-[#B81F2F]/60 rounded-xl p-5 transition"
                  >
                    <h3 className="font-bold text-lg truncate">{list.title}</h3>
                    <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
                      {list.movie_count === 1
                        ? '1 elokuva'
                        : `${list.movie_count ?? 0} elokuvaa`}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
                <p className="mb-3">Sinulla ei ole vielä yhtään listaa.</p>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition cursor-pointer"
                >
                  Luo ensimmäinen lista →
                </button>
              </div>
            )}

            {/* Ryhmien kautta käyttäjälle jaetut listat */}
            <div className="mt-10">
              <div className="mb-4">
                <h2 className="text-xl font-bold">Jaetut listat</h2>
                <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">
                  Ryhmiesi kautta sinulle jaetut elokuvalistat
                </p>
              </div>

              {sharedLists.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sharedLists.map((list) => (
                    <Link
                      key={list.id}
                      to={`/lists/${list.id}`}
                      className="block bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] hover:border-[#B81F2F]/60 rounded-xl p-5 transition"
                    >
                      <h3 className="font-bold text-lg truncate">{list.title}</h3>

                      {/* Näytetään listan ryhmä, jos backend palauttaa ryhmän nimen */}
                      {list.group_name && (
                        <p className="text-sm text-[#B81F2F] dark:text-[#FF4D5E] mt-1">
                          {list.group_name}
                        </p>
                      )}

                      <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
                        {list.movie_count === 1
                          ? '1 elokuva'
                          : `${list.movie_count ?? 0} elokuvaa`}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 bg-[#F3EEEB] dark:bg-[#181517]/50 border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl text-[#5F565A] dark:text-[#A89FA3] text-sm">
                  Sinulle ei ole vielä jaettu ryhmien listoja.
                </div>
              )}
            </div>
          </>
        )
      )}

      <CreateListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onListCreated={handleListCreated}
      />
    </div>
  )
}