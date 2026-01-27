const express = require('express');
const router = express.Router();
const governanceController = require('../controllers/governanceController');
const { verifyToken, requireKYC } = require('../middleware/auth');
const validators = require('../middleware/validation');

// Public routes
router.get('/proposals', validators.pagination, governanceController.getProposals);
router.get('/proposals/:id', governanceController.getProposal);
router.get('/stats', governanceController.getStats);
router.get('/user/:address/votes', validators.addressParam, governanceController.getUserVotes);

// Protected routes
// TODO: Re-enable requireKYC(1) for production
router.post('/proposals', verifyToken, validators.createProposal, governanceController.createProposal);
router.post('/proposals/:id/vote', verifyToken, governanceController.recordVote);
router.put('/proposals/:id/state', verifyToken, governanceController.updateProposalState);

module.exports = router;
