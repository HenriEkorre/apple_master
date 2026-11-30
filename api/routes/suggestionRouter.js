import express from 'express'
import {
  addSuggestionInterest,
  createReply,
  deleteReply,
  deleteSuggestion,
  getSuggestion,
  removeSuggestionInterest,
  updateReply,
  updateSuggestion,
} from '../controllers/suggestionController.js'
import { optionalAuth, protect } from '../middleware/authMiddleware.js'

const router = express.Router()

router.get('/:suggestionId', optionalAuth, getSuggestion)
router.post('/:suggestionId/replies', protect, createReply)
router.patch('/:suggestionId', protect, updateSuggestion)
router.delete('/:suggestionId', protect, deleteSuggestion)
router.put('/:suggestionId/interest', protect, addSuggestionInterest)
router.delete('/:suggestionId/interest', protect, removeSuggestionInterest)
router.patch('/:suggestionId/replies/:replyId', protect, updateReply)
router.delete('/:suggestionId/replies/:replyId', protect, deleteReply)

export default router
