import { useState } from 'react'
import StarRating from './StarRating'

export const MAX_COMMENT_LENGTH = 280

//const RATING_LABELS = ['', 'Huono', 'Välttävä', 'Ihan ok', 'Hyvä', 'Erinomainen']

export default function ReviewForm({
  initialRating = 0,
  initialComment = '',
  initialVisibility = 'public',
  isEditing = false,
  saving = false,
  error = null,
  onSubmit,
  onCancel,
}) {
  const [rating, setRating] = useState(initialRating)
  const [comment, setComment] = useState(initialComment)
  const [visibility, setVisibility] = useState(initialVisibility)
  const [localError, setLocalError] = useState(null)

  const remaining = MAX_COMMENT_LENGTH - comment.length

  // Muokatessa tallennus on mahdollista vasta, kun jokin on muuttunut
  const unchanged =
    isEditing &&
    rating === initialRating &&
    comment.trim() === (initialComment || '').trim() &&
    visibility === initialVisibility

  const counterClass =
    remaining <= 0
      ? 'text-[#C2410C] dark:text-[#FF7A45] font-semibold'
      : remaining <= 20
        ? 'text-[#B26F0A] dark:text-[#F5B83D]'
        : 'text-[#5F565A] dark:text-[#A89FA3]'

  const handleSubmit = (e) => {
    e.preventDefault()

    // Tähtiarvio on pakollinen, kommentti valinnainen
    if (rating < 1) {
      setLocalError('Valitse ensin tähtimäärä (1–5)')
      return
    }

    setLocalError(null)
    onSubmit({ rating, comment: comment.trim(), visibility })
  }

  const shownError = localError || error

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {/* Tähdet ja valitun määrän teksti */}
      <div className="flex flex-wrap items-center gap-3">
        <StarRating
          value={rating}
          size="lg"
          disabled={saving}
          onChange={(n) => {
            setRating(n)
            if (localError) setLocalError(null)
          }}
        />
        <span className="text-sm font-semibold">
          {rating > 0 ? (
            <>
              {rating} / 5
              <span className="ml-2 font-normal text-[#5F565A] dark:text-[#A89FA3]">
                
              </span>
            </>
          ) : (
            <span className="font-normal text-[#5F565A] dark:text-[#A89FA3]">
              Valitse omenat
            </span>
          )}
        </span>
      </div>

      {/* Kommentti ja merkkilaskuri */}
      <div>
        <label htmlFor="review-comment" className="sr-only">
          Kommentti (valinnainen)
        </label>
        <textarea
          id="review-comment"
          value={comment}
          maxLength={MAX_COMMENT_LENGTH}
          rows={3}
          disabled={saving}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Kirjoita lyhyt kommentti (valinnainen)"
          className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F] resize-none disabled:opacity-60"
        />
        <p className={`mt-1 text-xs text-right ${counterClass}`}>
          Jäljellä {remaining} merkkiä
        </p>
      </div>

      {shownError && (
        <p className="text-xs text-[#C2410C] dark:text-[#FF7A45]">{shownError}</p>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Näkyvyys</legend>
        <div className="flex flex-wrap gap-2">
          <label className={`relative px-3 py-2 rounded-lg border text-sm cursor-pointer focus-within:ring-2 focus-within:ring-[#B81F2F] ${
            visibility === 'private'
              ? 'border-[#B81F2F] bg-[#D628391A] dark:bg-[#B81F2F]/30 text-[#B81F2F] dark:text-[#FF4D5E]'
              : 'border-[#E3DAD6] dark:border-[#322C30]'
          }`}>
            <input
              type="radio"
              name="review-visibility"
              value="private"
              checked={visibility === 'private'}
              onChange={() => setVisibility('private')}
              disabled={saving}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            Vain ryhmille
          </label>
          <label className={`relative px-3 py-2 rounded-lg border text-sm cursor-pointer focus-within:ring-2 focus-within:ring-[#B81F2F] ${
            visibility === 'public'
              ? 'border-[#B81F2F] bg-[#D628391A] dark:bg-[#B81F2F]/30 text-[#B81F2F] dark:text-[#FF4D5E]'
              : 'border-[#E3DAD6] dark:border-[#322C30]'
          }`}>
            <input
              type="radio"
              name="review-visibility"
              value="public"
              checked={visibility === 'public'}
              onChange={() => setVisibility('public')}
              disabled={saving}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            Julkinen
          </label>
        </div>
      </fieldset>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving || unchanged}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving
            ? 'Tallennetaan...'
            : isEditing
              ? 'Tallenna muutokset'
              : 'Julkaise arvostelu'}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
          >
            Peruuta
          </button>
        )}
      </div>
    </form>
  )
}