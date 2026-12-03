import { useState } from 'react'
import axios from 'axios'
import { useAuth } from '../AuthProvider'

function getErrorMessage(requestError) {
  if (!axios.isAxiosError(requestError)) {
    return 'Kirjautumisessa tai tilin luonnissa ilmeni ongelma. Yritä uudelleen.'
  }
  const data = requestError.response?.data
  const error = data?.error
  if (typeof error === 'string') return error
  if (error && typeof error.message === 'string') return error.message
  if (typeof data?.message === 'string') return data.message
  return 'Kirjautuminen epäonnistui. Tarkista käyttäjätunnus ja salasana ja yritä uudelleen.'
}

export default function AuthOverlay({ onClose }) {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'forgot'
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
    setInfoMessage('')
    if (nextMode !== 'login') {
      setPassword('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setInfoMessage('')
    setSubmitting(true)

    try {
      if (mode === 'login') {
        await login(email, password)
        window.dispatchEvent(new Event('auth-change'))
        onClose()
      } else if (mode === 'register') {
        await register(username, email, password)
        window.dispatchEvent(new Event('auth-change'))
        onClose()
      } else {
        await axios.post(
          '/api/auth/forgot-password',
          { email: email.trim() },
          { withCredentials: true }
        )
        setInfoMessage(
          'Jos sähköpostiosoite on rekisteröity, lähetimme ohjeet salasanan vaihtamiseen.'
        )
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const headingText =
    mode === 'login'
      ? 'Kirjaudu'
      : mode === 'register'
        ? 'Rekisteröidy'
        : 'Unohtuiko salasana?'

  const submitLabel = submitting
    ? 'Ladataan...'
    : mode === 'login'
      ? 'Kirjaudu'
      : mode === 'register'
        ? 'Rekisteröidy'
        : 'Lähetä vaihtolinkki'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 text-black shadow-2xl dark:bg-gray-800 dark:text-white">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{headingText}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-gray-600 dark:hover:text-white"
            aria-label="Sulje"
          >
            &times;
          </button>
        </div>

        {mode === 'forgot' && (
          <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
            Syötä tilisi sähköpostiosoite, niin lähetämme linkin uuden salasanan
            asettamista varten.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <input
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Käyttäjänimi"
              className="w-full rounded-lg bg-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700"
            />
          )}

          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Sähköposti"
            className="w-full rounded-lg bg-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700"
          />

          {mode !== 'forgot' && (
            <input
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Salasana"
              className="w-full rounded-lg bg-gray-200 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700"
            />
          )}

          {infoMessage && (
            <p className="rounded-lg bg-emerald-500/15 p-3 text-sm text-emerald-700 dark:text-emerald-300">
              {infoMessage}
            </p>
          )}

          {error && <p className="text-sm text-red-500 dark:text-red-400">{error}</p>}

          <div className="space-y-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitLabel}
            </button>

            {mode === 'login' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs text-indigo-600 hover:underline dark:text-indigo-300"
                >
                  Unohtuiko salasana?
                </button>
              </div>
            )}
          </div>
        </form>

        <div className="mt-5 border-t border-gray-200 pt-4 text-sm dark:border-gray-700">
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-indigo-600 hover:text-indigo-500 hover:underline dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              Takaisin kirjautumiseen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="text-indigo-600 hover:text-indigo-500 hover:underline dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              {mode === 'login'
                ? 'Eikö sinulla ole tiliä? Rekisteröidy'
                : 'Onko sinulla jo tili? Kirjaudu'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}