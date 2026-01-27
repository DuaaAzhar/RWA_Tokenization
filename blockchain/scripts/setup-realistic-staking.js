const hre = require("hardhat");
const fs = require("fs");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Setting up realistic staking pools with account:", deployer.address);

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

  // Deactivate existing pools
  console.log("\n========================================");
  console.log("DEACTIVATING OLD POOLS");
  console.log("========================================");

  for (let i = 0; i < currentPoolCount; i++) {
    console.log(`\nDeactivating Pool ${i}...`);
    const tx = await staking.updatePool(i, 0, false); // Set reward rate to 0 and isActive to false
    await tx.wait();
    console.log(`  Pool ${i} deactivated!`);
  }

  // Time settings
  const now = Math.floor(Date.now() / 1000);
  const oneMinute = 60;
  const oneDay = 86400;
  const oneWeek = oneDay * 7;
  const oneMonth = oneDay * 30;
  const secondsPerYear = 365 * 24 * 3600;

  // Calculate reward rates for target APRs
  // Formula: rewardRate = (targetAPR * expectedTotalStaked) / (secondsPerYear * 100)
  // Assuming expected total staked of 500,000 tokens per pool
  const expectedStake = hre.ethers.parseEther("500000"); // 500k tokens expected

  // APR targets: 5%, 10%, 15%
  const targetAPRs = [5, 10, 15];
  const lockPeriods = [oneWeek, oneWeek * 2, oneMonth]; // 7, 14, 30 days
  const minStakes = ["100", "500", "1000"]; // Min stake amounts
  const durations = [oneMonth * 2, oneMonth * 3, oneMonth * 6]; // Pool durations

  console.log("\n========================================");
  console.log("CREATING REALISTIC STAKING POOLS");
  console.log("========================================");

  const tokenBalance = await governanceToken.balanceOf(deployer.address);
  console.log(`\nDeployer token balance: ${hre.ethers.formatEther(tokenBalance)} RWAGT`);

  for (let i = 0; i < 3; i++) {
    const apr = targetAPRs[i];
    const lockPeriod = lockPeriods[i];
    const minStake = hre.ethers.parseEther(minStakes[i]);
    const duration = durations[i];

    // Calculate reward rate for target APR
    // rewardRate (per second) = (APR / 100) * expectedStake / secondsPerYear
    // In wei: rewardRate = (APR * expectedStake) / (100 * secondsPerYear)
    const rewardRatePerSecond = (BigInt(apr) * BigInt(expectedStake)) / (BigInt(100) * BigInt(secondsPerYear));

    console.log(`\n${i + 1}. Creating ${apr}% APR Pool (${lockPeriod / oneDay}-day lock)...`);
    console.log(`   Reward Rate: ${hre.ethers.formatEther(rewardRatePerSecond)} tokens/second`);
    console.log(`   Min Stake: ${minStakes[i]} tokens`);
    console.log(`   Duration: ${duration / oneDay} days`);

    const poolTx = await staking.createPool(
      governanceTokenAddress,    // stake RWAGT
      governanceTokenAddress,    // earn RWAGT
      rewardRatePerSecond,       // calculated reward rate
      now + oneMinute,           // starts in 1 minute
      now + duration,            // pool duration
      minStake,                  // minimum stake
      lockPeriod                 // lock period
    );
    await poolTx.wait();
    console.log(`   Pool created!`);
  }

  // Fund the pools with reward tokens
  console.log("\n========================================");
  console.log("FUNDING POOLS WITH REWARDS");
  console.log("========================================");

  // Calculate total rewards needed for each pool
  // Total rewards = rewardRate * poolDuration
  const newPoolCount = await staking.getPoolCount();
  let totalRewardsNeeded = BigInt(0);

  for (let i = Number(currentPoolCount); i < Number(newPoolCount); i++) {
    const pool = await staking.getPool(i);
    const poolDuration = BigInt(pool.endTime) - BigInt(pool.startTime);
    const poolRewards = BigInt(pool.rewardRate) * poolDuration;
    totalRewardsNeeded += poolRewards;
    console.log(`\nPool ${i} needs: ${hre.ethers.formatEther(poolRewards)} tokens for rewards`);
  }

  // Add 10% buffer
  const rewardsWithBuffer = (totalRewardsNeeded * BigInt(110)) / BigInt(100);
  console.log(`\nTotal rewards needed (with 10% buffer): ${hre.ethers.formatEther(rewardsWithBuffer)} tokens`);

  // Approve and fund
  console.log(`\nApproving tokens for staking contract...`);
  const approveTx = await governanceToken.approve(stakingAddress, rewardsWithBuffer);
  await approveTx.wait();
  console.log("   Approved!");

  // Fund each new pool
  for (let i = Number(currentPoolCount); i < Number(newPoolCount); i++) {
    const pool = await staking.getPool(i);
    const poolDuration = BigInt(pool.endTime) - BigInt(pool.startTime);
    const poolRewards = (BigInt(pool.rewardRate) * poolDuration * BigInt(110)) / BigInt(100); // With buffer

    console.log(`\nFunding Pool ${i} with ${hre.ethers.formatEther(poolRewards)} tokens...`);
    const addRewardsTx = await staking.addRewards(i, poolRewards);
    await addRewardsTx.wait();
    console.log(`   Pool ${i} funded!`);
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

    // Calculate actual APR for display (assuming 500k staked)
    const expectedAPR = (BigInt(pool.rewardRate) * BigInt(secondsPerYear) * BigInt(100)) / expectedStake;

    console.log(`\nPool ${i}:`);
    console.log(`  Status: ${pool.isActive ? 'ACTIVE' : 'INACTIVE'}`);
    console.log(`  Reward Rate: ${hre.ethers.formatEther(pool.rewardRate)} tokens/second`);
    console.log(`  Target APR: ~${expectedAPR.toString()}% (at 500k staked)`);
    console.log(`  Min Stake: ${hre.ethers.formatEther(pool.minStakeAmount)} tokens`);
    console.log(`  Lock Period: ${lockDays} days`);
    console.log(`  Start: ${startDate.toISOString()}`);
    console.log(`  End: ${endDate.toISOString()}`);
  }

  // Save pool data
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

  fs.writeFileSync("staking-pools.json", JSON.stringify(poolsForBackend, null, 2));
  console.log("\n✅ Pool data saved to staking-pools.json");
  console.log("\nNext step: Run the sync script to update backend database");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
