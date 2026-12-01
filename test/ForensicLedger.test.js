
import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;

describe("ForensicLedger Verification Suite", function () {
  let ledger;
  let admin;
  let investigator;
  let custodian2;

  const evidenceId = ethers.keccak256(
    ethers.toUtf8Bytes("CASE-2026-EVID-001")
  );

  const genuineFileHash = ethers.keccak256(
    ethers.toUtf8Bytes("Raw forensic payload")
  );

  const fakeFileHash = ethers.keccak256(
    ethers.toUtf8Bytes("Tampered file payload")
  );

  const ipfsCID = "QmZtmD2qtQgVPqqspqEBkdqL6g8s27ZZcvEzRnMbaMYkgZ";

  async function registerEvidence() {
    const tx = await ledger.addEvidence(
      evidenceId,
      genuineFileHash,
      ipfsCID,
      "FIR-902/2026",
      "Disk dump image"
    );

    await tx.wait();
  }

  beforeEach(async function () {
    [admin, investigator, custodian2] =
      await ethers.getSigners();

    const ForensicLedger =
      await ethers.getContractFactory("ForensicLedger");

    ledger = await ForensicLedger.deploy(admin.address);
    await ledger.waitForDeployment();
  });

  it("deploys, registers evidence, and verifies integrity", async function () {
    await registerEvidence();

    expect(
      await ledger.verifyEvidence(evidenceId, genuineFileHash)
    ).to.equal(true);

    expect(
      await ledger.verifyEvidence(evidenceId, fakeFileHash)
    ).to.equal(false);

    const evidence = await ledger.getEvidence(evidenceId);

    expect(evidence.hash).to.equal(genuineFileHash);
    expect(evidence.ipfsCID).to.equal(ipfsCID);
    expect(evidence.caseNumber).to.equal("FIR-902/2026");
    expect(evidence.description).to.equal("Disk dump image");
    expect(evidence.uploader).to.equal(admin.address);
    expect(evidence.currentCustodian).to.equal(admin.address);
  });

  it("rejects duplicate evidence IDs", async function () {
    await registerEvidence();

    await expect(
      ledger.addEvidence(
        evidenceId,
        fakeFileHash,
        ipfsCID,
        "FIR-903/2026",
        "Another disk image"
      )
    ).to.be.revertedWith("ForensicLedger: evidence exists");
  });

  it("rejects duplicate evidence hashes", async function () {
    await registerEvidence();

    const anotherEvidenceId = ethers.keccak256(
      ethers.toUtf8Bytes("CASE-2026-EVID-002")
    );

    await expect(
      ledger.addEvidence(
        anotherEvidenceId,
        genuineFileHash,
        ipfsCID,
        "FIR-904/2026",
        "Duplicate payload"
      )
    ).to.be.revertedWith("ForensicLedger: hash exists");
  });

  it("rejects registration by an unauthorized investigator", async function () {
    await expect(
      ledger.connect(investigator).addEvidence(
        evidenceId,
        genuineFileHash,
        ipfsCID,
        "FIR-902/2026",
        "Disk dump image"
      )
    ).to.be.reverted;
  });

  it("transfers custody and records the history", async function () {
    await registerEvidence();

    const custodianRole = await ledger.CUSTODIAN_ROLE();

    await ledger.grantRole(custodianRole, custodian2.address);

    await expect(
      ledger.transferCustody(
        evidenceId,
        custodian2.address,
        "Transferred for analysis"
      )
    )
      .to.emit(ledger, "CustodyTransferred")
      .withArgs(
        evidenceId,
        admin.address,
        custodian2.address,
        "Transferred for analysis",
        await ethers.provider.getBlock("latest").then(
          (block) => block.timestamp + 1
        )
      );

    const evidence = await ledger.getEvidence(evidenceId);

    expect(evidence.currentCustodian).to.equal(custodian2.address);

    const history = await ledger.getCustodyHistory(evidenceId);

    expect(history.length).to.equal(2);
    expect(history[0].from).to.equal(ethers.ZeroAddress);
    expect(history[0].to).to.equal(admin.address);
    expect(history[1].from).to.equal(admin.address);
    expect(history[1].to).to.equal(custodian2.address);
    expect(history[1].note).to.equal("Transferred for analysis");
  });

  it("rejects a transfer by someone who is not the current custodian", async function () {
    await registerEvidence();

    const custodianRole = await ledger.CUSTODIAN_ROLE();

    await ledger.grantRole(custodianRole, custodian2.address);

    await ledger.transferCustody(
      evidenceId,
      custodian2.address,
      "First transfer"
    );

    await expect(
      ledger.transferCustody(
        evidenceId,
        investigator.address,
        "Unauthorized transfer"
      )
    ).to.be.revertedWith("ForensicLedger: not current custodian");
  });

  it("rejects transfers to an address without CUSTODIAN_ROLE", async function () {
    await registerEvidence();

    await expect(
      ledger.transferCustody(
        evidenceId,
        investigator.address,
        "Invalid recipient"
      )
    ).to.be.revertedWith("ForensicLedger: custodian role required");
  });
});
