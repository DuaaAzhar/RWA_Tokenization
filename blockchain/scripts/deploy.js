const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Deploy KYC Registry
  console.log("\n1. Deploying KYC Registry...");
  const KYCRegistry = await hre.ethers.getContractFactory("KYCRegistry");
  const kycRegistry = await KYCRegistry.deploy(deployer.address);
  await kycRegistry.waitForDeployment();
  const kycRegistryAddress = await kycRegistry.getAddress();
  console.log("KYC Registry deployed to:", kycRegistryAddress);

  // Deploy RWA Factory
  console.log("\n2. Deploying RWA Factory...");
  const RWAFactory = await hre.ethers.getContractFactory("RWAFactory");
  const rwaFactory = await RWAFactory.deploy(
    deployer.address,
    kycRegistryAddress,
    deployer.address // Treasury
  );
  await rwaFactory.waitForDeployment();
  const rwaFactoryAddress = await rwaFactory.getAddress();
  console.log("RWA Factory deployed to:", rwaFactoryAddress);

  // Deploy RWA Marketplace
  console.log("\n3. Deploying RWA Marketplace...");
  const RWAMarketplace = await hre.ethers.getContractFactory("RWAMarketplace");
  const marketplace = await RWAMarketplace.deploy(
    deployer.address,
    deployer.address, // Fee recipient
    rwaFactoryAddress
  );
  await marketplace.waitForDeployment();
  const marketplaceAddress = await marketplace.getAddress();
  console.log("RWA Marketplace deployed to:", marketplaceAddress);

  // Deploy RWA Staking
  console.log("\n4. Deploying RWA Staking...");
  const RWAStaking = await hre.ethers.getContractFactory("RWAStaking");
  const staking = await RWAStaking.deploy(deployer.address);
  await staking.waitForDeployment();
  const stakingAddress = await staking.getAddress();
  console.log("RWA Staking deployed to:", stakingAddress);

  // Create a sample RWA Token for Governance
  console.log("\n5. Creating Governance Token...");
  const tx = await rwaFactory.createAsset(
    "RWA Governance Token",
    "RWAGT",
    5, // Other type
    hre.ethers.parseEther("10000000"), // 10M value
    hre.ethers.parseEther("10000000"), // 10M supply
    "ipfs://governance-token-docs",
    0, // No yield
    { value: hre.ethers.parseEther("0.01") }
  );
  const receipt = await tx.wait();

  // Get the created token address from events
  const assetCreatedEvent = receipt.logs.find(
    log => log.fragment && log.fragment.name === 'AssetCreated'
  );
  const governanceTokenAddress = assetCreatedEvent ? assetCreatedEvent.args[1] : null;
  console.log("Governance Token deployed to:", governanceTokenAddress);

  // Deploy RWA Governance
  console.log("\n6. Deploying RWA Governance...");
  const RWAGovernance = await hre.ethers.getContractFactory("RWAGovernance");
  const governance = await RWAGovernance.deploy(
    governanceTokenAddress,
    hre.ethers.parseEther("100"), // 100 tokens to create proposal
    hre.ethers.parseEther("1000"), // 1000 tokens quorum
    deployer.address
  );
  await governance.waitForDeployment();
  const governanceAddress = await governance.getAddress();
  console.log("RWA Governance deployed to:", governanceAddress);

  // Update factory with marketplace address
  console.log("\n7. Configuring contracts...");
  await rwaFactory.setMarketplace(marketplaceAddress);
  console.log("Factory updated with marketplace address");

  // Summary
  console.log("\n========================================");
  console.log("DEPLOYMENT SUMMARY");
  console.log("========================================");
  console.log("KYC Registry:", kycRegistryAddress);
  console.log("RWA Factory:", rwaFactoryAddress);
  console.log("RWA Marketplace:", marketplaceAddress);
  console.log("RWA Staking:", stakingAddress);
  console.log("Governance Token:", governanceTokenAddress);
  console.log("RWA Governance:", governanceAddress);
  console.log("========================================");

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      KYCRegistry: kycRegistryAddress,
      RWAFactory: rwaFactoryAddress,
      RWAMarketplace: marketplaceAddress,
      RWAStaking: stakingAddress,
      GovernanceToken: governanceTokenAddress,
      RWAGovernance: governanceAddress,
    }
  };

  const fs = require("fs");
  fs.writeFileSync(
    `deployments-${hre.network.name}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log(`\nDeployment info saved to deployments-${hre.network.name}.json`);

  // Verify contracts on Etherscan (if not localhost)
  if (hre.network.name !== "localhost" && hre.network.name !== "hardhat") {
    console.log("\nVerifying contracts on Etherscan...");

    try {
      await hre.run("verify:verify", {
        address: kycRegistryAddress,
        constructorArguments: [deployer.address],
      });
      console.log("KYC Registry verified");
    } catch (e) {
      console.log("KYC Registry verification failed:", e.message);
    }

    try {
      await hre.run("verify:verify", {
        address: rwaFactoryAddress,
        constructorArguments: [deployer.address, kycRegistryAddress, deployer.address],
      });
      console.log("RWA Factory verified");
    } catch (e) {
      console.log("RWA Factory verification failed:", e.message);
    }

    try {
      await hre.run("verify:verify", {
        address: marketplaceAddress,
        constructorArguments: [deployer.address, deployer.address, rwaFactoryAddress],
      });
      console.log("RWA Marketplace verified");
    } catch (e) {
      console.log("RWA Marketplace verification failed:", e.message);
    }

    try {
      await hre.run("verify:verify", {
        address: stakingAddress,
        constructorArguments: [deployer.address],
      });
      console.log("RWA Staking verified");
    } catch (e) {
      console.log("RWA Staking verification failed:", e.message);
    }

    try {
      await hre.run("verify:verify", {
        address: governanceAddress,
        constructorArguments: [
          governanceTokenAddress,
          hre.ethers.parseEther("100"),
          hre.ethers.parseEther("1000"),
          deployer.address
        ],
      });
      console.log("RWA Governance verified");
    } catch (e) {
      console.log("RWA Governance verification failed:", e.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
