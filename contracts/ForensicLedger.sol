// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

contract ForensicLedger is AccessControl {
    bytes32 public constant UPLOADER_ROLE = keccak256("UPLOADER_ROLE");
    bytes32 public constant CUSTODIAN_ROLE = keccak256("CUSTODIAN_ROLE");

    struct Evidence {
        bytes32 hash;
        string ipfsCID;
        uint256 timestamp;
        address uploader;
        address currentCustodian;
        string caseNumber;
        string description;
    }
    struct CustodyRecord {
        address from;
        address to;
        uint256 timestamp;
        string note;
    }

    mapping(bytes32 => Evidence) private _evidence;
    mapping(bytes32 => bytes32) private _evidenceIdByHash;
    mapping(bytes32 => CustodyRecord[]) private _custodyHistory;
    bytes32[] private _evidenceIds;

    event EvidenceAdded(bytes32 indexed evidenceId, bytes32 indexed hash, string ipfsCID, address indexed uploader, uint256 timestamp);
    event CustodyTransferred(bytes32 indexed evidenceId, address indexed from, address indexed to, string note, uint256 timestamp);

    constructor(address admin) {
        require(admin != address(0), "ForensicLedger: zero admin");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(UPLOADER_ROLE, admin);
        _grantRole(CUSTODIAN_ROLE, admin);
    }

    function addEvidence(bytes32 evidenceId, bytes32 evidenceHash, string calldata ipfsCID) external onlyRole(UPLOADER_ROLE) {
        _addEvidence(evidenceId, evidenceHash, ipfsCID, "", "");
    }

    function addEvidence(bytes32 evidenceId, bytes32 evidenceHash, string calldata ipfsCID, string calldata caseNumber, string calldata description) external onlyRole(UPLOADER_ROLE) {
        _addEvidence(evidenceId, evidenceHash, ipfsCID, caseNumber, description);
    }

    function _addEvidence(
        bytes32 evidenceId,
        bytes32 evidenceHash,
        string memory ipfsCID,
        string memory caseNumber,
        string memory description
    ) private {
        require(evidenceId != bytes32(0), "ForensicLedger: zero ID");
        require(evidenceHash != bytes32(0), "ForensicLedger: zero hash");
        require(_evidence[evidenceId].timestamp == 0, "ForensicLedger: evidence exists");
        require(_evidenceIdByHash[evidenceHash] == bytes32(0), "ForensicLedger: hash exists");

        _evidence[evidenceId] = Evidence(evidenceHash, ipfsCID, block.timestamp, msg.sender, msg.sender, caseNumber, description);
        _evidenceIdByHash[evidenceHash] = evidenceId;
        _evidenceIds.push(evidenceId);
        _custodyHistory[evidenceId].push(CustodyRecord(address(0), msg.sender, block.timestamp, "Evidence registered"));
        emit EvidenceAdded(evidenceId, evidenceHash, ipfsCID, msg.sender, block.timestamp);
    }

    function transferCustody(bytes32 evidenceId, address newCustodian, string calldata note) external onlyRole(CUSTODIAN_ROLE) {
        Evidence storage item = _evidence[evidenceId];
        require(item.timestamp != 0, "ForensicLedger: evidence not found");
        require(item.currentCustodian == msg.sender, "ForensicLedger: not current custodian");
        require(newCustodian != address(0), "ForensicLedger: zero custodian");
        require(hasRole(CUSTODIAN_ROLE, newCustodian), "ForensicLedger: custodian role required");
        
        address previousCustodian = item.currentCustodian;
        item.currentCustodian = newCustodian;
        _custodyHistory[evidenceId].push(CustodyRecord(previousCustodian, newCustodian, block.timestamp, note));
        emit CustodyTransferred(evidenceId, previousCustodian, newCustodian, note, block.timestamp);
    }

    function getEvidence(bytes32 evidenceId) external view returns (Evidence memory) {
        Evidence memory item = _evidence[evidenceId];
        require(item.timestamp != 0, "ForensicLedger: evidence not found");
        return item;
    }

    function verifyEvidence(bytes32 evidenceId, bytes32 evidenceHash) external view returns (bool) {
        return _evidence[evidenceId].timestamp != 0 && _evidence[evidenceId].hash == evidenceHash;
    }

    function getEvidenceIds() external view returns (bytes32[] memory) { 
        return _evidenceIds; 
    }

    function getCustodyHistory(bytes32 evidenceId) external view returns (CustodyRecord[] memory) {
        require(_evidence[evidenceId].timestamp != 0, "ForensicLedger: evidence not found");
        return _custodyHistory[evidenceId];
    }
}