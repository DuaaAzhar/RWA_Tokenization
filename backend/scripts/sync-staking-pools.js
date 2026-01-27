/**
 * Sync staking pools from blockchain to MongoDB
 * Run: node scripts/sync-staking-pools.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const { ethers } = require('ethers');

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rwa_platform';

// Contract addresses and ABI
const STAKING_ADDRESS = process.env.STAKING_ADDRESS || '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9';
const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545';

const STAKING_ABI = [
  "function getPoolCount() external view returns (uint256)",
  "function getPool(uint256 poolId) external view returns (tuple(address stakingToken, address rewardToken, uint256 rewardRate, uint256 totalStaked, uint256 accRewardPerShare, uint256 lastRewardTime, uint256 startTime, uint256 endTime, uint256 minStakeAmount, uint256 lockDuration, bool isActive))"
];

// Models
const StakingPool = require('../src/models/StakingPool');
const Asset = require('../src/models/Asset');

async function main() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  console.log('\nConnecting to blockchain...');
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const staking = new ethers.Contract(STAKING_ADDRESS, STAKING_ABI, provider);
  console.log('Connected to blockchain');

  console.log('\nFetching pool count...');
  const poolCount = await staking.getPoolCount();
  console.log(`Found ${poolCount} pools on-chain`);

  for (let i = 0; i < poolCount; i++) {
    console.log(`\n--- Processing Pool ${i} ---`);

    // Check if pool already exists
    const existingPool = await StakingPool.findOne({ poolId: i });
    if (existingPool) {
      console.log(`Pool ${i} already exists in database, updating...`);
    }

    // Get pool data from blockchain
    const pool = await staking.getPool(i);
    console.log(`  Staking Token: ${pool.stakingToken}`);
    console.log(`  Reward Token: ${pool.rewardToken}`);
    console.log(`  Reward Rate: ${ethers.formatEther(pool.rewardRate)} tokens/sec`);
    console.log(`  Total Staked: ${ethers.formatEther(pool.totalStaked)}`);
    console.log(`  Active: ${pool.isActive}`);

    // Find associated assets (if any)
    const [stakingAsset, rewardAsset] = await Promise.all([
      Asset.findOne({ tokenAddress: pool.stakingToken.toLowerCase() }),
      Asset.findOne({ tokenAddress: pool.rewardToken.toLowerCase() })
    ]);

    if (stakingAsset) {
      console.log(`  Staking Asset found: ${stakingAsset.name} (${stakingAsset.symbol})`);
    } else {
      console.log(`  Staking Asset: Not found in database`);
    }

    // Calculate APR (annual percentage rate)
    // APR = (rewardRate * 365 days * 24 hours * 3600 seconds) / totalStaked * 100
    // Using expected stake of 500,000 tokens for APR calculation when pool is empty
    const rewardRateBN = BigInt(pool.rewardRate.toString());
    const secondsPerYear = BigInt(365 * 24 * 3600);
    const expectedStake = ethers.parseEther("500000"); // Expected 500k tokens staked
    const totalStakedBN = pool.totalStaked > 0 ? BigInt(pool.totalStaked.toString()) : expectedStake;
    const apr = Number((rewardRateBN * secondsPerYear * BigInt(100)) / totalStakedBN);
    console.log(`  Calculated APR: ${apr}% (at ${pool.totalStaked > 0 ? 'current' : '500k expected'} stake)`);

    // Prepare pool data
    const poolData = {
      poolId: i,
      stakingToken: pool.stakingToken.toLowerCase(),
      stakingTokenAsset: stakingAsset?._id,
      rewardToken: pool.rewardToken.toLowerCase(),
      rewardTokenAsset: rewardAsset?._id,
      rewardRate: pool.rewardRate.toString(),
      totalStaked: pool.totalStaked.toString(),
      startTime: new Date(Number(pool.startTime) * 1000),
      endTime: new Date(Number(pool.endTime) * 1000),
      minStakeAmount: pool.minStakeAmount.toString(),
      lockDuration: Number(pool.lockDuration),
      isActive: pool.isActive,
      apr: apr
    };

    // Upsert pool
    await StakingPool.findOneAndUpdate(
      { poolId: i },
      poolData,
      { upsert: true, new: true }
    );
    console.log(`  Pool ${i} synced to database!`);
  }

  // Create or update the governance token as an asset if it doesn't exist
  const govTokenAddress = '0xCafac3dD18aC6c6e92c921884f9E4176737C052c'.toLowerCase();
  const existingGovAsset = await Asset.findOne({ tokenAddress: govTokenAddress });

  if (!existingGovAsset) {
    console.log('\n--- Creating Governance Token Asset ---');
    const govAsset = new Asset({
      tokenAddress: govTokenAddress,
      assetId: 0, // Governance token
      creator: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'.toLowerCase(),
      name: 'RWA Governance Token',
      symbol: 'RWAGT',
      assetType: 'Other',
      status: 'Active',
      totalValue: '10000000000000000000000000', // 10M
      totalSupply: '10000000000000000000000000',
      currentPrice: '1',
      yieldRate: 0,
      description: 'Governance token for the RWA Platform',
      shortDescription: 'Platform governance token',
      isVerified: true,
      isFeatured: true
    });
    await govAsset.save();
    console.log('  Governance Token Asset created!');

    // Update pools with the asset reference
    await StakingPool.updateMany(
      { stakingToken: govTokenAddress },
      {
        stakingTokenAsset: govAsset._id,
        rewardTokenAsset: govAsset._id
      }
    );
    console.log('  Updated pools with governance token asset reference');
  } else {
    console.log('\n--- Governance Token Asset already exists ---');
  }

  console.log('\n========================================');
  console.log('SYNC COMPLETE');
  console.log('========================================');

  // Display final state
  const allPools = await StakingPool.find().populate('stakingTokenAsset', 'name symbol');
  console.log(`\nTotal pools in database: ${allPools.length}`);

  for (const p of allPools) {
    console.log(`\nPool ${p.poolId}:`);
    console.log(`  Token: ${p.stakingTokenAsset?.symbol || 'Unknown'}`);
    console.log(`  APR: ${p.apr}%`);
    console.log(`  Lock: ${p.lockDuration / 86400} days`);
    console.log(`  Min Stake: ${ethers.formatEther(p.minStakeAmount)} tokens`);
    console.log(`  Active: ${p.isActive}`);
  }

  await mongoose.disconnect();
  console.log('\nDisconnected from MongoDB');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
