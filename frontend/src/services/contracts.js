import { ethers } from 'ethers';

// Contract Addresses (update after deployment)
export const CONTRACT_ADDRESSES = {
  KYC_REGISTRY: import.meta.env.VITE_KYC_REGISTRY_ADDRESS || '',
  RWA_FACTORY: import.meta.env.VITE_RWA_FACTORY_ADDRESS || '',
  MARKETPLACE: import.meta.env.VITE_MARKETPLACE_ADDRESS || '',
  STAKING: import.meta.env.VITE_STAKING_ADDRESS || '',
  GOVERNANCE: import.meta.env.VITE_GOVERNANCE_ADDRESS || '',
  GOVERNANCE_TOKEN: import.meta.env.VITE_GOVERNANCE_TOKEN_ADDRESS || ''
};

// ABIs
export const RWA_FACTORY_ABI = [
  "function createAsset(string calldata name, string calldata symbol, uint8 assetType, uint256 totalValue, uint256 initialSupply, string calldata documentURI, uint256 yieldRate) external payable returns (address)",
  "function getAssetInfo(uint256 assetId) external view returns (tuple(address tokenAddress, address creator, uint8 assetType, uint256 createdAt, bool isActive))",
  "function totalAssetsCreated() external view returns (uint256)",
  "function creationFee() external view returns (uint256)",
  "event AssetCreated(uint256 indexed assetId, address indexed tokenAddress, address indexed creator, string name, uint8 assetType)"
];

export const RWA_TOKEN_ABI = [
  "function name() external view returns (string)",
  "function symbol() external view returns (string)",
  "function totalSupply() external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function getAssetDetails() external view returns (tuple(string name, string symbol, uint8 assetType, uint8 status, uint256 totalValue, uint256 totalSupply, string documentURI, address creator, uint256 createdAt, uint256 yieldRate, uint256 lastYieldDistribution))",
  "function getTokenPrice() external view returns (uint256)",
  "function pendingYield(address account) external view returns (uint256)",
  "function claimYield() external",
  "function updateAssetStatus(uint8 newStatus) external",
  "function hasRole(bytes32 role, address account) external view returns (bool)",
  "function ADMIN_ROLE() external view returns (bytes32)"
];

export const MARKETPLACE_ABI = [
  "function createSellOrder(address token, uint256 amount, uint256 pricePerToken, uint256 duration) external returns (uint256)",
  "function createBuyOrder(address token, uint256 amount, uint256 pricePerToken, uint256 duration) external payable returns (uint256)",
  "function fillSellOrder(uint256 orderId, uint256 amount) external payable",
  "function fillBuyOrder(uint256 orderId, uint256 amount) external",
  "function cancelOrder(uint256 orderId) external",
  "function getOrder(uint256 orderId) external view returns (tuple(uint256 orderId, address seller, address token, uint256 amount, uint256 pricePerToken, uint256 filledAmount, uint8 orderType, uint8 status, uint256 createdAt, uint256 expiresAt))",
  "function getUserOrders(address user) external view returns (uint256[])",
  "function getActiveOrders(address token, uint256 limit, uint256 offset) external view returns (tuple(uint256 orderId, address seller, address token, uint256 amount, uint256 pricePerToken, uint256 filledAmount, uint8 orderType, uint8 status, uint256 createdAt, uint256 expiresAt)[])",
  "function orderCount() external view returns (uint256)",
  "function platformFee() external view returns (uint256)"
];

export const STAKING_ABI = [
  "function stake(uint256 poolId, uint256 amount) external",
  "function unstake(uint256 poolId, uint256 amount) external",
  "function claimRewards(uint256 poolId) external",
  "function getPool(uint256 poolId) external view returns (tuple(address stakingToken, address rewardToken, uint256 rewardRate, uint256 totalStaked, uint256 accRewardPerShare, uint256 lastRewardTime, uint256 startTime, uint256 endTime, uint256 minStakeAmount, uint256 lockDuration, bool isActive))",
  "function getUserStake(uint256 poolId, address user) external view returns (tuple(uint256 amount, uint256 rewardDebt, uint256 pendingRewards, uint256 stakedAt, uint256 unlockTime))",
  "function getPendingRewards(uint256 poolId, address user) external view returns (uint256)"
];

export const GOVERNANCE_ABI = [
  "function propose(string calldata title, string calldata description, address[] calldata targets, uint256[] calldata values, bytes[] calldata calldatas) external returns (uint256)",
  "function castVote(uint256 proposalId, uint8 voteType) external",
  "function cancel(uint256 proposalId) external",
  "function getProposal(uint256 proposalId) external view returns (tuple(uint256 id, address proposer, string title, string description, address[] targets, uint256[] values, bytes[] calldatas, uint256 startBlock, uint256 endBlock, uint256 forVotes, uint256 againstVotes, uint256 abstainVotes, bool cancelled, bool executed, uint256 eta))",
  "function getProposalState(uint256 proposalId) external view returns (uint8)",
  "function governanceToken() external view returns (address)",
  "function proposalThreshold() external view returns (uint256)",
  "function quorumVotes() external view returns (uint256)",
  "function votingDelay() external view returns (uint256)",
  "function votingPeriod() external view returns (uint256)",
  "function proposalCount() external view returns (uint256)",
  "function latestProposalIds(address) external view returns (uint256)"
];

// Simple ERC20 ABI for governance token
export const ERC20_ABI = [
  "function name() external view returns (string)",
  "function symbol() external view returns (string)",
  "function decimals() external view returns (uint8)",
  "function totalSupply() external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)"
];

// Contract instances
export const getFactoryContract = (signerOrProvider) => {
  console.log('=== Contract Debug Info ===');
  console.log('Factory Address:', CONTRACT_ADDRESSES.RWA_FACTORY);
  console.log('All Contract Addresses:', CONTRACT_ADDRESSES);
  if (signerOrProvider?.provider) {
    signerOrProvider.provider.getNetwork().then(n => {
      console.log('Connected Network ChainId:', n.chainId.toString());
    });
  }
  if (!CONTRACT_ADDRESSES.RWA_FACTORY) return null;
  return new ethers.Contract(CONTRACT_ADDRESSES.RWA_FACTORY, RWA_FACTORY_ABI, signerOrProvider);
};

export const getTokenContract = (tokenAddress, signerOrProvider) => {
  return new ethers.Contract(tokenAddress, RWA_TOKEN_ABI, signerOrProvider);
};

export const getMarketplaceContract = (signerOrProvider) => {
  if (!CONTRACT_ADDRESSES.MARKETPLACE) return null;
  return new ethers.Contract(CONTRACT_ADDRESSES.MARKETPLACE, MARKETPLACE_ABI, signerOrProvider);
};

export const getStakingContract = (signerOrProvider) => {
  if (!CONTRACT_ADDRESSES.STAKING) return null;
  return new ethers.Contract(CONTRACT_ADDRESSES.STAKING, STAKING_ABI, signerOrProvider);
};

export const getGovernanceContract = (signerOrProvider) => {
  if (!CONTRACT_ADDRESSES.GOVERNANCE) return null;
  return new ethers.Contract(CONTRACT_ADDRESSES.GOVERNANCE, GOVERNANCE_ABI, signerOrProvider);
};

export const getGovernanceTokenContract = (signerOrProvider) => {
  if (!CONTRACT_ADDRESSES.GOVERNANCE_TOKEN) return null;
  return new ethers.Contract(CONTRACT_ADDRESSES.GOVERNANCE_TOKEN, ERC20_ABI, signerOrProvider);
};

export const getERC20Contract = (tokenAddress, signerOrProvider) => {
  return new ethers.Contract(tokenAddress, ERC20_ABI, signerOrProvider);
};

// Utility functions
export const formatEther = (value) => {
  try {
    return ethers.formatEther(value);
  } catch {
    return '0';
  }
};

export const parseEther = (value) => {
  try {
    return ethers.parseEther(value.toString());
  } catch {
    return BigInt(0);
  }
};

export const formatUnits = (value, decimals = 18) => {
  try {
    return ethers.formatUnits(value, decimals);
  } catch {
    return '0';
  }
};

export const parseUnits = (value, decimals = 18) => {
  try {
    return ethers.parseUnits(value.toString(), decimals);
  } catch {
    return BigInt(0);
  }
};
