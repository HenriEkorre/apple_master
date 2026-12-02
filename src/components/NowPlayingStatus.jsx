import { useEffect, useState } from 'react'
import axios from 'axios'

export default function NowPlayingStatus({ movieId }) {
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
      .get(`/api/movies/${movieId}/now-playing`, {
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
            'Teatteritietojen haku epäonnistui.',
          data: null,
        })
      })

    return () => controller.abort()
  }, [movieId])

  if (state.loading) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
        Tarkistetaan teatteriesityksiä...
      </p>
    )
  }

  if (state.error) {
    return (
      <p role="alert" className="text-sm text-red-500 mt-4">
        {state.error}
      </p>
    )
  }

  return (
    <div className="mt-4">
      {state.data?.in_theaters ? (
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-sm font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>Elokuvateattereissa nyt (Suomi)</span>
        </div>
      ) : (
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Ei tällä hetkellä elokuvateattereissa Suomessa.
        </p>
      )}
    </div>
  )
}