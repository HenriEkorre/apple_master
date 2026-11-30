import { useEffect, useRef, useState } from 'react'
import axios from 'axios'

export default function SuggestionDetail({
  suggestionId,
  userId,
  canReply,
  onBack,
}) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyError, setReplyError] = useState(null)
  const repliesEndRef = useRef(null)

  useEffect(() => {
    let cancelled = false

    const fetchSuggestion = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await axios.get(`/api/suggestions/${suggestionId}`, {
          withCredentials: true,
        })
        if (!cancelled) setDetail(response.data)
      } catch (requestError) {
        console.error('Virhe ehdotuksen haussa:', requestError)
        if (!cancelled) {
          setDetail(null)
          setError(
            requestError.response?.status === 404
              ? 'Ehdotusta ei löytynyt.'
              : 'Ehdotuksen lataaminen epäonnistui.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchSuggestion()
    return () => {
      cancelled = true
    }
  }, [suggestionId])

  const replies = detail?.replies || []

  useEffect(() => {
    repliesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [replies.length])

  const handleSubmit = async (event) => {
    event.preventDefault()
    const bodyMd = reply.trim()
    if (!bodyMd || !canReply) return

    setSending(true)
    setReplyError(null)

    try {
      const response = await axios.post(
        `/api/suggestions/${suggestionId}/replies`,
        { body_md: bodyMd },
        { withCredentials: true },
      )
      setDetail((current) =>
        current
          ? { ...current, replies: [...current.replies, response.data] }
          : current,
      )
      setReply('')
    } catch (requestError) {
      console.error('Virhe vastauksen lähettämisessä:', requestError)
      setReplyError(
        requestError.response?.data?.message ||
          'Vastauksen lähettäminen epäonnistui.',
      )
    } finally {
      setSending(false)
    }
  }

  const suggestion = detail?.suggestion
  const movie = suggestion?.movie
  const posterUrl = movie?.poster_path
    ? `https://image.tmdb.org/t/p/w185${movie.poster_path}`
    : null

  return (
    <section className="flex h-[70vh] min-h-[32rem] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 lg:h-[calc(100vh-12rem)] lg:min-h-[36rem]">
      <div className="shrink-0 border-b border-gray-200 p-4 dark:border-gray-700">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 cursor-pointer text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          ← Takaisin ehdotuksiin
        </button>

        {loading ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Ladataan ehdotusta...
          </p>
        ) : error ? (
          <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
        ) : (
          <div className="flex gap-3">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt=""
                className="h-24 w-16 shrink-0 rounded object-cover"
              />
            ) : (
              <div className="h-24 w-16 shrink-0 rounded bg-gray-200 dark:bg-gray-700" />
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold">
                {movie?.title || 'Tuntematon elokuva'}
              </h2>
              {movie?.release_date && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {movie.release_date.slice(0, 4)}
                </p>
              )}
              {suggestion?.description_md && (
                <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
                  {suggestion.description_md}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto p-4"
        aria-label="Ehdotuksen vastaukset"
      >
        {loading ? (
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Ladataan vastauksia...
          </p>
        ) : error ? null : replies.length === 0 ? (
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Ei vielä vastauksia.
          </p>
        ) : (
          <ul className="space-y-3">
            {replies.map((item) => {
              const isCurrentUser = Number(item.author_id) === Number(userId)

              return (
                <li
                  key={item.id}
                  className={`flex ${isCurrentUser ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${
                      isCurrentUser
                        ? 'rounded-bl-sm bg-indigo-100 text-gray-900 dark:bg-indigo-950 dark:text-gray-100'
                        : 'rounded-br-sm bg-gray-100 text-gray-900 dark:bg-gray-700 dark:text-gray-100'
                    }`}
                  >
                    <p className="mb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                      {isCurrentUser ? 'Sinä' : 'Ryhmän jäsen'}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {item.body_md}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div ref={repliesEndRef} />
      </div>

      <div className="shrink-0 border-t border-gray-200 p-3 dark:border-gray-700">
        {canReply ? (
          <form onSubmit={handleSubmit}>
            <label htmlFor="suggestion-reply" className="sr-only">
              Kirjoita vastaus
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id="suggestion-reply"
                value={reply}
                onChange={(event) => {
                  setReply(event.target.value)
                  setReplyError(null)
                }}
                maxLength={5000}
                rows={2}
                placeholder="Kirjoita vastaus..."
                disabled={sending || loading || Boolean(error)}
                className="min-w-0 flex-1 resize-none rounded-xl border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim() || loading || Boolean(error)}
                className="shrink-0 cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {sending ? 'Lähetetään...' : 'Lähetä'}
              </button>
            </div>
            {replyError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-300">
                {replyError}
              </p>
            )}
          </form>
        ) : (
          <p className="text-center text-xs text-gray-500 dark:text-gray-400">
            Liity ryhmään osallistuaksesi keskusteluun.
          </p>
        )}
      </div>
    </section>
  )
}
