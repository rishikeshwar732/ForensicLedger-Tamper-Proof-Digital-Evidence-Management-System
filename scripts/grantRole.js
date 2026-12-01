import hre from "hardhat";

async function main() {
  const contractAddress = "0x3d2a818c0415B818f81e7cE6B47650f022c94C17";
  
  // Set to your funded wallet address
  const rawWallet = "0x8D808Fd6a7dB3E4669c3DedEc7061Cec35AA060c";
  const userWallet = hre.ethers.getAddress(rawWallet.toLowerCase());

  const ForensicLedger = await hre.ethers.getContractFactory("ForensicLedger");
  const contract = await ForensicLedger.attach(contractAddress);

  console.log("Granting investigator role to:", userWallet);

  let roleHash;
  try {
    roleHash = await contract.INVESTIGATOR_ROLE();
  } catch {
    roleHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("INVESTIGATOR_ROLE"));
  }

  const tx = await contract.grantRole(roleHash, userWallet);
  console.log("Transaction submitted, waiting for confirmation...");
  await tx.wait();
  console.log("Investigator role successfully granted! Tx Hash:", tx.hash);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});