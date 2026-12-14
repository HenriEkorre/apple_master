import { Link, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import axios from 'axios'
import ProfileEntry from './ProfileEntry'
import { useAuth } from '../AuthProvider'
import Logo from './Logo'

export default function Sidebar({ onOpenAuth }) {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const { user } = useAuth()

  // Apufunktio tarkistamaan mikä sivu on aktiivinen
  const isActive = (path) => location.pathname === path

  // Haetaan omat ryhmät tietokannasta
  const [myGroups, setMyGroups] = useState([])

  useEffect(() => {
    // Ei kirjautunutta käyttäjää: tyhjennetään lista äläkä hae mitään
    if (!user) {
      setMyGroups([])
      return
    }

    const fetchMyGroups = async () => {
      try {
        const response = await axios.get('/api/groups/my', {
          withCredentials: true,
        })
        setMyGroups(response.data)
      } catch (error) {
        console.error('Virhe omien ryhmien haussa sivupalkissa:', error)
        setMyGroups([])
      }
    }

    fetchMyGroups()

    // Päivitetään lista aina kun ryhmät muuttuvat (liittyminen, poistuminen, luonti)
    window.addEventListener('groups-changed', fetchMyGroups)
    return () => window.removeEventListener('groups-changed', fetchMyGroups)
  }, [user?.id])

  return (
    /* hidden md:flex: piilossa mobiilissa, näkyy md-koosta ylöspäin */
    <aside
      className={`hidden md:flex flex-col ${collapsed ? 'w-20' : 'w-64'} bg-[#FFFDFB] text-[#5F565A] dark:bg-[#0F0D0E] dark:text-[#A89FA3] border-r border-[#E3DAD6] dark:border-[#322C30] h-screen shrink-0 transition-[width] duration-200`}
    >
      {/* 1. Logo vie etusivulle */}
      <Link
        to="/"
        aria-label="apple_master – etusivu"
        title="Etusivu"
        className={`h-[69px] ${collapsed ? 'justify-center px-2' : 'px-5'} border-b border-[#E3DAD6] dark:border-[#322C30] flex items-center hover:bg-[#FAF7F5] dark:hover:bg-[#181517]/50 transition group cursor-pointer`}
      >
        <Logo
          collapsed={collapsed}
          className={`h-12 w-auto text-[#1C1819] dark:text-[#F5F1EE] group-hover:text-[#B81F2F] dark:group-hover:text-[#FF4D5E] transition`}
        />
      </Link>

      {/* Rullattava pääsisältö */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Käyttäjäprofiili */}
        <div>
          <ProfileEntry collapsed={collapsed} onOpenAuth={onOpenAuth} />
        </div>

        {/* Ryhmät */}
        <div>
          {!collapsed && (
            <h3 className="text-xs uppercase tracking-wider text-[#5F565A] font-semibold mb-3 px-3">
              Ryhmät
            </h3>
          )}

          {/* Omat ryhmät ja niiden lista: vain kirjautuneelle */}
          {user && (
            <>
              <ul className="space-y-1">
                {/* Omat ryhmät -pääpainike */}
                <li>
                  <Link
                    to="/groups"
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition ${
                      isActive('/groups')
                        ? 'bg-[#D62839] text-[#F5F1EE] font-semibold'
                        : 'hover:bg-[#FAF7F5] dark:hover:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3]'
                    }`}
                    title="Omat ryhmät"
                  >
                    <svg
                      className="size-5 shrink-0 fill-current"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M16 11a4 4 0 1 0-3.99-4A4 4 0 0 0 16 11Zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm8 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4ZM8 13c-2.33 0-7 1.17-7 3.5V19h5v-2c0-1.11.59-2.08 1.51-2.72A7.6 7.6 0 0 1 12 13.18 11.6 11.6 0 0 0 8 13Z" />
                    </svg>
                    {!collapsed && <span>Omat ryhmät</span>}
                  </Link>
                </li>
              </ul>

              {/* Omat ryhmät -lista suoraan pääpainikkeen alla (näytetään vain jos sivupalkki ei ole piilotettu) */}
              {!collapsed && (
                <div className="pl-2 space-y-1 border-l border-[#E3DAD6] dark:border-[#322C30] ml-3 my-2">
                  {myGroups.length > 0 ? (
                    myGroups.map((group) => {
                      const isGroupActive = location.pathname === `/groups/${group.id}`

                      return (
                        <Link
                          key={group.id}
                          to={`/groups/${group.id}`}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs md:text-sm transition group ${
                            isGroupActive
                              ? 'bg-[#D62839]/20 text-[#B81F2F] dark:text-[#FF4D5E] font-semibold border border-[#B81F2F]/30'
                              : 'text-[#5F565A] dark:text-[#A89FA3] hover:bg-[#FAF7F5] dark:hover:bg-[#181517] hover:text-[#1C1819] dark:hover:text-[#A89FA3]'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold shrink-0 transition ${
                            isGroupActive ? 'bg-[#D62839] text-[#F5F1EE]' : 'bg-[#F3EEEB] dark:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3] group-hover:bg-[#E3DAD6] dark:group-hover:bg-[#231F22]'
                          }`}>
                            {group.name ? group.name.charAt(0).toUpperCase() : '?'}
                          </div>
                          <span className="truncate">{group.name}</span>
                        </Link>
                      )
                    })
                  ) : (
                    <p className="px-3 py-1.5 text-xs text-[#5F565A] italic">
                      Ei ryhmäjäsenyyksiä.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {/* Selaa ryhmiä -painike: kaikille */}
          <ul className="space-y-1 mt-1">
            <li>
              <Link
                to="/groups/browse"
                className={`flex items-center gap-3 px-3 py-2 rounded-lg transition ${
                  isActive('/groups/browse')
                    ? 'bg-[#D62839] text-[#F5F1EE] font-semibold'
                    : 'hover:bg-[#FAF7F5] dark:hover:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3]'
                }`}
                title="Selaa ryhmiä"
              >
                <svg
                  className="size-5 shrink-0 fill-current"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M12 2a10 10 0 1 0 10 10A10.01 10.01 0 0 0 12 2Zm6.92 9h-3.03a15.7 15.7 0 0 0-1.17-5.13A8.03 8.03 0 0 1 18.92 11ZM12 4c.83 1.13 1.6 3.56 1.87 7h-3.74c.27-3.44 1.04-5.87 1.87-7ZM9.28 5.87A15.7 15.7 0 0 0 8.11 11H5.08a8.03 8.03 0 0 1 4.2-5.13ZM5.08 13h3.03c.16 1.91.57 3.72 1.17 5.13A8.03 8.03 0 0 1 5.08 13Zm6.92 7c-.83-1.13-1.6-3.56-1.87-7h3.74c-.27 3.44-1.04 5.87-1.87 7Zm2.72-1.87A15.7 15.7 0 0 0 15.89 13h3.03a8.03 8.03 0 0 1-4.2 5.13Z" />
                </svg>
                {!collapsed && <span>Selaa ryhmiä</span>}
              </Link>
            </li>
          </ul>
        </div>

        {/* Vain kirjautuneelle: elokuvalistat ja arvostelut */}
        {user && (
          <>
            {/* Elokuvalistat */}
            <div>
              {!collapsed && (
                <h3 className="text-xs uppercase tracking-wider text-[#5F565A] font-semibold mb-3 px-3">
                  Elokuvalistat
                </h3>
              )}
              <ul className="space-y-1">
                <li>
                  <Link
                    to="/lists"
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition ${
                      isActive('/lists') ? 'bg-[#D62839] text-[#F5F1EE] font-semibold' : 'hover:bg-[#FAF7F5] dark:hover:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3]'
                    }`}
                    title="Omat listat"
                  >
                    <svg
                      className="size-5 shrink-0 fill-current"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 4v2h10V7H7Zm0 4v2h10v-2H7Zm0 4v2h6v-2H7Z" />
                    </svg>
                    {!collapsed && <span>Omat listat</span>}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Arvostelut */}
            <div>
              {!collapsed && (
                <h3 className="text-xs uppercase tracking-wider text-[#5F565A] font-semibold mb-3 px-3">
                  Arvostelut
                </h3>
              )}
              <ul className="space-y-1">
                <li>
                  <Link
                    to="/reviews"
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition ${
                      isActive('/reviews')
                        ? 'bg-[#D62839] text-[#F5F1EE] font-semibold'
                        : 'hover:bg-[#FAF7F5] dark:hover:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3]'
                    }`}
                    title="Arvostelusi"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="75 30 236 230"
                      fill="none"
                      aria-hidden="true"
                      className="size-5 shrink-0"
                    >
                      <g
                        transform="translate(48 16) scale(1.22)"
                        fill="currentColor"
                        stroke="currentColor"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M118 70C108 56 86 50 68 62C42 80 32 108 36 136C42 168 74 192 118 194C162 192 196 168 202 136C206 108 196 80 170 62C152 50 128 56 118 70Z" />
                        <path d="M118 66C122 50 132 40 142 34" />
                        <path d="M142 34C156 18 186 16 198 30C182 36 158 42 144 40Z" />
                      </g>
                    </svg>
                    {!collapsed && <span>Arvostelusi</span>}
                  </Link>
                </li>
              </ul>
            </div>
          </>
        )}
      </div>

      <div className="p-4 border-t border-[#E3DAD6] dark:border-[#322C30] space-y-2">
        <Link
          to="/settings"
          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition ${
            isActive('/settings') ? 'bg-[#D62839] text-[#F5F1EE] font-semibold' : 'hover:bg-[#FAF7F5] dark:hover:bg-[#181517] text-[#5F565A] dark:text-[#A89FA3]'
          }`}
          title="Asetukset"
        >
          <svg className="size-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m19.43 12.98 1.31 1.03-1.5 2.6-1.58-.64a7.1 7.1 0 0 1-1.3.75L16.12 18.4h-3l-.24-1.68a7.1 7.1 0 0 1-1.3-.75L10 16.61l-1.5-2.6 1.31-1.03a6.7 6.7 0 0 1 0-1.5L8.5 10.45 10 7.85l1.58.64c.4-.3.84-.55 1.3-.75L13.12 6h3l.24 1.68c.46.2.9.45 1.3.75l1.58-.64 1.5 2.6-1.31 1.03a6.7 6.7 0 0 1 0 1.56ZM14.62 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
          </svg>
          {!collapsed && <span className="text-sm font-medium">Asetukset</span>}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#5F565A] dark:text-[#A89FA3] hover:bg-[#FAF7F5] dark:hover:bg-[#181517] transition cursor-pointer"
          aria-label={collapsed ? 'Laajenna sivupalkki' : 'Pienennä sivupalkki'}
        >
          <svg
            aria-hidden="true"
            className={`mx-auto size-4 fill-current transition-transform ${collapsed ? 'rotate-270' : 'rotate-90'}`}
            viewBox="0 0 12 12"
          >
            <path d="M5.9 9.4.5 4l1.4-1.4 4 4 4-4L11.3 4z" />
          </svg>
        </button>
      </div>
    </aside>
  )
}