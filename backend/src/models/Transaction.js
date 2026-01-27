const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  txHash: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  type: {
    type: String,
    enum: [
      'asset_created',
      'asset_transfer',
      'order_created',
      'order_filled',
      'order_cancelled',
      'yield_distributed',
      'yield_claimed',
      'stake',
      'unstake',
      'rewards_claimed',
      'proposal_created',
      'vote_cast',
      'proposal_executed',
      'kyc_verified',
      'kyc_revoked'
    ],
    required: true,
    index: true
  },
  from: {
    type: String,
    lowercase: true,
    index: true
  },
  to: {
    type: String,
    lowercase: true
  },
  tokenAddress: {
    type: String,
    lowercase: true,
    index: true
  },
  asset: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  },
  amount: String,
  value: String, // ETH value
  data: mongoose.Schema.Types.Mixed, // Additional data
  blockNumber: {
    type: Number,
    index: true
  },
  blockTimestamp: Date,
  gasUsed: String,
  gasPrice: String,
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'failed'],
    default: 'confirmed'
  }
}, {
  timestamps: true
});

transactionSchema.index({ type: 1, createdAt: -1 });
transactionSchema.index({ from: 1, type: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
