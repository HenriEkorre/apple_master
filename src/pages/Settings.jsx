import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../AuthProvider'

// Palvelinreitit (muuta tarvittaessa)
// Salasanan vaihto lähetetään PATCH-pyyntönä. Jos backend käyttää PUT-metodia, vaihda axios.patch -> axios.put.
const CHANGE_PASSWORD_URL = '/api/auth/password'
const DELETE_ACCOUNT_URL = '/api/auth/account'

const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128

// Backend palauttaa virheen joko muodossa { message } tai { error } / { error: { message } }
const getErrorMessage = (err, fallback) => {
  const data = err.response?.data
  return (
    data?.message ||
    (typeof data?.error === 'string' ? data.error : data?.error?.message) ||
    fallback
  )
}

// Salasanakenttä labelin ja vihjetekstin kanssa
function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
  hint,
  invalid,
  autoFocus = false,
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1"
      >
        {label}
      </label>
      <input
        id={id}
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        disabled={disabled}
        maxLength={MAX_PASSWORD_LENGTH}
        aria-invalid={invalid ? 'true' : 'false'}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F] disabled:opacity-60 ${
          invalid ? 'border-[#C2410C]/70' : 'border-[#E3DAD6] dark:border-[#322C30]'
        }`}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-[#5F565A] dark:text-[#A89FA3]">
          {hint}
        </p>
      )}
    </div>
  )
}

export default function Settings() {
  const navigate = useNavigate()
  const { user, loading, logout } = useAuth()

  // Salasanan vaihto
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwError, setPwError] = useState(null)
  const [pwErrorField, setPwErrorField] = useState(null) // 'current' | 'new' | 'confirm' | null
  const [pwSuccess, setPwSuccess] = useState(null)

  // Tilin poisto
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const openDeleteModal = () => {
    setDeletePassword('')
    setDeleteError(null)
    setIsDeleteOpen(true)
  }

  const closeDeleteModal = () => {
    setIsDeleteOpen(false)
    setDeletePassword('')
    setDeleteError(null)
  }

  // Suljetaan poistovahvistus Escape-näppäimellä (ei kesken poiston)
  useEffect(() => {
    if (!isDeleteOpen) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) closeDeleteModal()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDeleteOpen, deleting])

  // Tyhjennetään salasanalomakkeen palaute, kun käyttäjä alkaa kirjoittaa uudelleen
  const clearPasswordFeedback = () => {
    setPwError(null)
    setPwErrorField(null)
    setPwSuccess(null)
  }

  // Palauttaa kentän muutoskäsittelijän, joka tyhjentää myös vanhan palautteen
  const fieldChange = (setter) => (value) => {
    setter(value)
    if (pwError || pwSuccess) clearPasswordFeedback()
  }

  // Frontend-validointi ennen lähetystä. Palauttaa ongelman tai null.
  const validatePasswordForm = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      return {
        field: !currentPassword ? 'current' : !newPassword ? 'new' : 'confirm',
        message: 'Täytä kaikki kentät',
      }
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return {
        field: 'new',
        message: `Uuden salasanan pitää olla vähintään ${MIN_PASSWORD_LENGTH} merkkiä pitkä`,
      }
    }
    if (newPassword !== confirmPassword) {
      return { field: 'confirm', message: 'Uusi salasana ja vahvistus eivät täsmää' }
    }
    if (newPassword === currentPassword) {
      return { field: 'new', message: 'Uusi salasana ei voi olla sama kuin nykyinen' }
    }
    return null
  }

  // Vaihda salasana
  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    clearPasswordFeedback()

    const problem = validatePasswordForm()
    if (problem) {
      setPwError(problem.message)
      setPwErrorField(problem.field)
      return
    }

    try {
      setPwSaving(true)
      await axios.patch(
        CHANGE_PASSWORD_URL,
        { currentPassword, newPassword },
        { withCredentials: true },
      )

      // Tyhjennetään kentät onnistuneen vaihdon jälkeen
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPwSuccess('Salasana vaihdettiin onnistuneesti')
    } catch (err) {
      console.error('Virhe salasanan vaihdossa:', err)
      setPwError(getErrorMessage(err, 'Salasanan vaihto epäonnistui'))
    } finally {
      setPwSaving(false)
    }
  }

  // Poista tili (vaatii nykyisen salasanan)
  const handleDeleteAccount = async (e) => {
    e.preventDefault()

    if (!deletePassword) {
      setDeleteError('Anna nykyinen salasanasi vahvistukseksi')
      return
    }

    try {
      setDeleting(true)
      setDeleteError(null)

      await axios.delete(DELETE_ACCOUNT_URL, {
        data: { password: deletePassword },
        withCredentials: true,
      })

      // Tili on poistettu: puhdistetaan kirjautumistila ja siirrytään etusivulle.
      // Jos uloskirjautuminen epäonnistuu, ladataan sivu kokonaan uudelleen,
      // jolloin sovellus huomaa, ettei käyttäjää enää ole.
      try {
        await logout()
      } catch {
        window.location.assign('/')
        return
      }
      navigate('/', { replace: true })
    } catch (err) {
      console.error('Virhe tilin poistossa:', err)
      setDeleteError(getErrorMessage(err, 'Tilin poisto epäonnistui'))
      setDeleting(false)
    }
  }

  // Kirjautumistilaa tarkistetaan vielä
  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE] text-center">
        <p className="text-sm text-[#5F565A] dark:text-[#A89FA3]">Ladataan...</p>
      </div>
    )
  }

  // Ei kirjautunutta käyttäjää
  if (!user) {
    return (
      <div className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]">
        <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-5">
          <h1 className="text-xl font-bold mb-2">Asetukset</h1>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mb-4">
            Kirjaudu sisään nähdäksesi ja muokataksesi tilisi asetuksia.
          </p>
          <Link
            to="/"
            className="text-sm font-semibold text-[#B81F2F] dark:text-[#FF4D5E] hover:underline"
          >
            ← Etusivulle
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 text-[#1C1819] dark:text-[#F5F1EE]">
      {/* Otsikko */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Asetukset</h1>
        <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mt-1">
          Hallitse tilisi tietoja ja tietoturvaa
        </p>
      </div>

      <div className="space-y-6">
        {/* Osio 1: Tilin tiedot */}
        <section
          aria-labelledby="account-info-heading"
          className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-5"
        >
          <h2 id="account-info-heading" className="font-bold text-lg mb-4">
            Tilin tiedot
          </h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1">
                Käyttäjänimi
              </dt>
              <dd className="text-sm font-medium break-words">{user.username || '–'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1">
                Sähköposti
              </dt>
              <dd className="text-sm font-medium break-words">{user.email || '–'}</dd>
            </div>
          </dl>

          <p className="mt-4 text-xs text-[#5F565A] dark:text-[#A89FA3]">
            Sähköpostiosoitettasi ei näytetä muille käyttäjille.
          </p>
        </section>

        {/* Osio 2: Salasanan vaihto */}
        <section
          aria-labelledby="password-heading"
          className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-5"
        >
          <h2 id="password-heading" className="font-bold text-lg mb-4">
            Salasanan vaihto
          </h2>

          <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4 max-w-md">
            <PasswordField
              id="current-password"
              label="Nykyinen salasana"
              value={currentPassword}
              onChange={fieldChange(setCurrentPassword)}
              autoComplete="current-password"
              disabled={pwSaving}
              invalid={pwErrorField === 'current'}
            />

            <PasswordField
              id="new-password"
              label="Uusi salasana"
              value={newPassword}
              onChange={fieldChange(setNewPassword)}
              autoComplete="new-password"
              disabled={pwSaving}
              hint={`Vähintään ${MIN_PASSWORD_LENGTH} merkkiä`}
              invalid={pwErrorField === 'new'}
            />

            <PasswordField
              id="confirm-password"
              label="Vahvista uusi salasana"
              value={confirmPassword}
              onChange={fieldChange(setConfirmPassword)}
              autoComplete="new-password"
              disabled={pwSaving}
              invalid={pwErrorField === 'confirm'}
            />

            {pwError && (
              <div
                role="alert"
                className="p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl"
              >
                {pwError}
              </div>
            )}

            {pwSuccess && (
              <div
                role="status"
                className="p-3 bg-[#2E7D4A]/20 border border-[#2E7D4A]/50 text-[#2E7D4A] dark:text-[#4CAF6A] text-xs rounded-xl"
              >
                {pwSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={pwSaving}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
            >
              {pwSaving ? 'Tallennetaan...' : 'Vaihda salasana'}
            </button>
          </form>
        </section>

        {/* Osio 3: TILIN POISTO */}
        <section
          aria-labelledby="danger-heading"
          className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl p-5"
        >
          <h2
            id="danger-heading"
            className="font-bold text-lg mb-2 text-[#C2410C] dark:text-[#FF7A45]"
          >
            Tilin poistaminen
          </h2>
          <p className="text-sm text-[#5F565A] dark:text-[#A89FA3] mb-4">
            Tilin poistaminen poistaa käyttäjätietosi pysyvästi. Toimintoa ei voi perua.
          </p>

          <button
            type="button"
            onClick={openDeleteModal}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#C2410C]/20 text-[#C2410C] dark:text-[#FF7A45] border border-[#C2410C]/30 hover:bg-[#C2410C]/30 transition cursor-pointer"
          >
            Poista tili
          </button>
        </section>
      </div>

      {/* Tilin poiston vahvistusmodaali */}
      {isDeleteOpen && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) closeDeleteModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            aria-describedby="delete-account-description"
            className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl p-6 w-full max-w-sm shadow-2xl text-[#1C1819] dark:text-[#F5F1EE]"
          >
            <h2 id="delete-account-title" className="text-lg font-bold mb-2">
              Poistetaanko tili?
            </h2>
            <p
              id="delete-account-description"
              className="text-sm text-[#5F565A] dark:text-[#A89FA3] mb-4"
            >
              Tilisi ja siihen liittyvät tiedot poistetaan pysyvästi. Vahvista
              poisto antamalla nykyinen salasanasi.
            </p>

            <form onSubmit={handleDeleteAccount} noValidate className="space-y-4">
              <PasswordField
                id="delete-password"
                label="Nykyinen salasana"
                value={deletePassword}
                onChange={(value) => {
                  setDeletePassword(value)
                  if (deleteError) setDeleteError(null)
                }}
                autoComplete="current-password"
                disabled={deleting}
                invalid={Boolean(deleteError)}
                autoFocus
              />

              {deleteError && (
                <div
                  role="alert"
                  className="p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl"
                >
                  {deleteError}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
                >
                  Peruuta
                </button>
                <button
                  type="submit"
                  disabled={deleting || !deletePassword}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#C2410C] hover:bg-[#C2410C] text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
                >
                  {deleting ? 'Poistetaan...' : 'Poista tili pysyvästi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}