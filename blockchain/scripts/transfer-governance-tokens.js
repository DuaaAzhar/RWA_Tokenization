const hre = require("hardhat");

/**
 * Script to transfer governance tokens to a specified address for testing
 *
 * Usage:
 *   npx hardhat run scripts/transfer-governance-tokens.js --network localhost
 *
 * Or with custom recipient:
 *   RECIPIENT=0x... npx hardhat run scripts/transfer-governance-tokens.js --network localhost
 */

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  // Get governance token address from deployments
  const fs = require("fs");
  let governanceTokenAddress;

  try {
    const deployments = JSON.parse(fs.readFileSync(`deployments-${hre.network.name}.json`));
    governanceTokenAddress = deployments.contracts.GovernanceToken;
  } catch (e) {
    console.error("Could not read deployments file. Please deploy contracts first.");
    process.exit(1);
  }

  console.log("=".repeat(50));
  console.log("GOVERNANCE TOKEN TRANSFER SCRIPT");
  console.log("=".repeat(50));
  console.log("Governance Token:", governanceTokenAddress);
  console.log("Deployer (sender):", deployer.address);

  // Get recipient from environment or use a default test account
  // Hardhat account #1: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8
  const recipient = process.env.RECIPIENT || "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
  console.log("Recipient:", recipient);

  // Amount to transfer (default: 500 tokens - enough to create proposals and vote)
  const amount = hre.ethers.parseEther(process.env.AMOUNT || "500");
  console.log("Amount:", hre.ethers.formatEther(amount), "RWAGT");
  console.log("=".repeat(50));

  // Get governance token contract
  const governanceToken = await hre.ethers.getContractAt(
    [
      "function name() view returns (string)",
      "function symbol() view returns (string)",
      "function balanceOf(address) view returns (uint256)",
      "function transfer(address, uint256) returns (bool)"
    ],
    governanceTokenAddress,
    deployer
  );

  // Check balances before
  const deployerBalanceBefore = await governanceToken.balanceOf(deployer.address);
  const recipientBalanceBefore = await governanceToken.balanceOf(recipient);

  console.log("\nBefore Transfer:");
  console.log("  Deployer balance:", hre.ethers.formatEther(deployerBalanceBefore), "RWAGT");
  console.log("  Recipient balance:", hre.ethers.formatEther(recipientBalanceBefore), "RWAGT");

  // Check if deployer has enough tokens
  if (deployerBalanceBefore < amount) {
    console.error("\nError: Deployer doesn't have enough tokens!");
    process.exit(1);
  }

  // Transfer tokens
  console.log("\nTransferring tokens...");
  const tx = await governanceToken.transfer(recipient, amount);
  await tx.wait();
  console.log("Transaction hash:", tx.hash);

  // Check balances after
  const deployerBalanceAfter = await governanceToken.balanceOf(deployer.address);
  const recipientBalanceAfter = await governanceToken.balanceOf(recipient);

  console.log("\nAfter Transfer:");
  console.log("  Deployer balance:", hre.ethers.formatEther(deployerBalanceAfter), "RWAGT");
  console.log("  Recipient balance:", hre.ethers.formatEther(recipientBalanceAfter), "RWAGT");

  console.log("\n" + "=".repeat(50));
  console.log("SUCCESS! Tokens transferred.");
  console.log("The recipient can now create proposals and vote.");
  console.log("=".repeat(50));

  // Print MetaMask import instructions
  console.log("\nTo use these tokens in MetaMask:");
  console.log("1. Open MetaMask and connect to localhost:8545");
  console.log("2. Click 'Import tokens'");
  console.log("3. Enter token address:", governanceTokenAddress);
  console.log("4. Symbol: RWAGT");
  console.log("5. Decimals: 18");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
