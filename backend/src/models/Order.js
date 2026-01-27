const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderId: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  seller: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  tokenAddress: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  asset: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset'
  },
  amount: {
    type: String,
    required: true
  },
  pricePerToken: {
    type: String,
    required: true
  },
  filledAmount: {
    type: String,
    default: '0'
  },
  orderType: {
    type: String,
    enum: ['Sell', 'Buy'],
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['Active', 'Filled', 'Cancelled', 'Expired'],
    default: 'Active',
    index: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: true
  },
  fills: [{
    buyer: String,
    amount: String,
    totalPrice: String,
    txHash: String,
    filledAt: Date
  }],
  txHash: String,
  createdOnChain: Date
}, {
  timestamps: true
});

orderSchema.index({ tokenAddress: 1, status: 1, orderType: 1 });
orderSchema.index({ seller: 1, status: 1 });
orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
