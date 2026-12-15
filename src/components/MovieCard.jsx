import { Link } from 'react-router-dom'
import { StarIcon } from './Icons'
import Logo from './Logo'

export default function MovieCard({ movie, compact = false }) {
  const imageUrl = movie.poster_path?.startsWith('http')
    ? movie.poster_path
    : movie.poster_path
      ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
      : 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=500&q=80'

  if (compact) {
    return (
      <Link
        to={`/movie/${movie.id}`}
        className="flex h-[60px] w-full items-center gap-2 overflow-hidden rounded-lg border border-[#E3DAD6] bg-[#FFFDFB] transition hover:border-[#B81F2F] dark:border-[#322C30] dark:bg-[#181517]"
      >
        <img
          src={imageUrl}
          alt=""
          className="h-[60px] w-10 shrink-0 object-cover"
          loading="lazy"
        />
        <span className="min-w-0 px-2">
          <span className="block line-clamp-2 text-sm font-semibold text-[#1C1819] dark:text-[#F5F1EE]">
            {movie.title || movie.name}
          </span>
          {movie.release_date && (
            <span className="block text-xs text-[#5F565A] dark:text-[#A89FA3]">
              {movie.release_date.split('-')[0]}
            </span>
          )}
        </span>
      </Link>
    )
  }

  const hasGlobalReviews =
    movie.global_review_count > 0 &&
    typeof movie.global_review_average === 'number'
  const globalRating = hasGlobalReviews
    ? movie.global_review_average
    : typeof movie.vote_average !== 'number'
      ? null
      : movie.vote_average / 2
  const globalRatingLabel =
    typeof globalRating !== 'number' ? '-' : globalRating.toFixed(1)
  const globalRatingDescription = hasGlobalReviews
    ? `Keskiarvo ${movie.global_review_count} tietokannan arvostelusta.`
    : 'Tietokannan arvosteluja ei vielä ole. Näytetään TMDB-arvosana muunnettuna asteikolle 0–5.'
  const hasFriendReviews =
    movie.friends_review_count > 0 &&
    typeof movie.friends_average === 'number'
  const friendsRating = hasFriendReviews
    ? movie.friends_average.toFixed(1)
    : '-'

  const isInTheaters = Boolean(movie.theatres?.in_theaters)

  const allStreamingProviders = [
    ...(movie.streaming?.providers?.flatrate || []),
    ...(movie.streaming?.providers?.rent || []),
    ...(movie.streaming?.providers?.buy || []),
  ]
  const uniqueProviders = Array.from(
    new Map(
      allStreamingProviders.map((provider) => [provider.provider_id, provider]),
    ).values(),
  ).slice(0, 5)

  return (
    // Koko kortti toimii linkkinä reitille /movie/:id
    <Link
      to={`/movie/${movie.id}`}
      className="h-full bg-[#FFFDFB] dark:bg-[#181517] border-b border-[#E3DAD6] dark:border-[#322C30] rounded-xl overflow-hidden shadow-lg border border-[#E3DAD6]/60 hover:border-[#B81F2F] transition-all duration-300 flex flex-col group block"
    >
      {/* Elokuvan juliste / Kuva */}
      <div className="relative aspect-[2/3] overflow-hidden bg-[#0F0D0E]">
        <img
          src={imageUrl}
          alt={movie.title || movie.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {isInTheaters && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2E7D4A]/95 text-[#F5F1EE] text-[11px] font-semibold shadow-md">
            <span className="w-2 h-2 rounded-full bg-[#FFFDFB]" />
            Teattereissa nyt
          </span>
        )}
      </div>

      {/* Tiedot */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          <h3 className="font-semibold text-[#1C1819] dark:text-[#F5F1EE] text-base line-clamp-1 group-hover:text-[#B81F2F] transition-colors">
            {movie.title || movie.name}
          </h3>
          <p className="text-xs text-[#1C1819] dark:text-[#F5F1EE] mt-1 mb-3">
            {movie.release_date
              ? movie.release_date.split('-')[0]
              : 'Ei julkaisupäivää'}
          </p>

          {/* Arviot eriteltynä */}
          <div className="space-y-1.5 bg-[#FFFDFB] dark:bg-[#0F0D0E] p-2.5 rounded-lg border border-[#E3DAD6] dark:border-[#322C30]/50 text-[#1C1819] dark:text-[#A89FA3] text-xs">
            <div className="flex items-center justify-between text-[#8C8387]">
              <span className="flex items-center gap-1 text-xs text-[#1C1819] dark:text-[#F5F1EE]">
                Kaikki:
                <span
                  title={globalRatingDescription}
                  aria-label={globalRatingDescription}
                  role="img"
                  className="text-[#B26F0A]"
                >
                  <StarIcon className="size-3" />
                </span>
              </span>
              <span className="font-semibold text-[#B26F0A]">
                {globalRatingLabel} / 5
              </span>
            </div>
            <div className="flex items-center justify-between text-[#8C8387]">
              <span className="flex items-center gap-1 text-xs text-[#1C1819] dark:text-[#F5F1EE]">
                Ryhmät:
                <Logo
                  collapsed
                  strokeWidth={11}
                  className="size-3.5 shrink-0 text-[#B81F2F] dark:text-[#FF4D5E]"
                />
              </span>
              <span className="font-semibold text-[#B81F2F]">
                {friendsRating} / 5
              </span>
            </div>
          </div>

          {/* Striimauspalveluiden logot (aina yksi rivi tasaisen korkeuden vuoksi) */}
          <div
            className="mt-3 h-6 flex items-center gap-1.5 flex-nowrap overflow-hidden"
            aria-label="Saatavilla palveluissa"
          >
            {uniqueProviders.map((provider) =>
              provider.logo_url ? (
                <img
                  key={provider.provider_id}
                  src={provider.logo_url}
                  alt={provider.provider_name}
                  title={provider.provider_name}
                  className="w-6 h-6 rounded-md object-cover border border-[#E3DAD6] dark:border-[#322C30] shrink-0"
                  loading="lazy"
                />
              ) : null,
            )}
          </div>
        </div>

        {/* katso tiedot */}
        <div className="mt-4 w-full py-2 bg-[#FFFDFB] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30]/50 group-hover:bg-[#D62839] group-hover:border-[#D62839] text-[#4A4447] dark:text-[#A89FA3] group-hover:text-[#F5F1EE] text-xs font-medium rounded-lg transition text-center">
          Katso tiedot
        </div>
      </div>
    </Link>
  )
}