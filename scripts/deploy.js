import hre from "hardhat";
const { ethers } = hre;

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying ForensicLedger with account:", deployer.address);

  const ForensicLedger = await ethers.getContractFactory("ForensicLedger");
  const ledger = await ForensicLedger.deploy(deployer.address);
  await ledger.waitForDeployment();

  const deployedAddress = await ledger.getAddress();
  console.log("✅ ForensicLedger successfully deployed to:", deployedAddress);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});