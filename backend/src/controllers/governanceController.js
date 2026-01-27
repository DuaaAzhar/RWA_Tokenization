const Proposal = require('../models/Proposal');
const Transaction = require('../models/Transaction');
const logger = require('../utils/logger');

const governanceController = {
  // Get all proposals
  getProposals: async (req, res) => {
    try {
      const { state, page = 1, limit = 20 } = req.query;

      const query = {};
      if (state) query.state = state;

      const skip = (parseInt(page) - 1) * parseInt(limit);

      const [proposals, total] = await Promise.all([
        Proposal.find(query)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(parseInt(limit))
          .lean(),
        Proposal.countDocuments(query)
      ]);

      res.json({
        proposals,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      logger.error('Get proposals error:', error);
      res.status(500).json({ error: 'Failed to fetch proposals' });
    }
  },

  // Get single proposal
  getProposal: async (req, res) => {
    try {
      const { id } = req.params;

      const proposal = await Proposal.findOne({ proposalId: parseInt(id) });

      if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
      }

      res.json({ proposal });
    } catch (error) {
      logger.error('Get proposal error:', error);
      res.status(500).json({ error: 'Failed to fetch proposal' });
    }
  },

  // Create proposal (record after on-chain creation)
  createProposal: async (req, res) => {
    try {
      const {
        proposalId,
        title,
        description,
        targets,
        values,
        calldatas,
        startBlock,
        endBlock,
        txHash
      } = req.body;

      const existingProposal = await Proposal.findOne({ proposalId });
      if (existingProposal) {
        return res.status(400).json({ error: 'Proposal already exists' });
      }

      const proposal = new Proposal({
        proposalId,
        proposer: req.walletAddress,
        title,
        description,
        targets,
        values,
        calldatas,
        startBlock,
        endBlock,
        state: 'Pending',
        txHash,
        createdOnChain: new Date()
      });

      await proposal.save();

      await Transaction.create({
        txHash,
        type: 'proposal_created',
        from: req.walletAddress,
        data: { proposalId, title }
      });

      res.status(201).json({ success: true, proposal });
    } catch (error) {
      logger.error('Create proposal error:', error);
      res.status(500).json({ error: 'Failed to create proposal' });
    }
  },

  // Record vote
  recordVote: async (req, res) => {
    try {
      const { id } = req.params;
      const { voteType, votes, txHash } = req.body;

      const proposal = await Proposal.findOne({ proposalId: parseInt(id) });

      if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
      }

      // Check if already voted
      const existingVote = proposal.votes.find(
        v => v.voter.toLowerCase() === req.walletAddress
      );

      if (existingVote) {
        return res.status(400).json({ error: 'Already voted' });
      }

      proposal.votes.push({
        voter: req.walletAddress,
        voteType,
        votes,
        txHash,
        votedAt: new Date()
      });

      // Update vote counts
      if (voteType === 'For') {
        proposal.forVotes = (BigInt(proposal.forVotes) + BigInt(votes)).toString();
      } else if (voteType === 'Against') {
        proposal.againstVotes = (BigInt(proposal.againstVotes) + BigInt(votes)).toString();
      } else {
        proposal.abstainVotes = (BigInt(proposal.abstainVotes) + BigInt(votes)).toString();
      }

      await proposal.save();

      await Transaction.create({
        txHash,
        type: 'vote_cast',
        from: req.walletAddress,
        data: { proposalId: proposal.proposalId, voteType, votes }
      });

      res.json({ success: true, proposal });
    } catch (error) {
      logger.error('Record vote error:', error);
      res.status(500).json({ error: 'Failed to record vote' });
    }
  },

  // Update proposal state
  updateProposalState: async (req, res) => {
    try {
      const { id } = req.params;
      const { state, eta, executedTxHash } = req.body;

      const proposal = await Proposal.findOne({ proposalId: parseInt(id) });

      if (!proposal) {
        return res.status(404).json({ error: 'Proposal not found' });
      }

      proposal.state = state;
      if (eta) proposal.eta = eta;
      if (executedTxHash) {
        proposal.executedTxHash = executedTxHash;

        await Transaction.create({
          txHash: executedTxHash,
          type: 'proposal_executed',
          from: req.walletAddress,
          data: { proposalId: proposal.proposalId }
        });
      }

      await proposal.save();

      res.json({ success: true, proposal });
    } catch (error) {
      logger.error('Update proposal state error:', error);
      res.status(500).json({ error: 'Failed to update proposal' });
    }
  },

  // Get user votes
  getUserVotes: async (req, res) => {
    try {
      const { address } = req.params;

      const proposals = await Proposal.find({
        'votes.voter': address.toLowerCase()
      }).lean();

      const votes = proposals.map(p => {
        const vote = p.votes.find(v => v.voter.toLowerCase() === address.toLowerCase());
        return {
          proposalId: p.proposalId,
          title: p.title,
          state: p.state,
          vote: vote
        };
      });

      res.json({ votes });
    } catch (error) {
      logger.error('Get user votes error:', error);
      res.status(500).json({ error: 'Failed to fetch votes' });
    }
  },

  // Get governance stats
  getStats: async (req, res) => {
    try {
      const stats = await Proposal.aggregate([
        {
          $group: {
            _id: '$state',
            count: { $sum: 1 }
          }
        }
      ]);

      const totalProposals = await Proposal.countDocuments();
      const activeProposals = await Proposal.countDocuments({ state: 'Active' });
      const executedProposals = await Proposal.countDocuments({ state: 'Executed' });

      const totalVotes = await Proposal.aggregate([
        { $unwind: '$votes' },
        { $count: 'total' }
      ]);

      res.json({
        totalProposals,
        activeProposals,
        executedProposals,
        totalVotes: totalVotes[0]?.total || 0,
        byState: stats
      });
    } catch (error) {
      logger.error('Get governance stats error:', error);
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  }
};

module.exports = governanceController;
