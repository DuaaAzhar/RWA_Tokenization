const mongoose = require('mongoose');

const proposalSchema = new mongoose.Schema({
  proposalId: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  proposer: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  description: {
    type: String,
    required: true,
    maxlength: 10000
  },
  targets: [String],
  values: [String],
  calldatas: [String],
  startBlock: Number,
  endBlock: Number,
  forVotes: {
    type: String,
    default: '0'
  },
  againstVotes: {
    type: String,
    default: '0'
  },
  abstainVotes: {
    type: String,
    default: '0'
  },
  state: {
    type: String,
    enum: ['Pending', 'Active', 'Cancelled', 'Defeated', 'Succeeded', 'Queued', 'Executed', 'Expired'],
    default: 'Pending',
    index: true
  },
  eta: Number, // Execution timestamp
  votes: [{
    voter: String,
    voteType: {
      type: String,
      enum: ['For', 'Against', 'Abstain']
    },
    votes: String,
    txHash: String,
    votedAt: Date
  }],
  txHash: String,
  executedTxHash: String,
  createdOnChain: Date
}, {
  timestamps: true
});

proposalSchema.index({ state: 1, createdAt: -1 });

module.exports = mongoose.model('Proposal', proposalSchema);
