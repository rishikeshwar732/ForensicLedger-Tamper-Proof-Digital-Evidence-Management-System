"use client";

import { useState } from "react";
import { useAccount, useConnect, useDisconnect, useWriteContract, useConfig } from "wagmi";
import { readContract } from "wagmi/actions";
import { injected } from "wagmi/connectors";
import { keccak256, toHex } from "viem";
import { computeSHA256 } from "@/lib/crypto";
import { uploadEvidenceToIPFS } from "@/lib/ipfs";
import { FORENSIC_LEDGER_ABI, FORENSIC_LEDGER_ADDRESS } from "@/contracts/abi";
import { ShieldCheck, Upload, FileText, CheckCircle2, AlertCircle, ShieldAlert, Search } from "lucide-react";

export default function Dashboard() {
  const config = useConfig();
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();

  // Registration State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [generatedHash, setGeneratedHash] = useState<string>("");
  const [status, setStatus] = useState<string>("");

  // Verification State
  const [verifyFile, setVerifyFile] = useState<File | null>(null);
  const [verifyId, setVerifyId] = useState<string>("");
  const [verifyHash, setVerifyHash] = useState<string>("");
  const [verificationResult, setVerificationResult] = useState<boolean | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const { writeContractAsync } = useWriteContract();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setStatus("Computing local client-side SHA-256...");
      const hash = await computeSHA256(file);
      setGeneratedHash(hash);
      setStatus("SHA-256 fingerprint generated locally.");
    }
  };

  const handleVerifyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setVerifyFile(file);
      const hash = await computeSHA256(file);
      setVerifyHash(hash);
      setVerificationResult(null);
    }
  };

  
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
        gas: BigInt(600000),
      });

      setVerifyId(uniqueEvidenceId);

      setStatus(
        `Transaction submitted! Evidence ID: ${uniqueEvidenceId}. Transaction: ${tx}`
      );
    } catch (err: unknown) {
      console.error("Registration error:", err);

      const message =
        err instanceof Error ? err.message : "Unknown error";

      setStatus(`Registration failed: ${message}`);
    }
  };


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
    } catch (error: any) {
      console.error("Verification error:", error);
      setVerificationResult(false);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto p-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-blue-400 flex items-center gap-2">
            <ShieldCheck className="w-8 h-8 text-blue-500" />
            ForensicLedger Portal
          </h1>
          <p className="text-slate-400 text-xs font-mono mt-1">Contract: {FORENSIC_LEDGER_ADDRESS}</p>
        </div>

        {isConnected ? (
          <button
            onClick={() => disconnect()}
            className="px-4 py-2 bg-red-600/20 text-red-400 border border-red-500/30 rounded-lg text-xs font-mono"
          >
            {address?.slice(0, 6)}...{address?.slice(-4)} (Disconnect)
          </button>
        ) : (
          <button
            onClick={() => connect({ connector: injected() })}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-semibold transition"
          >
            Connect MetaMask
          </button>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Panel 1: Register Evidence */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold flex items-center gap-2 text-white">
            <Upload className="w-5 h-5 text-blue-400" />
            Register New Digital Evidence
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Select Evidence File:</label>
              <input
                type="file"
                onChange={handleFileChange}
                className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-blue-600/20 file:text-blue-400 hover:file:bg-blue-600/30 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Case Description / Metadata:</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Unauthorized root access dump"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {generatedHash && (
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1">
                <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Client-Side SHA-256 Calculated:
                </p>
                <p className="font-mono text-[10px] break-all text-slate-300">{generatedHash}</p>
              </div>
            )}

            <button
              onClick={handleRegister}
              disabled={!isConnected || !selectedFile}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg font-semibold transition text-xs flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              Sign & Commit to Sepolia Testnet
            </button>

            {status && (
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                <span>{status}</span>
              </p>
            )}
          </div>
        </div>

        {/* Panel 2: Verify Evidence */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold flex items-center gap-2 text-white">
            <Search className="w-5 h-5 text-emerald-400" />
            Audit & Verify Chain-of-Custody
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Evidence ID on Sepolia (Hex Hash):</label>
              <input
                type="text"
                value={verifyId}
                onChange={(e) => {
                  setVerifyId(e.target.value);
                  setVerificationResult(null);
                }}
                placeholder="0x..."
                className="w-full font-mono bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Select File to Audit Against Blockchain:</label>
              <input
                type="file"
                onChange={handleVerifyFileChange}
                className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-emerald-600/20 file:text-emerald-400 hover:file:bg-emerald-600/30 cursor-pointer"
              />
            </div>

            {verifyHash && (
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1">
                <p className="text-[11px] text-slate-400 font-semibold">Calculated Audit Hash:</p>
                <p className="font-mono text-[10px] break-all text-slate-300">{verifyHash}</p>
              </div>
            )}

            <button
              onClick={handleCheckIntegrity}
              disabled={!verifyFile || !verifyId || isVerifying}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg font-semibold transition text-xs flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              {isVerifying ? "Querying Sepolia..." : "Verify Evidence Integrity"}
            </button>

            {verificationResult !== null && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  verificationResult
                    ? "bg-emerald-950/40 border-emerald-500/50 text-emerald-300"
                    : "bg-red-950/40 border-red-500/50 text-red-300"
                }`}
              >
                {verificationResult ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">INTEGRITY VERIFIED</p>
                      <p className="text-[11px] text-emerald-400/80">
                        The local file hash matches the immutable Sepolia blockchain record exactly. No tampering detected.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">TAMPER ALERT</p>
                      <p className="text-[11px] text-red-400/80">
                        Hash mismatch! The file content has been altered or the Evidence ID does not exist.
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}