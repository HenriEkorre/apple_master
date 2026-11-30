import { beforeEach, describe, expect, it, vi } from 'vitest'

const { queryMock, axiosGetMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  axiosGetMock: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    get: axiosGetMock,
  },
}))

vi.mock('../../api/models/db.js', () => ({
  pool: {
    query: queryMock,
  },
}))

const {
  addSuggestionInterest,
  createSuggestion,
  getGroupSuggestions,
  getSuggestion,
  deleteSuggestion,
  updateSuggestion,
} = await import('../../api/controllers/suggestionController.js')

describe('group suggestions API', () => {
  let req
  let res
  let next

  beforeEach(() => {
    queryMock.mockReset()
    axiosGetMock.mockReset()
    req = {
      user: null,
      params: {},
      query: {},
      body: {},
    }
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
      end: vi.fn().mockReturnThis(),
    }
    next = vi.fn()
  })

  it('lets non-members read suggestions in a public group', async () => {
    req.params.groupId = '9'
    queryMock
      .mockResolvedValueOnce({
        rows: [{ id: 9, group_type: 'public', membership_status: null }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          tmdb_movie_id: 123,
          created_at: new Date('2026-11-30T12:00:00.000Z'),
          interest_count: 2,
          interested_by_me: false,
        }],
      })
    axiosGetMock.mockResolvedValue({
      data: { id: 123, title: 'Arrival' },
    })

    await getGroupSuggestions(req, res, next)

    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({
        tmdb_movie_id: 123,
        movie: { id: 123, title: 'Arrival' },
      }),
    ])
    expect(queryMock.mock.calls[1][0]).toContain(
      'ORDER BY s.created_at DESC, s.id DESC',
    )
    expect(queryMock.mock.calls[1][0]).not.toContain('LIMIT')
    expect(axiosGetMock).toHaveBeenCalledWith(
      'https://api.themoviedb.org/3/movie/123',
      expect.objectContaining({
        params: {
          api_key: process.env.TMDB_API_KEY,
          language: 'fi-FI',
        },
      }),
    )
    expect(next).not.toHaveBeenCalled()
  })

  it('does not disclose suggestions from a closed group to non-members', async () => {
    req.params.groupId = '9'
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 9, group_type: 'closed', membership_status: null }],
    })

    await getGroupSuggestions(req, res, next)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(queryMock).toHaveBeenCalledOnce()
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects suggestion creation by a non-member of a public group', async () => {
    req.params.groupId = '9'
    req.body = {
      tmdb_movie_id: 123,
      description_md: 'A thoughtful science-fiction film.',
    }
    req.user = { id: 3 }
    queryMock.mockResolvedValueOnce({
      rows: [{ id: 9, group_type: 'public', membership_status: null }],
    })

    await createSuggestion(req, res, next)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(queryMock).toHaveBeenCalledOnce()
    expect(next).not.toHaveBeenCalled()
  })

  it('stores a TMDB movie id and raw Markdown for an active group member', async () => {
    req.params.groupId = '9'
    req.user = { id: 3 }
    req.body = {
      tmdb_movie_id: 123,
      description_md: '**Great** film.',
    }
    queryMock
      .mockResolvedValueOnce({
        rows: [{
          id: 9,
          group_type: 'public',
          membership_status: 'active',
        }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          group_id: 9,
          author_id: 3,
          tmdb_movie_id: 123,
          description_md: '**Great** film.',
        }],
      })

    await createSuggestion(req, res, next)

    expect(queryMock.mock.calls[1][0]).toContain('INSERT INTO suggestions')
    expect(queryMock.mock.calls[1][1]).toEqual([
      9,
      3,
      123,
      '**Great** film.',
    ])
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        description_md: '**Great** film.',
        interest_count: 0,
        interested_by_me: false,
      }),
    )
    expect(next).not.toHaveBeenCalled()
  })

  it('lets the suggestion author update the TMDB movie id', async () => {
    req.params.suggestionId = '4'
    req.user = { id: 3 }
    req.body = { tmdb_movie_id: 456 }
    queryMock
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          group_id: 9,
          author_id: 3,
          group_type: 'public',
          membership_status: 'active',
        }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 4, tmdb_movie_id: 456 }],
      })

    await updateSuggestion(req, res, next)

    expect(queryMock.mock.calls[1][0]).toContain('tmdb_movie_id = $1')
    expect(queryMock.mock.calls[1][1]).toEqual([456, 4])
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      id: 4,
      tmdb_movie_id: 456,
    })
    expect(next).not.toHaveBeenCalled()
  })

  it('uses the database unique key to make interest requests idempotent', async () => {
    req.params.suggestionId = '4'
    req.user = { id: 3 }
    queryMock
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          group_id: 9,
          author_id: 2,
          group_type: 'public',
          membership_status: 'active',
          deleted_at: null,
        }],
      })
      .mockResolvedValueOnce({ rows: [] })

    await addSuggestionInterest(req, res, next)

    expect(queryMock.mock.calls[1][0]).toContain(
      'ON CONFLICT (suggestion_id, user_id) DO NOTHING',
    )
    expect(queryMock.mock.calls[1][1]).toEqual([4, 3])
    expect(res.status).toHaveBeenCalledWith(204)
    expect(next).not.toHaveBeenCalled()
  })

  it('returns all replies in chronological order', async () => {
    req.params.suggestionId = '4'
    queryMock
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          group_id: 9,
          author_id: 2,
          group_type: 'public',
          membership_status: null,
          deleted_at: null,
        }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 4, tmdb_movie_id: 123, interest_count: 0 }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            created_at: new Date('2026-11-30T12:00:00.000Z'),
            body_md: 'First',
          },
          {
            id: 11,
            created_at: new Date('2026-11-30T12:01:00.000Z'),
            body_md: 'Second',
          },
        ],
      })
    axiosGetMock.mockResolvedValue({
      data: { id: 123, title: 'Arrival' },
    })

    await getSuggestion(req, res, next)

    expect(queryMock.mock.calls[2][0]).toContain('ORDER BY created_at ASC, id ASC')
    expect(queryMock.mock.calls[2][0]).not.toContain('LIMIT')
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      suggestion: expect.objectContaining({
        tmdb_movie_id: 123,
        movie: { id: 123, title: 'Arrival' },
      }),
      replies: [
        expect.objectContaining({ body_md: 'First' }),
        expect.objectContaining({ body_md: 'Second' }),
      ],
    })
    expect(next).not.toHaveBeenCalled()
  })

  it('allows an active admin to soft-delete a suggestion they did not author', async () => {
    req.params.suggestionId = '4'
    req.user = { id: 3 }
    queryMock
      .mockResolvedValueOnce({
        rows: [{
          id: 4,
          group_id: 9,
          author_id: 2,
          group_type: 'public',
          membership_status: 'active',
          membership_role: 'admin',
          deleted_at: null,
        }],
      })
      .mockResolvedValueOnce({ rows: [] })

    await deleteSuggestion(req, res, next)

    expect(queryMock.mock.calls[1][0]).toContain('deleted_at = CURRENT_TIMESTAMP')
    expect(queryMock.mock.calls[1][1]).toEqual([4, 3])
    expect(res.status).toHaveBeenCalledWith(204)
    expect(next).not.toHaveBeenCalled()
  })

  it('does not let another regular member delete a suggestion', async () => {
    req.params.suggestionId = '4'
    req.user = { id: 3 }
    queryMock.mockResolvedValueOnce({
      rows: [{
        id: 4,
        group_id: 9,
        author_id: 2,
        group_type: 'public',
        membership_status: 'active',
        membership_role: 'member',
        deleted_at: null,
      }],
    })

    await deleteSuggestion(req, res, next)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(queryMock).toHaveBeenCalledOnce()
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects an invalid TMDB movie id', async () => {
    req.params.groupId = '9'
    req.user = { id: 3 }
    req.body = {
      tmdb_movie_id: -1,
      description_md: '',
    }

    await createSuggestion(req, res, next)

    expect(res.status).toHaveBeenCalledWith(400)
    expect(queryMock).not.toHaveBeenCalled()
    expect(next).not.toHaveBeenCalled()
  })
})
