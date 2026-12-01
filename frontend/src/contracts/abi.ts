
export const FORENSIC_LEDGER_ADDRESS =
  "0x3d2a818c0415B818f81e7cE6B47650f022c94C17";

export const FORENSIC_LEDGER_ABI = [
  // Register evidence
  {
    type: "function",
    name: "addEvidence",
    stateMutability: "nonpayable",
    inputs: [
      { name: "evidenceId", type: "bytes32" },
      { name: "evidenceHash", type: "bytes32" },
      { name: "ipfsCID", type: "string" },
      { name: "caseNumber", type: "string" },
      { name: "description", type: "string" },
    ],
    outputs: [],
  },

  // Verify evidence
  {
    type: "function",
    name: "verifyEvidence",
    stateMutability: "view",
    inputs: [
      { name: "evidenceId", type: "bytes32" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },

  // Retrieve evidence
  {
    type: "function",
    name: "getEvidence",
    stateMutability: "view",
    inputs: [{ name: "evidenceId", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "hash", type: "bytes32" },
          { name: "ipfsCID", type: "string" },
          { name: "timestamp", type: "uint256" },
          { name: "uploader", type: "address" },
          { name: "currentCustodian", type: "address" },
          { name: "caseNumber", type: "string" },
          { name: "description", type: "string" },
        ],
      },
    ],
  },

  // Retrieve role identifiers
  {
    type: "function",
    name: "CUSTODIAN_ROLE",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "UPLOADER_ROLE",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },

  // Check permissions
  {
    type: "function",
    name: "hasRole",
    stateMutability: "view",
    inputs: [
      { name: "role", type: "bytes32" },
      { name: "account", type: "address" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },

  // Grant permissions
  {
    type: "function",
    name: "grantRole",
    stateMutability: "nonpayable",
    inputs: [
      { name: "role", type: "bytes32" },
      { name: "account", type: "address" },
    ],
    outputs: [],
  },

  // Transfer evidence custody
  {
    type: "function",
    name: "transferCustody",
    stateMutability: "nonpayable",
    inputs: [
      { name: "evidenceId", type: "bytes32" },
      { name: "newCustodian", type: "address" },
      { name: "note", type: "string" },
    ],
    outputs: [],
  },

  // Retrieve custody history
  {
    type: "function",
    name: "getCustodyHistory",
    stateMutability: "view",
    inputs: [{ name: "evidenceId", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple[]",
        components: [
          { name: "from", type: "address" },
          { name: "to", type: "address" },
          { name: "timestamp", type: "uint256" },
          { name: "note", type: "string" },
        ],
      },
    ],
  },

  // Retrieve all evidence IDs
  {
    type: "function",
    name: "getEvidenceIds",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32[]" }],
  },
] as const;