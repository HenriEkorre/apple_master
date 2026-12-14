import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom' 
import axios from 'axios'
import { useAuth } from '../AuthProvider'

export default function Search() {
  const [searchParams] = useSearchParams()
  const searchQuery = searchParams.get('q') || ''
  const { user } = useAuth()
  
  const [movies, setMovies] = useState([])
  const [people, setPeople] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [peopleError, setPeopleError] = useState(null)
  const [groupsError, setGroupsError] = useState(null)

  useEffect(() => {
    if (!searchQuery.trim()) {
      setMovies([])
      setPeople([])
      setGroups([])
      setError(null)
      setPeopleError(null)
      setGroupsError(null)
      return
    }

    // Estää vanhentuneen vastauksen ylikirjoittamasta uudempaa hakua
    let cancelled = false

    const fetchAllResults = async () => {
      setLoading(true)
      setError(null)
      setPeopleError(null)
      setGroupsError(null)

      // Haetaan elokuvat, henkilöt ja ryhmät rinnakkain
      const moviesRequest = axios.get(
        `/api/movies/search?q=${encodeURIComponent(searchQuery)}`
      )

      const peopleRequest = axios.get(
        `/api/people/search?q=${encodeURIComponent(searchQuery)}`
      )

      // Ryhmähaku vaatii kirjautumisen
      const groupsRequest = user
        ? axios.get(`/api/groups/search?q=${encodeURIComponent(searchQuery)}`, {
          withCredentials: true,
        })
        : Promise.resolve(null)

      const [movieResult, peopleResult, groupResult] = await Promise.allSettled([
        moviesRequest,
        peopleRequest,
        groupsRequest,
      ])

      if (cancelled) return

      // 1. Elokuvat
      if (movieResult.status === 'fulfilled') {
        const movieData = movieResult.value.data
        setMovies(movieData.results || movieData)
      } else {
        console.error('Virhe elokuvahaussa:', movieResult.reason)
        setMovies([])
        setError('Hakutulosten hakeminen epäonnistui.')
      }

      // 2. Henkilöt
      if (peopleResult.status === 'fulfilled') {
        const peopleData = peopleResult.value.data
        setPeople(peopleData.results || peopleData)
      } else {
        console.error('Virhe henkilöhaussa:', peopleResult.reason)
        setPeople([])
        setPeopleError('Henkilöiden hakeminen epäonnistui.')
      }

      // 3. Ryhmät
      if (groupResult.status === 'fulfilled') {
        setGroups(groupResult.value ? groupResult.value.data : [])
      } else {
        console.error('Virhe ryhmähaussa:', groupResult.reason)
        setGroups([])
        setGroupsError('Ryhmien hakeminen epäonnistui.')
      }

      setLoading(false)
    }

    fetchAllResults()

    return () => {
      cancelled = true
    }
  }, [searchQuery, user?.id])

  return (
    <div className="p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE] max-w-7xl mx-auto">
      <h2 className="text-2xl font-bold mb-2">Hakutulokset</h2>
      {searchQuery && (
        <p className="mb-8 text-[#5F565A] dark:text-[#A89FA3] text-sm">
          Haulla: <span className="text-[#1C1819] dark:text-[#F5F1EE] font-semibold">"{searchQuery}"</span>
        </p>
      )}

      {loading && (
        <div className="flex justify-center my-12">
          <p className="text-[#B81F2F] animate-pulse text-sm">Etsitään tuloksia...</p>
        </div>
      )}

      {error && (
        <div className="bg-[#C2410C]/50 border border-[#C2410C] p-4 rounded-lg mb-6 text-[#FF7A45] text-sm">
          {error}
        </div>
      )}

      {peopleError && (
        <div className="bg-[#C2410C]/50 border border-[#C2410C] p-4 rounded-lg mb-6 text-[#FF7A45] text-sm">
          {peopleError}
        </div>
      )}

      {groupsError && (
        <div className="bg-[#C2410C]/50 border border-[#C2410C] p-4 rounded-lg mb-6 text-[#FF7A45] text-sm">
          {groupsError}
        </div>
      )}

      {/* Ryhmähaku vaatii kirjautumisen */}
      {!user && searchQuery && !loading && (
        <div className="bg-[#FAF7F5] dark:bg-[#181517]/60 border border-[#E3DAD6] dark:border-[#322C30]/50 p-4 rounded-lg mb-6 text-[#5F565A] dark:text-[#A89FA3] text-sm">
          Kirjaudu sisään nähdäksesi myös ryhmähaun tulokset.
        </div>
      )}

      {/* --- ELOKUVAT -TULOKSET --- */}
      {!loading && movies.length > 0 && (
        <div className="mb-10">
          <h3 className="text-lg font-bold mb-4 text-[#B81F2F] dark:text-[#FF4D5E] border-b border-[#E3DAD6] dark:border-[#322C30] pb-2">Elokuvat ({movies.length})</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {movies.map((movie) => (
              <Link 
                key={movie.id} 
                to={`/movie/${movie.id}`}
                className="bg-[#FFFDFB] dark:bg-[#181517] rounded-xl overflow-hidden shadow-lg hover:scale-105 transition-all duration-200 border border-[#E3DAD6] dark:border-[#322C30]/50 flex flex-col group block"
              >
                {movie.poster_path ? (
                  <img 
                    src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} 
                    alt={movie.title || movie.name} 
                    className="w-full h-64 object-cover"
                  />
                ) : (
                  <div className="w-full h-64 bg-[#F3EEEB] dark:bg-[#231F22] flex items-center justify-center text-[#5F565A] dark:text-[#A89FA3] text-xs">
                    Ei kuvaa
                  </div>
                )}
                <div className="p-3 flex flex-col justify-between flex-grow">
                  <h3 className="font-semibold text-sm truncate text-[#1C1819] dark:text-[#F5F1EE] group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] transition-colors">
                    {movie.title || movie.name}
                  </h3>
                  <p className="text-xs text-[#5F565A] dark:text-[#A89FA3] mt-1">
                    {movie.release_date ? movie.release_date.split('-')[0] : 'Ei vuotta'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* --- HENKILÖT JA RYHMÄT -TULOKSET --- */}
      {!loading && (people.length > 0 || groups.length > 0) && (
        <section className="border-t border-[#E3DAD6] dark:border-[#322C30] pt-8">
          <h3 className="text-lg font-bold mb-5 text-[#B81F2F] dark:text-[#FF4D5E]">Henkilöt ja ryhmät</h3>

          {people.length > 0 && (
            <div className="mb-7">
              <h4 className="text-sm font-semibold mb-3 text-[#5F565A] dark:text-[#A89FA3]">Henkilöt ({people.length})</h4>
              <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory">
                {people.map((person) => (
                  <Link
                    key={person.id}
                    to={`/person/${person.id}`}
                    className="w-36 md:w-40 shrink-0 snap-start bg-[#FFFDFB] dark:bg-[#181517] rounded-xl overflow-hidden border border-[#E3DAD6] dark:border-[#322C30]/50"
                  >
                    {person.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${person.profile_path}`}
                        alt={person.name}
                        className="w-full h-52 object-cover"
                      />
                    ) : (
                      <div className="w-full h-52 bg-[#F3EEEB] dark:bg-[#231F22] flex items-center justify-center text-3xl font-bold text-[#5F565A] dark:text-[#A89FA3]">
                        {person.name?.charAt(0) || '?'}
                      </div>
                    )}
                    <div className="p-3">
                      <h5 className="font-semibold text-sm text-[#1C1819] dark:text-[#F5F1EE] truncate">{person.name}</h5>
                      {person.known_for_department && (
                        <p className="text-xs text-[#5F565A] dark:text-[#A89FA3] mt-1">{person.known_for_department}</p>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {groups.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-3 text-[#5F565A] dark:text-[#A89FA3]">Ryhmät ({groups.length})</h4>
              <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory">
                {groups.map((group) => (
                  <Link
                    key={group.id}
                    to={`/groups/${group.id}`}
                    className="w-72 shrink-0 snap-start bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30]/50 rounded-xl p-4 hover:border-[#B81F2F] transition block group"
                  >
                    <h5 className="font-bold text-base text-[#1C1819] dark:text-[#F5F1EE] group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] transition mb-1">
                      {group.name}
                    </h5>
                    <p className="text-xs text-[#5F565A] dark:text-[#A89FA3] line-clamp-2 mb-3">
                      {group.description || 'Ei kuvausta'}
                    </p>
                    <div className="flex justify-between items-center text-xs text-[#5F565A] dark:text-[#A89FA3]">
                      <span className="capitalize px-2 py-0.5 rounded bg-[#FAF7F5] dark:bg-[#0F0D0E]">
                        {group.type === 'closed' ? 'closed · kutsulla' : group.type}
                      </span>
                      <span>{group.member_count ?? 0} jäsentä</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Ei mitään tuloksia */}
      {!loading && searchQuery && movies.length === 0 && people.length === 0 && groups.length === 0 && !error && !peopleError && !groupsError && (
        <p className="text-[#5F565A] dark:text-[#A89FA3] text-sm mt-6">Ei löytynyt elokuvia, henkilöitä tai ryhmiä hakusanalla "{searchQuery}".</p>
      )}

      {!searchQuery && !loading && (
        <p className="text-[#5F565A] dark:text-[#A89FA3] text-sm mt-4">Kirjoita hakusana hakeaksesi elokuvia, henkilöitä ja ryhmiä.</p>
      )}
    </div>
  )
}
