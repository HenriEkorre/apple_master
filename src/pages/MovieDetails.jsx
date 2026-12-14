import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import axios from 'axios'
import MovieDetailsSkeleton from '../components/MovieDetailsSkeleton'
import AddToListButton from '../components/AddToListButton'
import { CalendarIcon, ClockIcon, StarIcon } from '../components/Icons'
import MovieReviews from '../components/MovieReviews'
import WatchProviders from '../components/WatchProviders'
import NowPlayingStatus from '../components/NowPlayingStatus'

export default function MovieDetails() {
  // Nappaa elokuvan ID URL-osoitteesta 
  const { id } = useParams()
  
  const [movie, setMovie] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchMovieDetails = async () => {
      setLoading(true)
      setError(null)

      try {
        // Pyydetään backendiltä kyseisen elokuvan tiedot ID:n perusteella
        const response = await axios.get(`/api/movies/${id}`)
        console.log('Elokuvan tiedot:', response.data)
        setMovie(response.data)
      } catch (err) {
        console.error('Virhe haettaessa elokuvan tietoja:', err)
        setError('Elokuvan tietojen lataaminen epäonnistui. Tarkista, että backend on päällä.')
      } finally {
        setLoading(false)
      }
    }

    if (id) {
      fetchMovieDetails()
    }
  }, [id])

  // Näytetään skeleton, kun tietoja haetaan
  if (loading) {
    return <MovieDetailsSkeleton />
  }

  // Jos tulee virhe
  if (error) {
    return (
      <div className="max-w-xl mx-auto p-8 text-center">
        <p className="text-[#C2410C] mb-4">{error}</p>
        <Link to="/search" className="px-4 py-2 bg-[#D62839] text-[#F5F1EE] rounded-lg hover:bg-[#C41F31] transition">
          Takaisin hakuun
        </Link>
      </div>
    )
  }

  if (!movie) return null

  return (
    <div className="max-w-4xl mx-auto p-6 text-[#1C1819] dark:text-[#F5F1EE]">
      {/* Linkki jolla pääsee takaisin edelliselle sivulle */}
      <Link to={-1} className="text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition mb-6 inline-flex items-center gap-2 cursor-pointer">
        ← Takaisin
      </Link>

      <div className="flex flex-col md:flex-row gap-8 bg-[#FFFDFB] dark:bg-[#181517] p-6 rounded-2xl shadow-lg border border-[#E3DAD6] dark:border-[#322C30]">
        {/* Elokuvan juliste */}
        {movie.poster_path ? (
          <img 
            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`} 
            alt={movie.title} 
            className="w-full md:w-72 aspect-[2/3] rounded-xl object-cover shadow-md bg-[#F3EEEB] dark:bg-[#231F22]"
          />
        ) : (
          <div className="w-full md:w-72 aspect-[2/3] bg-[#F3EEEB] dark:bg-[#231F22] rounded-xl flex items-center justify-center text-[#8C8387]">
            Ei kuvaa
          </div>
        )}

        {/* Elokuvan tiedot */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">{movie.title}</h1>
            
            {movie.tagline && (
              <p className="italic text-[#5F565A] dark:text-[#A89FA3] mb-4">"{movie.tagline}"</p>
            )}

            {/* Pienet metatiedot: julkaisuvuosi, kesto, arvosana */}
            <div className="flex flex-wrap gap-4 text-sm text-[#5F565A] dark:text-[#A89FA3] mb-4">
              {movie.release_date && <span className="flex items-center gap-1.5"><CalendarIcon /> {movie.release_date}</span>}
              {movie.runtime && <span className="flex items-center gap-1.5"><ClockIcon /> {movie.runtime} min</span>}
              {movie.vote_average && <span className="flex items-center gap-1.5"><StarIcon /> {movie.vote_average.toFixed(1)} / 10</span>}

              
            </div>

            {/* Genret badgeina */}
            {movie.genres && movie.genres.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {movie.genres.map(genre => (
                  <span key={genre.id} className="px-3 py-1 bg-[#D6283926] dark:bg-[#B81F2F]/50 text-[#B81F2F] dark:text-[#FF4D5E] text-xs rounded-full font-medium">
                    {genre.name}
                  </span>
                ))}
              </div>
            )}

            <h3 className="text-lg font-semibold mb-2">Juoni</h3>
            <p className="text-[#5F565A] dark:text-[#A89FA3] leading-relaxed">
              {movie.overview || 'Ei juonikuvausta saatavilla.'}
            </p>
          </div>

          {/* Lisää listalle ja teatteritila */}
          <div className="mt-6">
            <AddToListButton movieId={movie.id} />
            <NowPlayingStatus movieId={movie.id} />
          </div>
        </div>
      </div>

      {/* Striimauspalvelut */}
      <WatchProviders movieId={movie.id} />
      
      {/* Arvostelut */}
      <MovieReviews movieId={movie.id} />

      {/* Elokuvan traileri */}
      {movie.trailer && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4">Traileri</h2>

          <div className="w-full aspect-video overflow-hidden rounded-2xl bg-black shadow-lg">
            <iframe
              src={movie.trailer.embedUrl}
              title={movie.trailer.name || '$movie.title} - traileri'}
              className="w-full h-full border-0"
              allow="clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  )
}
