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
      <div className="w-full max-w-md rounded-xl bg-[#FFFDFB] p-6 text-black shadow-2xl dark:bg-[#181517] dark:text-[#F5F1EE]">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{headingText}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-2xl text-[#8C8387] hover:text-[#5F565A] dark:hover:text-[#F5F1EE]"
            aria-label="Sulje"
          >
            &times;
          </button>
        </div>

        {mode === 'forgot' && (
          <p className="mb-4 text-sm text-[#5F565A] dark:text-[#A89FA3]">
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
              className="w-full rounded-lg bg-[#F3EEEB] px-3 py-2 outline-none focus:ring-2 focus:ring-[#B81F2F] dark:bg-[#231F22]"
            />
          )}

          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Sähköposti"
            className="w-full rounded-lg bg-[#F3EEEB] px-3 py-2 outline-none focus:ring-2 focus:ring-[#B81F2F] dark:bg-[#231F22]"
          />

          {mode !== 'forgot' && (
            <input
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Salasana"
              className="w-full rounded-lg bg-[#F3EEEB] px-3 py-2 outline-none focus:ring-2 focus:ring-[#B81F2F] dark:bg-[#231F22]"
            />
          )}

          {infoMessage && (
            <p className="rounded-lg bg-[#2E7D4A]/15 p-3 text-sm text-[#2E7D4A] dark:text-[#4CAF6A]">
              {infoMessage}
            </p>
          )}

          {error && <p className="text-sm text-[#C2410C] dark:text-[#FF7A45]">{error}</p>}

          <div className="space-y-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#D62839] px-4 py-2 font-semibold text-[#F5F1EE] hover:bg-[#C41F31] disabled:opacity-50"
            >
              {submitLabel}
            </button>

            {mode === 'login' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs text-[#B81F2F] hover:underline dark:text-[#FF4D5E]"
                >
                  Unohtuiko salasana?
                </button>
              </div>
            )}
          </div>
        </form>

        <div className="mt-5 border-t border-[#E3DAD6] pt-4 text-sm dark:border-[#322C30]">
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-[#B81F2F] hover:text-[#B81F2F] hover:underline dark:text-[#FF4D5E] dark:hover:text-[#FF4D5E]"
            >
              Takaisin kirjautumiseen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="text-[#B81F2F] hover:text-[#B81F2F] hover:underline dark:text-[#FF4D5E] dark:hover:text-[#FF4D5E]"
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