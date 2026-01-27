const hre = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Setting up staking pools with account:", deployer.address);

  // Load deployment addresses
  let deploymentInfo;
  try {
    deploymentInfo = JSON.parse(fs.readFileSync("deployments-localhost.json", "utf8"));
  } catch (e) {
    console.error("Please run the deployment script first!");
    process.exit(1);
  }

  const stakingAddress = deploymentInfo.contracts.RWAStaking;
  const governanceTokenAddress = deploymentInfo.contracts.GovernanceToken;

  console.log("\nContract Addresses:");
  console.log("  Staking Contract:", stakingAddress);
  console.log("  Governance Token:", governanceTokenAddress);

  // Get contract instances
  const staking = await hre.ethers.getContractAt("RWAStaking", stakingAddress);
  const governanceToken = await hre.ethers.getContractAt("RWAToken", governanceTokenAddress);

  // Check current pool count
  const currentPoolCount = await staking.getPoolCount();
  console.log("\nCurrent pool count:", currentPoolCount.toString());

  if (currentPoolCount > 0) {
    console.log("Pools already exist. Skipping creation.");
    console.log("\nExisting pools:");
    for (let i = 0; i < currentPoolCount; i++) {
      const pool = await staking.getPool(i);
      console.log(`  Pool ${i}:`, {
        stakingToken: pool.stakingToken,
        rewardToken: pool.rewardToken,
        rewardRate: hre.ethers.formatEther(pool.rewardRate) + " tokens/sec",
        totalStaked: hre.ethers.formatEther(pool.totalStaked),
        isActive: pool.isActive
      });
    }
    return;
  }

  // Get governance token details
  const tokenName = await governanceToken.name();
  const tokenSymbol = await governanceToken.symbol();
  const tokenBalance = await governanceToken.balanceOf(deployer.address);
  console.log(`\n${tokenName} (${tokenSymbol}) Balance: ${hre.ethers.formatEther(tokenBalance)}`);

  // Time settings
  const now = Math.floor(Date.now() / 1000);
  const oneMinute = 60;
  const oneHour = 3600;
  const oneDay = 86400;
  const oneWeek = oneDay * 7;
  const oneMonth = oneDay * 30;

  console.log("\n========================================");
  console.log("CREATING STAKING POOLS");
  console.log("========================================");

  // Pool 1: Governance Token Staking (stake RWAGT to earn RWAGT)
  // High APR pool with short lock period
  console.log("\n1. Creating High APR Pool (7-day lock)...");
  const pool1RewardRate = hre.ethers.parseEther("0.1"); // 0.1 tokens per second ≈ 8,640 per day
  const pool1Tx = await staking.createPool(
    governanceTokenAddress,    // stake RWAGT
    governanceTokenAddress,    // earn RWAGT
    pool1RewardRate,           // reward rate
    now + oneMinute,           // starts in 1 minute
    now + oneMonth,            // ends in 30 days
    hre.ethers.parseEther("10"),   // min 10 tokens to stake
    oneWeek                    // 7-day lock
  );
  await pool1Tx.wait();
  console.log("   Pool 0 created successfully!");

  // Pool 2: Medium APR Pool (14-day lock)
  console.log("\n2. Creating Medium APR Pool (14-day lock)...");
  const pool2RewardRate = hre.ethers.parseEther("0.05"); // 0.05 tokens per second
  const pool2Tx = await staking.createPool(
    governanceTokenAddress,
    governanceTokenAddress,
    pool2RewardRate,
    now + oneMinute,
    now + oneMonth * 2,        // ends in 60 days
    hre.ethers.parseEther("100"),  // min 100 tokens to stake
    oneWeek * 2                // 14-day lock
  );
  await pool2Tx.wait();
  console.log("   Pool 1 created successfully!");

  // Pool 3: Long-term Pool (30-day lock, lower rewards but more stable)
  console.log("\n3. Creating Long-term Pool (30-day lock)...");
  const pool3RewardRate = hre.ethers.parseEther("0.02"); // 0.02 tokens per second
  const pool3Tx = await staking.createPool(
    governanceTokenAddress,
    governanceTokenAddress,
    pool3RewardRate,
    now + oneMinute,
    now + oneMonth * 3,        // ends in 90 days
    hre.ethers.parseEther("50"),   // min 50 tokens to stake
    oneMonth                   // 30-day lock
  );
  await pool3Tx.wait();
  console.log("   Pool 2 created successfully!");

  // Fund the staking contract with reward tokens
  console.log("\n========================================");
  console.log("FUNDING POOLS WITH REWARDS");
  console.log("========================================");

  // Calculate needed rewards (rough estimate)
  // Pool 1: 0.1 * 30 days * 86400 = 259,200 tokens
  // Pool 2: 0.05 * 60 days * 86400 = 259,200 tokens
  // Pool 3: 0.02 * 90 days * 86400 = 155,520 tokens
  // Total: ~674,000 tokens

  const rewardsToFund = hre.ethers.parseEther("1000000"); // 1M tokens for rewards

  console.log(`\nApproving ${hre.ethers.formatEther(rewardsToFund)} tokens for staking contract...`);
  const approveTx = await governanceToken.approve(stakingAddress, rewardsToFund);
  await approveTx.wait();
  console.log("   Approved!");

  // Fund each pool
  const rewardPerPool = hre.ethers.parseEther("300000"); // 300k per pool

  for (let poolId = 0; poolId < 3; poolId++) {
    console.log(`\nFunding Pool ${poolId} with ${hre.ethers.formatEther(rewardPerPool)} tokens...`);
    const addRewardsTx = await staking.addRewards(poolId, rewardPerPool);
    await addRewardsTx.wait();
    console.log(`   Pool ${poolId} funded!`);
  }

  // Display final summary
  console.log("\n========================================");
  console.log("STAKING POOLS SUMMARY");
  console.log("========================================");

  const finalPoolCount = await staking.getPoolCount();
  for (let i = 0; i < finalPoolCount; i++) {
    const pool = await staking.getPool(i);
    const startDate = new Date(Number(pool.startTime) * 1000);
    const endDate = new Date(Number(pool.endTime) * 1000);
    const lockDays = Number(pool.lockDuration) / 86400;

    console.log(`\nPool ${i}:`);
    console.log(`  Staking Token: ${pool.stakingToken}`);
    console.log(`  Reward Token: ${pool.rewardToken}`);
    console.log(`  Reward Rate: ${hre.ethers.formatEther(pool.rewardRate)} tokens/second`);
    console.log(`  Min Stake: ${hre.ethers.formatEther(pool.minStakeAmount)} tokens`);
    console.log(`  Lock Period: ${lockDays} days`);
    console.log(`  Start Time: ${startDate.toISOString()}`);
    console.log(`  End Time: ${endDate.toISOString()}`);
    console.log(`  Active: ${pool.isActive}`);
  }

  // Output pool data for backend sync
  const poolsForBackend = [];
  for (let i = 0; i < finalPoolCount; i++) {
    const pool = await staking.getPool(i);
    poolsForBackend.push({
      poolId: i,
      stakingToken: pool.stakingToken,
      rewardToken: pool.rewardToken,
      rewardRate: pool.rewardRate.toString(),
      startTime: new Date(Number(pool.startTime) * 1000).toISOString(),
      endTime: new Date(Number(pool.endTime) * 1000).toISOString(),
      minStakeAmount: pool.minStakeAmount.toString(),
      lockDuration: Number(pool.lockDuration),
      isActive: pool.isActive
    });
  }

  fs.writeFileSync(
    "staking-pools.json",
    JSON.stringify(poolsForBackend, null, 2)
  );
  console.log("\n✅ Pool data saved to staking-pools.json");
  console.log("\nNext step: Run the sync script to add pools to backend database");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
