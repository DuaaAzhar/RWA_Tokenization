const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  // Blockchain data
  tokenAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true
  },
  assetId: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  creator: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },

  // Asset details
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  symbol: {
    type: String,
    required: true,
    trim: true,
    maxlength: 10
  },
  assetType: {
    type: String,
    enum: ['RealEstate', 'Commodity', 'Bond', 'PrivateCredit', 'Equity', 'Other'],
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['Pending', 'Active', 'Paused', 'Redeemed'],
    default: 'Pending',
    index: true
  },

  // Valuation
  totalValue: {
    type: String, // Store as string for precision
    required: true
  },
  totalSupply: {
    type: String,
    required: true
  },
  currentPrice: {
    type: String,
    default: '0'
  },
  priceHistory: [{
    price: String,
    timestamp: Date
  }],

  // Yield
  yieldRate: {
    type: Number, // Basis points
    default: 0
  },
  totalYieldDistributed: {
    type: String,
    default: '0'
  },
  lastYieldDistribution: Date,

  // Metadata
  description: {
    type: String,
    maxlength: 5000
  },
  shortDescription: {
    type: String,
    maxlength: 500
  },
  images: [{
    url: String,
    caption: String,
    isPrimary: Boolean
  }],
  documents: [{
    name: String,
    url: String,
    type: {
      type: String,
      enum: ['legal', 'financial', 'technical', 'other']
    },
    uploadedAt: Date
  }],
  documentURI: String,

  // Location (for real estate)
  location: {
    address: String,
    city: String,
    state: String,
    country: String,
    postalCode: String,
    coordinates: {
      lat: Number,
      lng: Number
    }
  },

  // Additional details based on asset type
  details: {
    // Real Estate
    propertyType: String,
    squareFeet: Number,
    bedrooms: Number,
    bathrooms: Number,
    yearBuilt: Number,
    occupancyRate: Number,
    monthlyRent: Number,

    // Commodity
    commodityType: String,
    purity: String,
    weight: Number,
    storageLocation: String,

    // Bond
    maturityDate: Date,
    couponRate: Number,
    issuer: String,
    rating: String,

    // General
    externalLinks: [{
      title: String,
      url: String
    }]
  },

  // Trading stats
  tradingStats: {
    volume24h: { type: String, default: '0' },
    volume7d: { type: String, default: '0' },
    volume30d: { type: String, default: '0' },
    trades24h: { type: Number, default: 0 },
    holders: { type: Number, default: 1 },
    marketCap: { type: String, default: '0' }
  },

  // Social
  likes: { type: Number, default: 0 },
  views: { type: Number, default: 0 },

  // Verification
  isVerified: {
    type: Boolean,
    default: false
  },
  verifiedAt: Date,
  verifiedBy: String,

  // Flags
  isFeatured: {
    type: Boolean,
    default: false
  },
  isHidden: {
    type: Boolean,
    default: false
  },

  // Timestamps
  createdOnChain: Date,
  lastSynced: Date
}, {
  timestamps: true
});

// Indexes
assetSchema.index({ assetType: 1, status: 1 });
assetSchema.index({ 'tradingStats.volume24h': -1 });
assetSchema.index({ likes: -1 });
assetSchema.index({ createdAt: -1 });
assetSchema.index({ isFeatured: 1, createdAt: -1 });
assetSchema.index({ name: 'text', description: 'text', symbol: 'text' });

assetSchema.methods.toPublicJSON = function() {
  return {
    _id: this._id,
    id: this._id,
    tokenAddress: this.tokenAddress,
    assetId: this.assetId,
    name: this.name,
    symbol: this.symbol,
    assetType: this.assetType,
    status: this.status,
    totalValue: this.totalValue,
    totalSupply: this.totalSupply,
    currentPrice: this.currentPrice,
    yieldRate: this.yieldRate,
    description: this.description,
    shortDescription: this.shortDescription,
    images: this.images,
    location: this.location,
    details: this.details,
    tradingStats: this.tradingStats,
    isVerified: this.isVerified,
    isFeatured: this.isFeatured,
    creator: this.creator,
    likes: this.likes,
    views: this.views,
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('Asset', assetSchema);
