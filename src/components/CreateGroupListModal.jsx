import { useEffect, useState } from 'react'
import axios from 'axios'
import { CloseIcon } from './Icons'

export default function CreateGroupListModal({
  groupId,
  isOpen,
  onClose,
  onListCreated,
}) {
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Suljetaan Escape-näppäimellä (ei kesken tallennuksen)
  useEffect(() => {
    if (!isOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        setTitle('')
        setError(null)
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loading, onClose])

  if (!isOpen) return null

  const handleClose = () => {
    setTitle('')
    setError(null)
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    // Tyhjää nimeä ei hyväksytä (myöskään pelkkiä välilyöntejä)
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Listan nimi ei voi olla tyhjä')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await axios.post(
        `/api/lists/groups/${groupId}/lists`,
        { title: trimmedTitle },
        { withCredentials: true },
      )

      if (onListCreated) {
        onListCreated(response.data)
      }

      // Kerrotaan muille komponenteille, että listat ovat muuttuneet
      window.dispatchEvent(new Event('lists-changed'))
      handleClose()
    } catch (requestError) {
      console.error('Virhe ryhmälistan luonnissa:', requestError)
      setError(
        requestError.response?.data?.message ||
          'Ryhmälistan luonti epäonnistui',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) handleClose()
      }}
    >
      <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl p-6 w-full max-w-md text-[#1C1819] dark:text-[#F5F1EE] shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Luo ryhmälle lista</h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Sulje"
            className="text-[#5F565A] dark:text-[#A89FA3] hover:text-[#1C1819] dark:hover:text-[#F5F1EE] text-lg font-bold px-2 cursor-pointer disabled:opacity-50"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="group-list-title"
              className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1"
            >
              Listan nimi
            </label>
            <input
              id="group-list-title"
              type="text"
              autoFocus
              value={title}
              maxLength={255}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) setError(null)
              }}
              placeholder="Esim. Ryhmän katsottavat"
              aria-invalid={error ? 'true' : 'false'}
              className={`w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F] ${
                error
                  ? 'border-[#C2410C]/70'
                  : 'border-[#E3DAD6] dark:border-[#322C30]'
              }`}
            />
            {error && (
              <p className="mt-2 text-xs text-[#C2410C] dark:text-[#FF7A45]">
                {error}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] text-[#1C1819] dark:text-[#F5F1EE] transition cursor-pointer disabled:opacity-50"
            >
              Peruuta
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] text-[#F5F1EE] transition shadow cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Luodaan...' : 'Luo lista'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
