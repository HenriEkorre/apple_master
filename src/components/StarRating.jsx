import { useRef, useState } from 'react'

const SIZE_CLASSES = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-8',
}

function ApplePath({ className = '', strokeWidth = 8, fill = 'none' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="75 30 236 230"
      aria-hidden="true"
      className={`size-full pointer-events-none ${className}`}
    >
      <g
        transform="translate(48 16) scale(1.22)"
        fill={fill}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M118 70C108 56 86 50 68 62C42 80 32 108 36 136C42 168 74 192 118 194C162 192 196 168 202 136C206 108 196 80 170 62C152 50 128 56 118 70Z" />
        <path d="M118 66C122 50 132 40 142 34" />
        <path d="M142 34C156 18 186 16 198 30C182 36 158 42 144 40Z" />
      </g>
    </svg>
  )
}

function Apple({ fillFraction = 0 }) {
  const clamped = Math.max(0, Math.min(1, Number(fillFraction) || 0))
  const isFull = clamped >= 1
  const isHalf = !isFull && clamped > 0

  return (
    <span className="relative block size-full">
      {/* Tyhjä omena-ääriviiva */}
      <ApplePath
        fill="none"
        strokeWidth={8}
        className="text-gray-400/75 dark:text-gray-600 transition-colors duration-150"
      />

      {/* Kokonaan täytetty omena */}
      {isFull && (
        <span className="absolute inset-0">
          <ApplePath
            fill="currentColor"
            strokeWidth={7}
            className="text-gray-900 dark:text-white transition-colors duration-150"
          />
        </span>
      )}

      {/* Puoliksi täytetty omena (vasen 50% leikattu CSS:llä) */}
      {isHalf && (
        <span
          className="absolute inset-y-0 left-0 w-1/2 overflow-hidden"
          aria-hidden="true"
        >
          <span className="block h-full w-[200%] max-w-none">
            <ApplePath
              fill="currentColor"
              strokeWidth={7}
              className="text-gray-900 dark:text-white transition-colors duration-150"
            />
          </span>
        </span>
      )}
    </span>
  )
}

function getAppleFillFraction(rating, appleIndex) {
  const numeric = Number(rating) || 0
  const diff = numeric - (appleIndex - 1)
  if (diff >= 1) return 1
  if (diff >= 0.5) return 0.5
  return 0
}

export default function StarRating({ value = 0, onChange, size = 'md', disabled = false }) {
  const [preview, setPreview] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const containerRef = useRef(null)
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const numericValue = Number(value) || 0

  // Vain luku -tila
  if (typeof onChange !== 'function') {
    const snapped = Math.round(numericValue * 2) / 2
    return (
      <span
        role="img"
        aria-label={`${snapped} / 5 omenaa`}
        className="inline-flex gap-1"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={sizeClass}>
            <Apple fillFraction={getAppleFillFraction(snapped, n)} />
          </span>
        ))}
      </span>
    )
  }

  const calcRatingFromClientX = (clientX) => {
    const el = containerRef.current
    if (!el) return numericValue || 0.5

    const rect = el.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const rawSteps = Math.ceil(ratio * 10)
    return Math.max(0.5, Math.min(5, rawSteps / 2))
  }

  const handlePointerDown = (e) => {
    if (disabled) return
    if (e.pointerType === 'mouse' && e.button !== 0) return

    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)

    const next = calcRatingFromClientX(e.clientX)
    setPreview(next)
    onChange(next)
  }

  const handlePointerMove = (e) => {
    if (disabled) return

    if (isDragging) {
      const next = calcRatingFromClientX(e.clientX)
      setPreview(next)
      if (next !== numericValue) onChange(next)
    } else if (e.pointerType === 'mouse') {
      setPreview(calcRatingFromClientX(e.clientX))
    }
  }

  const handlePointerUp = (e) => {
    if (!isDragging) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    setIsDragging(false)
    if (e.pointerType !== 'mouse') {
      setPreview(0)
    }
  }

  const handlePointerLeave = (e) => {
    if (!isDragging && e.pointerType === 'mouse') {
      setPreview(0)
    }
  }

  const handleKeyDown = (e) => {
    if (disabled) return

    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(numericValue === 0 ? 0.5 : Math.min(5, numericValue + 0.5))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(numericValue <= 0.5 ? 0.5 : Math.max(0.5, numericValue - 0.5))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onChange(0.5)
    } else if (e.key === 'End') {
      e.preventDefault()
      onChange(5)
    }
  }

  const shown = preview || numericValue
  const activeAppleIndex = Math.ceil(shown)

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Omenaarvio"
      aria-valuemin={0.5}
      aria-valuemax={5}
      aria-valuenow={numericValue || 0}
      aria-valuetext={numericValue ? `${numericValue} / 5 omenaa` : 'Ei arviota'}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onKeyDown={handleKeyDown}
      className={`inline-flex gap-2 py-1 touch-none select-none rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      }`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`${sizeClass} transition-transform ${
            !disabled && activeAppleIndex === n && (isDragging || preview > 0)
              ? 'scale-110'
              : ''
          }`}
        >
          <Apple fillFraction={getAppleFillFraction(shown, n)} />
        </span>
      ))}
    </div>
  )
}