import { Link } from 'react-router-dom'
import { useAuth } from '../AuthProvider'

function getInitial(user) {
  return (user?.username || user?.email || '?').trim().charAt(0).toUpperCase()
}

export default function ProfileEntry({ collapsed = false, onOpenAuth }) {
  const { user } = useAuth()

  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className={`flex w-full items-center ${collapsed ? 'justify-center' : ''} gap-3 rounded-xl border border-[#E3DAD6] bg-[#FAF7F5] p-2.5 text-left transition hover:bg-[#F3EEEB] dark:border-[#322C30]/50 dark:bg-[#181517]/60 dark:hover:bg-[#181517]`}
      >
        <div className="flex size-10 shrink-0 aspect-square items-center justify-center rounded-full bg-[#D62839] text-lg font-bold text-[#F5F1EE]">
          ?
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-[#1C1819] dark:text-[#F5F1EE]">
              Kirjaudu
            </h4>
            <p className="truncate text-xs text-[#5F565A] dark:text-[#A89FA3]">
              Avaa profiili
            </p>
          </div>
        )}
      </button>
    )
  }

  return (
    <Link
      to="/profile"
      className={`flex w-full items-center ${collapsed ? 'justify-center' : ''} gap-3 rounded-xl border border-[#E3DAD6] bg-[#FAF7F5] p-2.5 transition hover:bg-[#F3EEEB] dark:border-[#322C30]/50 dark:bg-[#181517]/60 dark:hover:bg-[#181517]`}
    >
      <div className="flex size-10 shrink-0 aspect-square items-center justify-center rounded-full bg-[#D62839] text-lg font-bold text-[#F5F1EE]">
        {getInitial(user)}
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-[#1C1819] dark:text-[#F5F1EE]">
            {user.username || user.email}
          </h4>
          <p className="truncate text-xs text-[#5F565A] dark:text-[#A89FA3]">
            Oma profiili
          </p>
        </div>
      )}
    </Link>
  )
}
