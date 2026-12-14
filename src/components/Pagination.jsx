// Palauttaa näytettävät sivunumerot: ensimmäinen, viimeinen ja nykyisen sivun ympäristö.
// Väleihin tulee "…" (merkkijono), esim. [1, '…', 4, 5, 6, '…', 20]
function getPageItems(page, totalPages) {
  const wanted = new Set([1, totalPages, page - 1, page, page + 1])
  const sorted = [...wanted]
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b)

  const items = []
  sorted.forEach((n, index) => {
    if (index > 0 && n - sorted[index - 1] > 1) items.push(`gap-${n}`)
    items.push(n)
  })
  return items
}

export default function Pagination({ page, totalPages, onPageChange, disabled = false }) {
  // Yksi sivu ei tarvitse sivutusta
  if (totalPages <= 1) return null

  const items = getPageItems(page, totalPages)

  const baseButton =
    'min-w-9 h-9 px-3 rounded-lg text-sm font-semibold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
  const idleButton =
    'bg-[#FFFDFB] dark:bg-[#181517] border-[#E3DAD6] dark:border-[#322C30] text-[#5F565A] dark:text-[#A89FA3] hover:bg-[#FAF7F5] dark:hover:bg-[#231F22]'
  const activeButton = 'bg-[#D62839] border-[#B81F2F] text-[#F5F1EE]'

  return (
    <nav
      aria-label="Sivutus"
      className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || page <= 1}
        className={`${baseButton} ${idleButton}`}
      >
        ← Edellinen
      </button>

      {/* Mobiili: pelkkä sivunumero */}
      <span className="sm:hidden px-2 text-sm text-[#5F565A] dark:text-[#A89FA3]">
        Sivu {page} / {totalPages}
      </span>

      {/* Isompi näyttö: sivunumerot */}
      <div className="hidden sm:flex items-center gap-1.5">
        {items.map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              disabled={disabled}
              aria-label={`Sivu ${item}`}
              aria-current={item === page ? 'page' : undefined}
              className={`${baseButton} ${item === page ? activeButton : idleButton}`}
            >
              {item}
            </button>
          ) : (
            <span
              key={item}
              aria-hidden="true"
              className="px-1 text-[#5F565A] dark:text-[#A89FA3]"
            >
              …
            </span>
          ),
        )}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || page >= totalPages}
        className={`${baseButton} ${idleButton}`}
      >
        Seuraava →
      </button>
    </nav>
  )
}