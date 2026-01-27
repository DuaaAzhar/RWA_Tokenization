const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true
  },
  email: {
    type: String,
    lowercase: true,
    sparse: true,
    index: true
  },
  username: {
    type: String,
    trim: true,
    maxlength: 50
  },
  avatar: {
    type: String,
    default: ''
  },
  bio: {
    type: String,
    maxlength: 500
  },
  role: {
    type: String,
    enum: ['user', 'creator', 'admin'],
    default: 'user'
  },
  kycStatus: {
    type: String,
    enum: ['none', 'pending', 'verified', 'rejected', 'expired'],
    default: 'none'
  },
  kycLevel: {
    type: Number,
    enum: [0, 1, 2, 3], // None, Basic, Enhanced, Institutional
    default: 0
  },
  kycSubmittedAt: Date,
  kycVerifiedAt: Date,
  kycExpiresAt: Date,
  kycDocuments: [{
    type: {
      type: String,
      enum: ['id', 'passport', 'drivers_license', 'utility_bill', 'bank_statement']
    },
    documentHash: String,
    uploadedAt: Date,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    }
  }],
  settings: {
    emailNotifications: { type: Boolean, default: true },
    marketingEmails: { type: Boolean, default: false },
    twoFactorEnabled: { type: Boolean, default: false }
  },
  stats: {
    totalInvested: { type: Number, default: 0 },
    totalYieldEarned: { type: Number, default: 0 },
    assetsOwned: { type: Number, default: 0 },
    tradesCompleted: { type: Number, default: 0 }
  },
  favorites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  }],
  nonce: {
    type: String,
    default: () => Math.floor(Math.random() * 1000000).toString()
  },
  lastLogin: Date,
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

userSchema.index({ createdAt: -1 });
userSchema.index({ 'stats.totalInvested': -1 });

userSchema.methods.generateNewNonce = function() {
  this.nonce = Math.floor(Math.random() * 1000000).toString();
  return this.nonce;
};

userSchema.methods.toPublicJSON = function() {
  return {
    id: this._id,
    walletAddress: this.walletAddress,
    username: this.username,
    avatar: this.avatar,
    bio: this.bio,
    role: this.role,
    kycStatus: this.kycStatus,
    kycLevel: this.kycLevel,
    stats: this.stats,
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('User', userSchema);
