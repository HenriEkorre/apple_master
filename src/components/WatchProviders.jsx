import { useEffect, useState } from 'react'
import axios from 'axios'

function ProviderSection({ title, items }) {
  if (!items || items.length === 0) return null

  return (
    <div className="mb-4 last:mb-0">
      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
        {title}
      </h4>
      <ul className="flex flex-wrap gap-3">
        {items.map((provider) => (
          <li
            key={provider.provider_id}
            className="flex items-center gap-2.5 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2"
          >
            {provider.logo_url && (
              <img
                src={provider.logo_url}
                alt={provider.provider_name}
                width={32}
                height={32}
                loading="lazy"
                className="w-8 h-8 rounded-lg object-cover shrink-0"
              />
            )}
            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
              {provider.provider_name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function WatchProviders({ movieId }) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    data: null,
  })

  useEffect(() => {
    if (!movieId) return

    const controller = new AbortController()
    setState({ loading: true, error: null, data: null })

    axios
      .get(`/api/movies/${movieId}/watch-providers`, {
        signal: controller.signal,
      })
      .then((res) => {
        setState({ loading: false, error: null, data: res.data })
      })
      .catch((err) => {
        if (axios.isCancel(err) || err.name === 'CanceledError') return
        setState({
          loading: false,
          error:
            err.response?.data?.error ||
            err.response?.data?.message ||
            'Striimauspalveluiden haku epäonnistui.',
          data: null,
        })
      })

    return () => controller.abort()
  }, [movieId])

  return (
    <section
      aria-label="Striimauspalvelut"
      className="mt-8 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700"
    >
      <h2 className="text-xl font-bold mb-4">Striimauspalvelut</h2>

      {state.loading && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Haetaan striimauspalveluita...
        </p>
      )}

      {!state.loading && state.error && (
        <p role="alert" className="text-sm text-red-500">
          {state.error}
        </p>
      )}

      {!state.loading && !state.error && !state.data?.available && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Elokuva ei ole tällä hetkellä saatavilla Suomessa.
        </p>
      )}

      {!state.loading && !state.error && state.data?.available && (
        <div>
          <ProviderSection
            title="Tilauspalvelut"
            items={state.data.providers?.flatrate}
          />
          <ProviderSection
            title="Vuokraus"
            items={state.data.providers?.rent}
          />
          <ProviderSection
            title="Osto"
            items={state.data.providers?.buy}
          />
          {state.data.link && (
            <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
              Lähde:{' '}
              <a
                href={state.data.link}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-indigo-500"
              >
                TMDB Watch Providers
              </a>
            </p>
          )}
        </div>
      )}
    </section>
  )
}