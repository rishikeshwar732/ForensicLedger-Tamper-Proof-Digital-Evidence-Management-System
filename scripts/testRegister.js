import hre from "hardhat";

async function main() {
  const contractAddress = "0x3d2a818c0415B818f81e7cE6B47650f022c94C17";
  const [signer] = await hre.ethers.getSigners();
  console.log("Using Wallet Address:", signer.address);

  const ForensicLedger = await hre.ethers.getContractFactory("ForensicLedger");
  const contract = ForensicLedger.attach(contractAddress);

  // Use a unique ID to avoid collision with any existing records
  const evidenceHash = "0x55abad18ccae0a3bd233543f2580d459533f357b1816867a771c864103c9153b";
  const evidenceId = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("doc-" + Date.now()));
  const metadataURI = "abstract_of_Forensic_Ledger_Doc";

  console.log("Generated Unique Evidence ID:", evidenceId);
  console.log("Testing call statically on Sepolia...");

  // 1. Check revert reason via staticCall
  await contract.addEvidence.staticCall(evidenceId, evidenceHash, metadataURI);
  console.log("Static call succeeded! No require/revert errors found.");

  // 2. Estimate gas dynamically
  const estimatedGas = await contract.addEvidence.estimateGas(evidenceId, evidenceHash, metadataURI);
  console.log("Estimated Gas needed:", estimatedGas.toString());

  // 3. Send transaction with a 20% gas buffer
  const gasLimit = (estimatedGas * 120n) / 100n;
  console.log("Submitting transaction with gas limit:", gasLimit.toString());

  const tx = await contract.addEvidence(evidenceId, evidenceHash, metadataURI, {
    gasLimit: gasLimit,
  });

  console.log("Transaction Hash:", tx.hash);
  console.log("Waiting for block confirmation...");
  const receipt = await tx.wait();
  console.log("SUCCESS! Confirmed in block:", receipt.blockNumber);
}

main().catch((error) => {
  console.error("\n--- REVERT DETAILS ---");
  console.error("Reason:", error.reason || error.data?.message || error.message);
  if (error.data) console.error("Raw Error Data:", error.data);
  process.exitCode = 1;
});