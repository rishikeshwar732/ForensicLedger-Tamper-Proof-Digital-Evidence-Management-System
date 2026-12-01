
"use client";

import { useState } from "react";
import {
useAccount,
  useConnect,
  useDisconnect,
  useWriteContract,
  useConfig,
  useSwitchChain,
} from "wagmi";
import { sepolia } from "wagmi/chains";
import { readContract } from "wagmi/actions";
import { injected } from "wagmi/connectors";
import { keccak256, toHex } from "viem";

import { computeSHA256 } from "@/lib/crypto";
import { uploadEvidenceToIPFS } from "@/lib/ipfs";
import {
  FORENSIC_LEDGER_ABI,
  FORENSIC_LEDGER_ADDRESS,
} from "@/contracts/abi";

import {
  ShieldCheck,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Search,
  Users,
  ArrowRightLeft,
  History,
} from "lucide-react";

const CUSTODIAN_B_ADDRESS =
  "0xD20EdfFae29c998cF631aD5dD3c21F64222F0dDd";

const inputClass =
  "w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500";

const buttonClass =
  "w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-lg font-semibold text-xs";

export default function Dashboard() {
  const config = useConfig();
  const { address, isConnected, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { writeContractAsync } = useWriteContract();

  // Registration state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [generatedHash, setGeneratedHash] = useState("");
  const [status, setStatus] = useState("");

  // Verification state
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verifyId, setVerifyId] = useState("");
  const [verifyHash, setVerifyHash] = useState("");
  const [verificationResult, setVerificationResult] =
    useState<boolean | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Custodian management state
  const [custodianAddress, setCustodianAddress] =
    useState(CUSTODIAN_B_ADDRESS);
  const [roleStatus, setRoleStatus] = useState("");
  const [isGranting, setIsGranting] = useState(false);

  // Custody transfer state
  const [transferEvidenceId, setTransferEvidenceId] = useState("");
  const [newCustodian, setNewCustodian] =
    useState(CUSTODIAN_B_ADDRESS);
  const [transferNote, setTransferNote] = useState(
    "Evidence transferred for forensic examination"
  );
  const [transferStatus, setTransferStatus] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  // Custody history state
  const [historyEvidenceId, setHistoryEvidenceId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<any[]>([]);
  const [historyStatus, setHistoryStatus] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [evidenceDetails, setEvidenceDetails] = useState<any | null>(null);
  const [evidenceStatus, setEvidenceStatus] = useState("");
  const [isLoadingEvidence, setIsLoadingEvidence] = useState(false);
  // Generate evidence hash
  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setStatus("Computing SHA-256...");

    try {
      const hash = await computeSHA256(file);
      setGeneratedHash(hash);
      setStatus("SHA-256 fingerprint generated successfully.");
    } catch (error) {
      setStatus("Could not calculate file hash.");
    }
  };

  // Select verification file
  const handleVerifyFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setVerifyFile(file);
    setVerificationResult(null);

    try {
      const hash = await computeSHA256(file);
      setVerifyHash(hash);
    } catch {
      setVerifyHash("");
    }
  };

  // Register evidence
  const handleRegister = async () => {
    if (!selectedFile || !generatedHash) {
      setStatus("Please select an evidence file first.");
      return;
    }

    if (!isConnected || !address) {
      setStatus("Please connect MetaMask first.");
      return;
    }

    if (!description.trim()) {
      setStatus("Please enter the case description.");
      return;
    }

    try {
      setStatus("Uploading evidence to IPFS...");

      const cid = await uploadEvidenceToIPFS(selectedFile);

      if (!cid) {
        throw new Error("IPFS did not return a CID.");
      }

      setStatus("Preparing blockchain transaction...");

      const uniqueEvidenceId = keccak256(
        toHex(`${generatedHash}-${Date.now()}`)
      );
      if (chainId !== sepolia.id) {
        setStatus("Switching MetaMask network to Sepolia (11155111)...");
        await switchChainAsync({ chainId: sepolia.id });
      }
      const tx = await writeContractAsync({
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "addEvidence",
        args: [
          uniqueEvidenceId,
          generatedHash as `0x${string}`,
          cid,
          "FL-CASE-001",
          description.trim(),
        ],
        chainId: sepolia.id,
      });

      setVerifyId(uniqueEvidenceId);
      setTransferEvidenceId(uniqueEvidenceId);
      setHistoryEvidenceId(uniqueEvidenceId);

      setStatus(
        `Registration submitted! Evidence ID: ${uniqueEvidenceId}. Transaction: ${tx}`
      );
    } catch (err: unknown) {
      console.error("Registration error:", err);
      setStatus(
        `Registration failed: ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
    }
  };

  // Verify evidence integrity
  const handleCheckIntegrity = async () => {
    if (!verifyHash || !verifyId) return;

    setIsVerifying(true);
    setVerificationResult(null);

    try {
      const result = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "verifyEvidence",
        args: [
          verifyId as `0x${string}`,
          verifyHash as `0x${string}`,
        ],
      });

      setVerificationResult(Boolean(result));
    } catch (error) {
      console.error("Verification error:", error);
      setVerificationResult(false);
    } finally {
      setIsVerifying(false);
    }
  };

  // Check whether a wallet has CUSTODIAN_ROLE
  const handleCheckRole = async () => {
    if (!custodianAddress.trim()) {
      setRoleStatus("Enter a wallet address.");
      return;
    }

    try {
      setRoleStatus("Checking permission...");

      const role = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "CUSTODIAN_ROLE",
      });

      const result = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "hasRole",
        args: [role, custodianAddress as `0x${string}`],
      });

      setRoleStatus(
        result
          ? "AUTHORIZED: This wallet has CUSTODIAN_ROLE."
          : "NOT AUTHORIZED: This wallet has no CUSTODIAN_ROLE."
      );
    } catch (error) {
      console.error(error);
      setRoleStatus(
        error instanceof Error ? error.message : "Permission check failed."
      );
    }
  };

  // Grant CUSTODIAN_ROLE (admin only)
  const handleGrantRole = async () => {
    if (!isConnected || !address) {
      setRoleStatus("Connect the admin wallet first.");
      return;
    }

    if (!custodianAddress.trim()) {
      setRoleStatus("Enter the recipient wallet address.");
      return;
    }

    setIsGranting(true);

    try {
      setRoleStatus("Retrieving CUSTODIAN_ROLE...");

      const role = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "CUSTODIAN_ROLE",
      });

      setRoleStatus("Waiting for admin authorization...");

      const tx = await writeContractAsync({
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "grantRole",
        args: [role, custodianAddress as `0x${string}`],
      });

      setRoleStatus(`Permission transaction submitted: ${tx}`);
    } catch (error) {
      console.error(error);
      setRoleStatus(
        error instanceof Error ? error.message : "Role assignment failed."
      );
    } finally {
      setIsGranting(false);
    }
  };

  // Transfer evidence custody
  const handleTransferCustody = async () => {
    if (!isConnected || !address) {
      setTransferStatus("Connect MetaMask first.");
      return;
    }

    if (
      !/^0x[0-9a-fA-F]{64}$/.test(transferEvidenceId)
    ) {
      setTransferStatus("Enter a valid 32-byte Evidence ID.");
      return;
    }

    if (!/^0x[0-9a-fA-F]{40}$/.test(newCustodian)) {
      setTransferStatus("Enter a valid recipient wallet address.");
      return;
    }

    if (!transferNote.trim()) {
      setTransferStatus("Enter a transfer note.");
      return;
    }

    setIsTransferring(true);

    try {
      setTransferStatus("Checking recipient authorization...");

      const role = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "CUSTODIAN_ROLE",
      });

      const authorized = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "hasRole",
        args: [role, newCustodian as `0x${string}`],
      });

      if (!authorized) {
        throw new Error(
          "Recipient does not have CUSTODIAN_ROLE."
        );
      }

      setTransferStatus("Submitting custody transfer...");

      const tx = await writeContractAsync({
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "transferCustody",
        args: [
          transferEvidenceId as `0x${string}`,
          newCustodian as `0x${string}`,
          transferNote.trim(),
        ],
      });

      setTransferStatus(`Transfer submitted: ${tx}`);
      setHistoryEvidenceId(transferEvidenceId);
    } catch (error) {
      console.error(error);
      setTransferStatus(
        error instanceof Error ? error.message : "Transfer failed."
      );
    } finally {
      setIsTransferring(false);
    }
  };

  // Retrieve custody history
  const handleGetHistory = async () => {
    if (
      !/^0x[0-9a-fA-F]{64}$/.test(historyEvidenceId)
    ) {
      setHistoryStatus("Enter a valid 32-byte Evidence ID.");
      return;
    }

    setIsLoadingHistory(true);
    setHistoryStatus("");
    setHistoryRecords([]);

    try {
      const result = await readContract(config, {
        address: FORENSIC_LEDGER_ADDRESS,
        abi: FORENSIC_LEDGER_ABI,
        functionName: "getCustodyHistory",
        args: [historyEvidenceId as `0x${string}`],
      });

      setHistoryRecords(
        Array.from(result as readonly any[])
      );

      setHistoryStatus("Custody history retrieved successfully.");
    } catch (error) {
      console.error(error);
      setHistoryStatus(
        error instanceof Error
          ? error.message
          : "Could not retrieve custody history."
      );
    } finally {
      setIsLoadingHistory(false);
    }
  };


const handleGetEvidence = async () => {
  if (!/^0x[0-9a-fA-F]{64}$/.test(verifyId)) {
    setEvidenceStatus("Enter a valid 32-byte Evidence ID.");
    return;
  }

  setIsLoadingEvidence(true);
  setEvidenceDetails(null);
  setEvidenceStatus("");

  try {
    const result = await readContract(config, {
      address: FORENSIC_LEDGER_ADDRESS,
      abi: FORENSIC_LEDGER_ABI,
      functionName: "getEvidence",
      args: [verifyId as `0x${string}`],
    });

    setEvidenceDetails(result);
    setEvidenceStatus("Evidence details retrieved successfully.");
  } catch (error) {
    console.error(error);
    setEvidenceStatus(
      error instanceof Error
        ? error.message
        : "Could not retrieve evidence details."
    );
  } finally {
    setIsLoadingEvidence(false);
  }
};


  return (
    <main className="max-w-6xl mx-auto p-6 md:p-8 space-y-8 text-white">

      {/* HEADER */}
      <header className="flex flex-col md:flex-row justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-blue-400 flex items-center gap-2">
            <ShieldCheck className="w-8 h-8" />
            ForensicLedger Portal
          </h1>
          <p className="text-slate-400 text-xs font-mono mt-2 break-all">
            Contract: {FORENSIC_LEDGER_ADDRESS}
          </p>
          <p className="text-slate-500 text-xs mt-1">
            Ethereum Sepolia Testnet
          </p>
          <p className="text-xs mt-1 font-mono text-emerald-400">
            Connected Chain ID: {isConnected ? chainId : "Not connected"}
          </p>
        </div>

        {isConnected ? (
          <button
            onClick={() => disconnect()}
            className="px-4 py-2 bg-red-600/20 text-red-400 border border-red-500/30 rounded-lg text-xs"
          >
            {address?.slice(0, 6)}...{address?.slice(-4)} (Disconnect)
          </button>
        ) : (
          <button
            onClick={() => connect({ connector: injected() })}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold"
          >
            Connect MetaMask
          </button>
        )}
      </header>

      {/* REGISTRATION AND VERIFICATION */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* REGISTER EVIDENCE */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-400" />
            Register New Digital Evidence
          </h2>

          <label className="block text-xs text-slate-400">
            Select Evidence File
          </label>
          <input
            type="file"
            onChange={handleFileChange}
            className="w-full text-xs text-slate-400"
          />

          <label className="block text-xs text-slate-400">
            Case Description
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter case description"
            className={inputClass}
          />

          {generatedHash && (
            <div className="bg-slate-950 p-3 rounded-lg">
              <p className="text-xs text-emerald-400">
                SHA-256 Generated
              </p>
              <p className="text-[10px] break-all font-mono text-slate-300">
                {generatedHash}
              </p>
            </div>
          )}

          <button
            onClick={handleRegister}
            disabled={!isConnected || !selectedFile}
            className={buttonClass}
          >
            <FileText className="inline w-4 h-4 mr-2" />
            Sign & Commit to Sepolia
          </button>

          {status && (
            <p className="text-xs text-slate-400 break-all">
              {status}
            </p>
          )}
        </section>

        {/* VERIFY EVIDENCE */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-semibold flex items-center gap-2">
            <Search className="w-5 h-5 text-emerald-400" />
            Audit & Verify Evidence
          </h2>

          <label className="block text-xs text-slate-400">
            Evidence ID
          </label>
          <input
            value={verifyId}
            onChange={(e) => setVerifyId(e.target.value)}
            placeholder="0x..."
            className={inputClass}
          />

          <label className="block text-xs text-slate-400">
            Select File to Verify
          </label>
          <input
            type="file"
            onChange={handleVerifyFileChange}
            className="w-full text-xs text-slate-400"
          />

          {verifyHash && (
            <p className="text-[10px] break-all text-slate-400 font-mono">
              SHA-256: {verifyHash}
            </p>
          )}

          <button
            onClick={handleCheckIntegrity}
            disabled={!verifyFile || !verifyId || isVerifying}
            className={buttonClass}
          >
            {isVerifying ? "Verifying..." : "Verify Evidence Integrity"}
          </button>

          {verificationResult !== null && (
            <div className={`p-3 rounded-lg text-xs ${
              verificationResult
                ? "bg-emerald-950 text-emerald-300"
                : "bg-red-950 text-red-300"
            }`}>
              {verificationResult
                ? "INTEGRITY VERIFIED: Hashes match."
                : "TAMPER ALERT: Hash mismatch or evidence not found."}
            </div>
          )}
        
        <button
          onClick={handleGetEvidence}
          disabled={!verifyId || isLoadingEvidence}
          className="w-full py-2.5 bg-cyan-700 hover:bg-cyan-600 text-white rounded-lg font-semibold text-xs"
        >
          {isLoadingEvidence ? "Loading..." : "Get Evidence Details"}
        </button>

        {evidenceStatus && (
          <p className="text-xs text-slate-300 break-all">
            {evidenceStatus}
          </p>
        )}

        {evidenceDetails && (() => {
          const d = evidenceDetails as any;

          return (
            <div className="bg-slate-950 border border-slate-700 rounded-lg p-4 space-y-2 text-xs">
              <h3 className="text-cyan-400 font-semibold">
                On-chain Evidence Details
              </h3>
              <p className="break-all"><strong>Evidence ID:</strong> {verifyId}</p>
              <p className="break-all"><strong>SHA-256:</strong> {d.hash ?? d[0]}</p>
              <p className="break-all"><strong>IPFS CID:</strong> {d.ipfsCID ?? d[1]}</p>
              <p><strong>Timestamp:</strong> {new Date(Number(d.timestamp ?? d[2]) * 1000).toLocaleString()}</p>
              <p className="break-all"><strong>Uploader:</strong> {d.uploader ?? d[3]}</p>
              <p className="break-all"><strong>Current Custodian:</strong> {d.currentCustodian ?? d[4]}</p>
              <p><strong>Case Number:</strong> {d.caseNumber ?? d[5]}</p>
              <p><strong>Description:</strong> {d.description ?? d[6]}</p>
            </div>
          );
        })()}

        </section>
      </div>
      {/* CUSTODIAN MANAGEMENT */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Users className="w-5 h-5 text-purple-400" />
          Custodian Management
        </h2>

        <p className="text-xs text-slate-400">
          Admin can authorize wallets to receive and transfer forensic evidence.
        </p>

        <label className="block text-xs text-slate-400">
          Custodian Wallet Address
        </label>

        <input
          value={custodianAddress}
          onChange={(e) => setCustodianAddress(e.target.value)}
          placeholder="0x..."
          className={inputClass}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={handleGrantRole}
            disabled={!isConnected || isGranting}
            className={buttonClass}
          >
            {isGranting ? "Submitting..." : "Grant Custodian Role"}
          </button>

          <button
            onClick={handleCheckRole}
            disabled={!isConnected}
            className="w-full py-2.5 bg-purple-700 hover:bg-purple-600 rounded-lg text-xs font-semibold"
          >
            Check Custodian Permission
          </button>
        </div>

        {roleStatus && (
          <p className="text-xs text-slate-300 break-all">
            {roleStatus}
          </p>
        )}
      </section>

      {/* CUSTODY TRANSFER */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-orange-400" />
          Transfer Evidence Custody
        </h2>

        <label className="block text-xs text-slate-400">
          Evidence ID
        </label>

        <input
          value={transferEvidenceId}
          onChange={(e) => setTransferEvidenceId(e.target.value)}
          placeholder="Enter Evidence ID"
          className={inputClass}
        />

        <label className="block text-xs text-slate-400">
          New Custodian Wallet
        </label>

        <input
          value={newCustodian}
          onChange={(e) => setNewCustodian(e.target.value)}
          placeholder="0x..."
          className={inputClass}
        />

        <label className="block text-xs text-slate-400">
          Transfer Note
        </label>

        <input
          value={transferNote}
          onChange={(e) => setTransferNote(e.target.value)}
          className={inputClass}
        />

        <button
          onClick={handleTransferCustody}
          disabled={!isConnected || isTransferring}
          className={buttonClass}
        >
          {isTransferring ? "Processing Transfer..." : "Transfer Evidence"}
        </button>

        {transferStatus && (
          <p className="text-xs text-slate-300 break-all">
            {transferStatus}
          </p>
        )}
      </section>

      {/* CUSTODY HISTORY */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-400" />
          Evidence Custody History
        </h2>

        <label className="block text-xs text-slate-400">
          Evidence ID
        </label>

        <input
          value={historyEvidenceId}
          onChange={(e) => setHistoryEvidenceId(e.target.value)}
          placeholder="Enter Evidence ID"
          className={inputClass}
        />

        <button
          onClick={handleGetHistory}
          disabled={isLoadingHistory}
          className={buttonClass}
        >
          {isLoadingHistory ? "Loading History..." : "View Custody History"}
        </button>

        {historyStatus && (
          <p className="text-xs text-slate-300 break-all">
            {historyStatus}
          </p>
        )}

        {historyRecords.length > 0 && (
          <div className="space-y-3">
            {historyRecords.map((record, index) => {
              const from = record.from ?? record[0];
              const to = record.to ?? record[1];
              const timestamp = record.timestamp ?? record[2];
              const note = record.note ?? record[3];

              return (
                <div
                  key={index}
                  className="border border-slate-700 bg-slate-950 rounded-lg p-4 space-y-2"
                >
                  <p className="text-sm font-semibold text-cyan-400">
                    Custody Record #{index + 1}
                  </p>

                  <p className="text-xs text-slate-400 break-all">
                    <strong>From:</strong> {from}
                  </p>

                  <p className="text-xs text-slate-400 break-all">
                    <strong>To:</strong> {to}
                  </p>

                  <p className="text-xs text-slate-400">
                    <strong>Timestamp:</strong>{" "}
                    {new Date(Number(timestamp) * 1000).toLocaleString()}
                  </p>

                  <p className="text-xs text-slate-300">
                    <strong>Note:</strong> {note}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
        ForensicLedger — Blockchain-Based Digital Forensic Evidence Management
        <br />
        Ethereum Sepolia Testnet | IPFS | SHA-256
      </footer>
    </main>
  );
}
