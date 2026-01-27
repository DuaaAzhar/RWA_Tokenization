const mongoose = require('mongoose');

const stakingPoolSchema = new mongoose.Schema({
  poolId: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  stakingToken: {
    type: String,
    required: true,
    lowercase: true
  },
  stakingTokenAsset: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  },
  rewardToken: {
    type: String,
    required: true,
    lowercase: true
  },
  rewardTokenAsset: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  },
  rewardRate: String,
  totalStaked: {
    type: String,
    default: '0'
  },
  startTime: Date,
  endTime: Date,
  minStakeAmount: String,
  lockDuration: Number, // seconds
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  apr: {
    type: Number,
    default: 0
  },
  participants: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

stakingPoolSchema.index({ isActive: 1, apr: -1 });

module.exports = mongoose.model('StakingPool', stakingPoolSchema);
