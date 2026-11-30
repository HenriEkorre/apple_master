import { pool } from '../models/db.js'

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 50
const MAX_MARKDOWN_LENGTH = 5000
const MAX_TITLE_LENGTH = 200

const parseId = (value) => {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

const parsePageSize = (value) => {
  if (value === undefined) return DEFAULT_PAGE_SIZE
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null

  const size = Number(value)
  if (!Number.isSafeInteger(size) || size < 1) return null
  return Math.min(size, MAX_PAGE_SIZE)
}

const decodeCursor = (value) => {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null

  try {
    const cursor = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    const timestamp = cursor?.createdAt
    const id = parseId(cursor?.id)

    if (
      typeof timestamp !== 'string' ||
      Number.isNaN(Date.parse(timestamp)) ||
      new Date(timestamp).toISOString() !== timestamp ||
      !id
    ) {
      return null
    }

    return { createdAt: timestamp, id }
  } catch {
    return null
  }
}

const encodeCursor = (row) =>
  Buffer.from(
    JSON.stringify({
      createdAt: new Date(row.created_at).toISOString(),
      id: row.id,
    }),
  ).toString('base64url')

const isRecord = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const normalizeMarkdown = (value, { allowEmpty = false } = {}) => {
  if (typeof value !== 'string') return null
  if ([...value].length > MAX_MARKDOWN_LENGTH) return null
  if (!allowEmpty && value.trim().length === 0) return null
  return value
}

const normalizeUrl = (value) => {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.length > 2048) return undefined

  const trimmedUrl = value.trim()
  if (!trimmedUrl) return null

  try {
    const parsedUrl = new URL(trimmedUrl)
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) return undefined
    return trimmedUrl
  } catch {
    return undefined
  }
}

const validateSuggestionFields = (body, { partial = false } = {}) => {
  if (!isRecord(body)) {
    return { error: 'Pyynnön sisältö ei kelpaa' }
  }

  const allowedFields = ['title', 'year', 'url', 'description_md']
  if (Object.keys(body).some((key) => !allowedFields.includes(key))) {
    return { error: 'Pyynnössä on tuntemattomia kenttiä' }
  }

  const values = {}

  if (!partial || Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return { error: 'Ehdotuksen nimi on pakollinen' }
    }
    values.title = body.title.trim()
    if ([...values.title].length > MAX_TITLE_LENGTH) {
      return { error: `Nimi voi olla enintään ${MAX_TITLE_LENGTH} merkkiä` }
    }
  }

  if (!partial || Object.hasOwn(body, 'year')) {
    if (body.year === undefined || body.year === null || body.year === '') {
      values.year = null
    } else {
      const currentYear = new Date().getFullYear()
      if (
        !Number.isInteger(body.year) ||
        body.year < 1888 ||
        body.year > currentYear + 5
      ) {
        return { error: `Julkaisuvuoden pitää olla välillä 1888–${currentYear + 5}` }
      }
      values.year = body.year
    }
  }

  if (!partial || Object.hasOwn(body, 'url')) {
    values.url = normalizeUrl(body.url)
    if (values.url === undefined) {
      return { error: 'Linkin pitää olla kelvollinen http- tai https-osoite' }
    }
  }

  if (!partial || Object.hasOwn(body, 'description_md')) {
    values.description_md = normalizeMarkdown(body.description_md, {
      allowEmpty: true,
    })
    if (values.description_md === null) {
      return { error: `Kuvaus voi olla enintään ${MAX_MARKDOWN_LENGTH} merkkiä` }
    }
  }

  if (partial && Object.keys(values).length === 0) {
    return { error: 'Anna vähintään yksi muokattava kenttä' }
  }

  return { values }
}

const getGroupContext = async (groupId, userId) => {
  const result = await pool.query(
    `SELECT g.id, g.type AS group_type,
       gm.status AS membership_status, gm.role AS membership_role
     FROM groups g
     LEFT JOIN group_members gm
       ON gm.group_id = g.id AND gm.user_id = $2
     WHERE g.id = $1`,
    [groupId, userId],
  )

  return result.rows[0] ?? null
}

const getSuggestionContext = async (suggestionId, userId) => {
  const result = await pool.query(
    `SELECT s.id, s.group_id, s.author_id, s.deleted_at,
       g.type AS group_type,
       gm.status AS membership_status, gm.role AS membership_role
     FROM suggestions s
     JOIN groups g ON g.id = s.group_id
     LEFT JOIN group_members gm
       ON gm.group_id = g.id AND gm.user_id = $2
     WHERE s.id = $1`,
    [suggestionId, userId],
  )

  return result.rows[0] ?? null
}

const canRead = (context) =>
  context.group_type === 'public' || context.membership_status === 'active'

const canWrite = (context) => context.membership_status === 'active'

const denyRead = (res, context) =>
  res.status(context.group_type === 'closed' ? 404 : 403).json({
    message:
      context.group_type === 'closed'
        ? 'Ehdotusta ei löytynyt'
        : 'Ryhmän jäsenyys vaaditaan',
  })

const denyWrite = (res, context) => {
  if (context.group_type === 'closed' && !canWrite(context)) {
    return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
  }

  return res.status(403).json({
    message: 'Vain ryhmän aktiiviset jäsenet voivat osallistua',
  })
}

const validateGroupId = (req, res) => {
  const groupId = parseId(req.params.groupId)
  if (!groupId) {
    res.status(400).json({ message: 'Virheellinen ryhmän tunnus' })
    return null
  }
  return groupId
}

const validateSuggestionId = (req, res) => {
  const suggestionId = parseId(req.params.suggestionId)
  if (!suggestionId) {
    res.status(400).json({ message: 'Virheellinen ehdotuksen tunnus' })
    return null
  }
  return suggestionId
}

const getPageOptions = (req, res, cursorName = 'cursor', sizeName = 'limit') => {
  const limit = parsePageSize(req.query[sizeName])
  const cursor = decodeCursor(req.query[cursorName])

  if (!limit || cursor === null) {
    res.status(400).json({ message: 'Virheellinen sivutusparametri' })
    return null
  }

  return { limit, cursor }
}

const getSuggestionSummaryQuery = `
  SELECT s.*,
    (SELECT COUNT(*)::int
     FROM suggestion_interests si
     WHERE si.suggestion_id = s.id) AS interest_count,
    EXISTS (
      SELECT 1
      FROM suggestion_interests si
      WHERE si.suggestion_id = s.id AND si.user_id = $2
    ) AS interested_by_me
  FROM suggestions s
`

export const getGroupSuggestions = async (req, res, next) => {
  try {
    const groupId = validateGroupId(req, res)
    if (!groupId) return

    const page = getPageOptions(req, res)
    if (!page) return

    const userId = req.user?.id ?? null
    const group = await getGroupContext(groupId, userId)
    if (!group) return res.status(404).json({ message: 'Ryhmää ei löytynyt' })
    if (!canRead(group)) return denyRead(res, group)

    const values = [groupId, userId, page.limit + 1]
    let cursorClause = ''
    if (page.cursor) {
      values.push(page.cursor.createdAt, page.cursor.id)
      cursorClause = 'AND (s.created_at, s.id) < ($4::timestamptz, $5::integer)'
    }

    const result = await pool.query(
      `${getSuggestionSummaryQuery}
       WHERE s.group_id = $1
         AND s.deleted_at IS NULL
         ${cursorClause}
       ORDER BY s.created_at DESC, s.id DESC
       LIMIT $3`,
      values,
    )

    const hasMore = result.rows.length > page.limit
    const items = result.rows.slice(0, page.limit)
    const nextCursor = hasMore ? encodeCursor(items[items.length - 1]) : null

    return res.status(200).json({ items, next_cursor: nextCursor })
  } catch (error) {
    return next(error)
  }
}

export const createSuggestion = async (req, res, next) => {
  try {
    const groupId = validateGroupId(req, res)
    if (!groupId) return

    const userId = parseId(req.user?.id)
    const { values, error } = validateSuggestionFields(req.body)
    if (error) return res.status(400).json({ message: error })

    const group = await getGroupContext(groupId, userId)
    if (!group) return res.status(404).json({ message: 'Ryhmää ei löytynyt' })
    if (!canWrite(group)) return denyWrite(res, group)

    const result = await pool.query(
      `INSERT INTO suggestions (
         group_id, author_id, title, year, url, description_md
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        groupId,
        userId,
        values.title,
        values.year,
        values.url,
        values.description_md,
      ],
    )

    return res.status(201).json({
      ...result.rows[0],
      interest_count: 0,
      interested_by_me: false,
    })
  } catch (error) {
    return next(error)
  }
}

export const getSuggestion = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const page = getPageOptions(req, res, 'reply_cursor', 'reply_limit')
    if (!page) return

    const userId = req.user?.id ?? null
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canRead(context)) return denyRead(res, context)

    const suggestionResult = await pool.query(
      `${getSuggestionSummaryQuery}
       WHERE s.id = $1 AND s.deleted_at IS NULL`,
      [suggestionId, userId],
    )
    const suggestion = suggestionResult.rows[0]
    if (!suggestion) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }

    const values = [suggestionId, page.limit + 1]
    let cursorClause = ''
    if (page.cursor) {
      values.push(page.cursor.createdAt, page.cursor.id)
      cursorClause =
        'AND (created_at, id) > ($3::timestamptz, $4::integer)'
    }

    const repliesResult = await pool.query(
      `SELECT id, suggestion_id, author_id, body_md, created_at, updated_at
       FROM suggestion_replies
       WHERE suggestion_id = $1
         AND deleted_at IS NULL
         ${cursorClause}
       ORDER BY created_at ASC, id ASC
       LIMIT $2`,
      values,
    )

    const hasMore = repliesResult.rows.length > page.limit
    const replies = repliesResult.rows.slice(0, page.limit)
    const nextReplyCursor = hasMore
      ? encodeCursor(replies[replies.length - 1])
      : null

    return res.status(200).json({
      suggestion,
      replies,
      next_reply_cursor: nextReplyCursor,
    })
  } catch (error) {
    return next(error)
  }
}

export const createReply = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const bodyMd = normalizeMarkdown(req.body?.body_md)
    if (bodyMd === null) {
      return res.status(400).json({
        message: `Vastauksen pitää sisältää tekstiä (enintään ${MAX_MARKDOWN_LENGTH} merkkiä)`,
      })
    }

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    const result = await pool.query(
      `INSERT INTO suggestion_replies (suggestion_id, author_id, body_md)
       VALUES ($1, $2, $3)
       RETURNING id, suggestion_id, author_id, body_md, created_at, updated_at`,
      [suggestionId, userId, bodyMd],
    )

    return res.status(201).json(result.rows[0])
  } catch (error) {
    return next(error)
  }
}

export const updateSuggestion = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const { values, error } = validateSuggestionFields(req.body, {
      partial: true,
    })
    if (error) return res.status(400).json({ message: error })

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)
    if (context.author_id !== userId) {
      return res.status(403).json({
        message: 'Vain ehdotuksen tekijä voi muokata sitä',
      })
    }

    const columns = {
      title: 'title',
      year: 'year',
      url: 'url',
      description_md: 'description_md',
    }
    const updates = []
    const parameters = []
    for (const [field, column] of Object.entries(columns)) {
      if (Object.hasOwn(values, field)) {
        parameters.push(values[field])
        updates.push(`${column} = $${parameters.length}`)
      }
    }

    parameters.push(suggestionId)
    const result = await pool.query(
      `UPDATE suggestions
       SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $${parameters.length} AND deleted_at IS NULL
       RETURNING *`,
      parameters,
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }

    return res.status(200).json(result.rows[0])
  } catch (error) {
    return next(error)
  }
}

export const deleteSuggestion = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    const isAuthor = context.author_id === userId
    const isAdmin = context.membership_role === 'admin'
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        message: 'Vain tekijä tai ryhmän ylläpitäjä voi poistaa ehdotuksen',
      })
    }

    await pool.query(
      `UPDATE suggestions
       SET deleted_at = CURRENT_TIMESTAMP, deleted_by = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND deleted_at IS NULL`,
      [suggestionId, userId],
    )

    return res.status(204).end()
  } catch (error) {
    return next(error)
  }
}

export const addSuggestionInterest = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    await pool.query(
      `INSERT INTO suggestion_interests (suggestion_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (suggestion_id, user_id) DO NOTHING`,
      [suggestionId, userId],
    )

    return res.status(204).end()
  } catch (error) {
    return next(error)
  }
}

export const removeSuggestionInterest = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    if (!suggestionId) return

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    await pool.query(
      `DELETE FROM suggestion_interests
       WHERE suggestion_id = $1 AND user_id = $2`,
      [suggestionId, userId],
    )

    return res.status(204).end()
  } catch (error) {
    return next(error)
  }
}

const getReplyContext = async (suggestionId, replyId) => {
  const result = await pool.query(
    `SELECT id, author_id, deleted_at
     FROM suggestion_replies
     WHERE id = $1 AND suggestion_id = $2`,
    [replyId, suggestionId],
  )

  return result.rows[0] ?? null
}

export const updateReply = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    const replyId = parseId(req.params.replyId)
    if (!suggestionId || !replyId) {
      if (suggestionId) {
        return res.status(400).json({ message: 'Virheellinen vastauksen tunnus' })
      }
      return
    }

    const bodyMd = normalizeMarkdown(req.body?.body_md)
    if (bodyMd === null) {
      return res.status(400).json({
        message: `Vastauksen pitää sisältää tekstiä (enintään ${MAX_MARKDOWN_LENGTH} merkkiä)`,
      })
    }

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    const reply = await getReplyContext(suggestionId, replyId)
    if (!reply || reply.deleted_at) {
      return res.status(404).json({ message: 'Vastausta ei löytynyt' })
    }
    if (reply.author_id !== userId) {
      return res.status(403).json({
        message: 'Vain vastauksen tekijä voi muokata sitä',
      })
    }

    const result = await pool.query(
      `UPDATE suggestion_replies
       SET body_md = $3, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND suggestion_id = $2 AND deleted_at IS NULL
       RETURNING id, suggestion_id, author_id, body_md, created_at, updated_at`,
      [replyId, suggestionId, bodyMd],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Vastausta ei löytynyt' })
    }

    return res.status(200).json(result.rows[0])
  } catch (error) {
    return next(error)
  }
}

export const deleteReply = async (req, res, next) => {
  try {
    const suggestionId = validateSuggestionId(req, res)
    const replyId = parseId(req.params.replyId)
    if (!suggestionId || !replyId) {
      if (suggestionId) {
        return res.status(400).json({ message: 'Virheellinen vastauksen tunnus' })
      }
      return
    }

    const userId = parseId(req.user?.id)
    const context = await getSuggestionContext(suggestionId, userId)
    if (!context || context.deleted_at) {
      return res.status(404).json({ message: 'Ehdotusta ei löytynyt' })
    }
    if (!canWrite(context)) return denyWrite(res, context)

    const reply = await getReplyContext(suggestionId, replyId)
    if (!reply || reply.deleted_at) {
      return res.status(404).json({ message: 'Vastausta ei löytynyt' })
    }

    const isAuthor = reply.author_id === userId
    const isAdmin = context.membership_role === 'admin'
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        message: 'Vain tekijä tai ryhmän ylläpitäjä voi poistaa vastauksen',
      })
    }

    await pool.query(
      `UPDATE suggestion_replies
       SET deleted_at = CURRENT_TIMESTAMP, deleted_by = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND suggestion_id = $3 AND deleted_at IS NULL`,
      [replyId, userId, suggestionId],
    )

    return res.status(204).end()
  } catch (error) {
    return next(error)
  }
}
