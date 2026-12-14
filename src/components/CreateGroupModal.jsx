import { useState } from 'react'
import axios from 'axios'
import { CloseIcon } from './Icons'

export default function CreateGroupModal({ isOpen, onClose, onGroupCreated }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState('public') // 'public' tai 'closed'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    setError(null)

    try {
      // Lähetetään tiedot suoraan backendin endpointille
      const response = await axios.post(
        '/api/groups',
        { 
          name: name.trim(), 
          description: description.trim(), 
          type 
        },
        { withCredentials: true } // Varmistaa, että evästekirjautuminen välittyy mukaan
      )

      // Jos ylätason komponentti antoi funktion, kerrotaan sille luodusta ryhmästä
      if (onGroupCreated) {
        onGroupCreated(response.data)
      }

      // Kerrotaan sivupalkille, että ryhmälista on muuttunut
      window.dispatchEvent(new Event('groups-changed'))

      // Tyhjennetään kentät ja suljetaan modaali
      setName('')
      setDescription('')
      setType('public')
      onClose()
    } catch (err) {
      console.error('Virhe ryhmän luonnissa:', err)
      setError(err.response?.data?.message || 'Ryhmän luonti epäonnistui')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-[#FFFDFB] dark:bg-[#181517] border border-[#E3DAD6] dark:border-[#322C30] rounded-2xl p-6 w-full max-w-md text-[#1C1819] dark:text-[#F5F1EE] shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Luo uusi ryhmä</h2>
          <button 
            onClick={onClose}
            type="button"
            className="text-[#5F565A] dark:text-[#A89FA3] hover:text-[#1C1819] dark:hover:text-[#F5F1EE] text-lg font-bold px-2 cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#C2410C]/20 border border-[#C2410C]/50 text-[#C2410C] dark:text-[#FF7A45] text-xs rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1">
              Ryhmän nimi
            </label>
            <input 
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Esim. Sunnuntain scifi-illat"
              required
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1">
              Kuvaus
            </label>
            <textarea 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kerro lyhyesti mitä ryhmässä tehdään..."
              rows="3"
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F565A] dark:text-[#A89FA3] mb-1">
              Ryhmän tyyppi
            </label>
            <select 
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#0F0D0E] border border-[#E3DAD6] dark:border-[#322C30] rounded-xl text-[#1C1819] dark:text-[#F5F1EE] text-sm focus:outline-none focus:border-[#B81F2F] cursor-pointer"
            >
              <option value="public">Julkinen (kaikki voivat liittyä suoraan)</option>
              <option value="closed">Suljettu (liittyminen vain kutsulla)</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button 
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#F3EEEB] dark:bg-[#231F22] hover:bg-[#E3DAD6] dark:hover:bg-[#322C30] transition cursor-pointer"
            >
              Peruuta
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D62839] hover:bg-[#C41F31] transition shadow cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Luodaan...' : 'Luo ryhmä'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}