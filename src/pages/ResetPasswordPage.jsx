import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')
    setStatusMessage('')

    if (!token) {
      setErrorMessage('Palautuslinkin tunniste puuttuu.')
      return
    }

    if (password.length < 8) {
      setErrorMessage('Salasanan on oltava vähintään 8 merkkiä.')
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage('Salasanat eivät täsmää.')
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        setErrorMessage(data.error || 'Salasanan vaihtaminen epäonnistui.')
        return
      }

      setStatusMessage(data.message || 'Salasana vaihdettu onnistuneesti.')
      setPassword('')
      setConfirmPassword('')
    } catch {
      setErrorMessage('Yhteysvirhe palvelimeen.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-md mx-auto p-4 md:p-6 pb-20 md:pb-8 text-[#1C1819] dark:text-[#F5F1EE]">
      <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Aseta uusi salasana</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
            Syötä uusi salasana (vähintään 8 merkkiä) ja vahvista se.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#5F565A] dark:text-[#A89FA3] mb-1.5">
              Uusi salasana
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-[#E3DAD6] dark:border-[#322C30] bg-[#FFFDFB] dark:bg-[#0F0D0E] px-3.5 py-2 text-sm text-[#1C1819] dark:text-[#F5F1EE] focus:border-[#B81F2F] focus:outline-none transition"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#5F565A] dark:text-[#A89FA3] mb-1.5">
              Vahvista uusi salasana
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-[#E3DAD6] dark:border-[#322C30] bg-[#FFFDFB] dark:bg-[#0F0D0E] px-3.5 py-2 text-sm text-[#1C1819] dark:text-[#F5F1EE] focus:border-[#B81F2F] focus:outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] text-sm font-semibold px-4 py-2 rounded-lg transition shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Tallennetaan...' : 'Vaihda salasana'}
          </button>
        </form>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl"
          >
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="p-3 bg-[#2E7D4A]/20 border border-[#2E7D4A]/50 text-[#2E7D4A] dark:text-[#4CAF6A] text-sm rounded-xl space-y-2"
          >
            <p>{statusMessage}</p>
            <Link
              to="/login"
              className="inline-block text-sm bg-[#FFFDFB] dark:bg-[#181517] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22] border border-[#E3DAD6] dark:border-[#322C30] px-4 py-2 rounded-lg text-[#B81F2F] dark:text-[#FF4D5E] font-semibold transition"
            >
              Siirry kirjautumaan →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}