const { ethers } = require('ethers');
const logger = require('../utils/logger');

// Contract ABIs (simplified - in production, import from compiled artifacts)
const KYC_REGISTRY_ABI = [
  "function verifyKYC(address account, uint8 level, string calldata countryCode, bytes32 documentHash, uint256 customDuration) external",
  "function revokeKYC(address account, string calldata reason) external",
  "function isVerified(address account) external view returns (bool)",
  "function getKYCData(address account) external view returns (tuple(bool isVerified, uint8 level, uint256 verifiedAt, uint256 expiresAt, string countryCode, bytes32 documentHash))",
  "function getKYCLevel(address account) external view returns (uint8)"
];

const RWA_FACTORY_ABI = [
  "function createAsset(string calldata name, string calldata symbol, uint8 assetType, uint256 totalValue, uint256 initialSupply, string calldata documentURI, uint256 yieldRate) external payable returns (address)",
  "function getAssetInfo(uint256 assetId) external view returns (tuple(address tokenAddress, address creator, uint8 assetType, uint256 createdAt, bool isActive))",
  "function totalAssetsCreated() external view returns (uint256)",
  "function getAllTokens() external view returns (address[])",
  "function getAssetsByCreator(address creator) external view returns (uint256[])",
  "function creationFee() external view returns (uint256)",
  "event AssetCreated(uint256 indexed assetId, address indexed tokenAddress, address indexed creator, string name, uint8 assetType)"
];

const RWA_TOKEN_ABI = [
  "function name() external view returns (string)",
  "function symbol() external view returns (string)",
  "function decimals() external view returns (uint8)",
  "function totalSupply() external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function getAssetDetails() external view returns (tuple(string name, string symbol, uint8 assetType, uint8 status, uint256 totalValue, uint256 totalSupply, string documentURI, address creator, uint256 createdAt, uint256 yieldRate, uint256 lastYieldDistribution))",
  "function getTokenPrice() external view returns (uint256)",
  "function pendingYield(address account) external view returns (uint256)",
  "function claimYield() external",
  "function distributeYield() external payable"
];

const MARKETPLACE_ABI = [
  "function createSellOrder(address token, uint256 amount, uint256 pricePerToken, uint256 duration) external returns (uint256)",
  "function createBuyOrder(address token, uint256 amount, uint256 pricePerToken, uint256 duration) external payable returns (uint256)",
  "function fillSellOrder(uint256 orderId, uint256 amount) external payable",
  "function fillBuyOrder(uint256 orderId, uint256 amount) external",
  "function cancelOrder(uint256 orderId) external",
  "function getOrder(uint256 orderId) external view returns (tuple(uint256 orderId, address seller, address token, uint256 amount, uint256 pricePerToken, uint256 filledAmount, uint8 orderType, uint8 status, uint256 createdAt, uint256 expiresAt))",
  "function getActiveOrders(address token, uint256 limit, uint256 offset) external view returns (tuple(uint256 orderId, address seller, address token, uint256 amount, uint256 pricePerToken, uint256 filledAmount, uint8 orderType, uint8 status, uint256 createdAt, uint256 expiresAt)[])",
  "function platformFee() external view returns (uint256)",
  "event OrderCreated(uint256 indexed orderId, address indexed seller, address indexed token, uint256 amount, uint256 pricePerToken, uint8 orderType)",
  "event OrderFilled(uint256 indexed orderId, address indexed buyer, uint256 amount, uint256 totalPrice)"
];

const STAKING_ABI = [
  "function createPool(address stakingToken, address rewardToken, uint256 rewardRate, uint256 startTime, uint256 endTime, uint256 minStakeAmount, uint256 lockDuration) external returns (uint256)",
  "function stake(uint256 poolId, uint256 amount) external",
  "function unstake(uint256 poolId, uint256 amount) external",
  "function claimRewards(uint256 poolId) external",
  "function getPool(uint256 poolId) external view returns (tuple(address stakingToken, address rewardToken, uint256 rewardRate, uint256 totalStaked, uint256 accRewardPerShare, uint256 lastRewardTime, uint256 startTime, uint256 endTime, uint256 minStakeAmount, uint256 lockDuration, bool isActive))",
  "function getUserStake(uint256 poolId, address user) external view returns (tuple(uint256 amount, uint256 rewardDebt, uint256 pendingRewards, uint256 stakedAt, uint256 unlockTime))",
  "function getPendingRewards(uint256 poolId, address user) external view returns (uint256)",
  "function poolCount() external view returns (uint256)"
];

const GOVERNANCE_ABI = [
  "function propose(string calldata title, string calldata description, address[] calldata targets, uint256[] calldata values, bytes[] calldata calldatas) external returns (uint256)",
  "function castVote(uint256 proposalId, uint8 voteType) external",
  "function queue(uint256 proposalId) external",
  "function execute(uint256 proposalId) external payable",
  "function getProposal(uint256 proposalId) external view returns (tuple(uint256 id, address proposer, string title, string description, address[] targets, uint256[] values, bytes[] calldatas, uint256 startBlock, uint256 endBlock, uint256 forVotes, uint256 againstVotes, uint256 abstainVotes, bool cancelled, bool executed, uint256 eta))",
  "function getProposalState(uint256 proposalId) external view returns (uint8)",
  "function proposalCount() external view returns (uint256)"
];

let provider = null;
let signer = null;
let contracts = {};

const initBlockchain = async () => {
  try {
    provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

    if (process.env.PRIVATE_KEY) {
      signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
    }

    // Initialize contracts
    if (process.env.KYC_REGISTRY_ADDRESS) {
      contracts.kycRegistry = new ethers.Contract(
        process.env.KYC_REGISTRY_ADDRESS,
        KYC_REGISTRY_ABI,
        signer || provider
      );
    }

    if (process.env.RWA_FACTORY_ADDRESS) {
      contracts.rwaFactory = new ethers.Contract(
        process.env.RWA_FACTORY_ADDRESS,
        RWA_FACTORY_ABI,
        signer || provider
      );
    }

    if (process.env.MARKETPLACE_ADDRESS) {
      contracts.marketplace = new ethers.Contract(
        process.env.MARKETPLACE_ADDRESS,
        MARKETPLACE_ABI,
        signer || provider
      );
    }

    if (process.env.STAKING_ADDRESS) {
      contracts.staking = new ethers.Contract(
        process.env.STAKING_ADDRESS,
        STAKING_ABI,
        signer || provider
      );
    }

    if (process.env.GOVERNANCE_ADDRESS) {
      contracts.governance = new ethers.Contract(
        process.env.GOVERNANCE_ADDRESS,
        GOVERNANCE_ABI,
        signer || provider
      );
    }

    const network = await provider.getNetwork();
    logger.info(`Connected to blockchain network: ${network.name} (chainId: ${network.chainId})`);

    return { provider, signer, contracts };
  } catch (error) {
    logger.error('Error initializing blockchain:', error.message);
    throw error;
  }
};

const getTokenContract = (tokenAddress) => {
  return new ethers.Contract(tokenAddress, RWA_TOKEN_ABI, signer || provider);
};

module.exports = {
  initBlockchain,
  getProvider: () => provider,
  getSigner: () => signer,
  getContracts: () => contracts,
  getTokenContract,
  KYC_REGISTRY_ABI,
  RWA_FACTORY_ABI,
  RWA_TOKEN_ABI,
  MARKETPLACE_ABI,
  STAKING_ABI,
  GOVERNANCE_ABI
};
