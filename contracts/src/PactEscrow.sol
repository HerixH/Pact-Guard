// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title PactEscrow
/// @notice Milestone escrow for one ERC-20 (Base Sepolia USDC in production).
///         The client funds every milestone up front. Only the client can release
///         a submitted milestone. A dispute freezes that milestone. The freelancer
///         can resubmit evidence while the dispute window is open. If nobody acts,
///         anyone can return that milestone to the client.
contract PactEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum MilestoneStatus {
        None,
        Funded,
        Submitted,
        Released,
        Refunded,
        Disputed
    }

    struct Milestone {
        uint256 amount;
        MilestoneStatus status;
        bytes32 evidenceHash;
        uint64 waitingSince;
    }

    struct Pact {
        address client;
        address freelancer;
        bytes32 termsHash;
        uint64 createdAt;
        uint32 milestoneCount;
    }

    uint256 public constant MAX_MILESTONES = 10;
    uint64 public constant DISPUTE_WINDOW = 2 hours;
    uint64 public constant RESPONSE_WINDOW = 3 hours;

    IERC20 public immutable usdc;
    uint256 public nextPactId;

    mapping(uint256 => Pact) private _pacts;
    mapping(uint256 => Milestone[]) private _milestones;
    mapping(address => uint256[]) private _partyPacts;
    mapping(address => uint256) public releasedCount;
    mapping(address => uint256) public releasedVolume;

    error BadFreelancer();
    error BadMilestones();
    error ZeroAmount();
    error UnknownPact();
    error NotClient();
    error NotFreelancer();
    error NotParty();
    error BadStatus();
    error EmptyEvidence();
    error TimeoutOpen();
    error ClockClosed();
    error DisputeClosed();

    event PactCreated(
        uint256 indexed pactId,
        address indexed client,
        address indexed freelancer,
        bytes32 termsHash,
        uint256 total
    );
    event MilestoneSubmitted(uint256 indexed pactId, uint256 indexed index, bytes32 evidenceHash);
    event MilestoneReleased(
        uint256 indexed pactId,
        uint256 indexed index,
        address indexed freelancer,
        uint256 amount
    );
    event MilestoneRefunded(uint256 indexed pactId, uint256 indexed index, uint256 amount);
    event MilestoneDisputed(uint256 indexed pactId, uint256 indexed index, address by);

    constructor(address usdc_) {
        if (usdc_ == address(0)) revert BadMilestones();
        usdc = IERC20(usdc_);
    }

    function createAndFund(address freelancer, uint256[] calldata amounts, bytes32 termsHash)
        external
        nonReentrant
        returns (uint256 pactId)
    {
        if (freelancer == address(0) || freelancer == msg.sender) revert BadFreelancer();
        uint256 count = amounts.length;
        if (count == 0 || count > MAX_MILESTONES) revert BadMilestones();

        uint256 total;
        for (uint256 i; i < count; ++i) {
            if (amounts[i] == 0) revert ZeroAmount();
            total += amounts[i];
        }

        pactId = nextPactId++;
        _pacts[pactId] = Pact({
            client: msg.sender,
            freelancer: freelancer,
            termsHash: termsHash,
            createdAt: uint64(block.timestamp),
            milestoneCount: uint32(count)
        });

        for (uint256 i; i < count; ++i) {
            _milestones[pactId].push(
                Milestone({
                    amount: amounts[i],
                    status: MilestoneStatus.Funded,
                    evidenceHash: bytes32(0),
                    waitingSince: i == 0 ? uint64(block.timestamp) : 0
                })
            );
        }

        _partyPacts[msg.sender].push(pactId);
        _partyPacts[freelancer].push(pactId);

        usdc.safeTransferFrom(msg.sender, address(this), total);
        emit PactCreated(pactId, msg.sender, freelancer, termsHash, total);
    }

    function submit(uint256 pactId, uint256 index, bytes32 evidenceHash) external {
        Pact storage pact = _existing(pactId);
        if (msg.sender != pact.freelancer) revert NotFreelancer();
        if (evidenceHash == bytes32(0)) revert EmptyEvidence();
        Milestone storage milestone = _milestone(pactId, index);
        if (milestone.status != MilestoneStatus.Funded) revert BadStatus();
        milestone.status = MilestoneStatus.Submitted;
        milestone.evidenceHash = evidenceHash;
        milestone.waitingSince = uint64(block.timestamp);
        emit MilestoneSubmitted(pactId, index, evidenceHash);
    }

    function release(uint256 pactId, uint256 index) external nonReentrant {
        Pact storage pact = _existing(pactId);
        if (msg.sender != pact.client) revert NotClient();
        Milestone storage milestone = _milestone(pactId, index);
        if (milestone.status != MilestoneStatus.Submitted) revert BadStatus();
        uint256 amount = milestone.amount;
        milestone.status = MilestoneStatus.Released;
        milestone.waitingSince = 0;
        releasedCount[pact.freelancer] += 1;
        releasedVolume[pact.freelancer] += amount;
        _startNext(pactId, index);
        usdc.safeTransfer(pact.freelancer, amount);
        emit MilestoneReleased(pactId, index, pact.freelancer, amount);
    }

    function refund(uint256 pactId, uint256 index) external nonReentrant {
        Pact storage pact = _existing(pactId);
        if (msg.sender != pact.client) revert NotClient();
        Milestone storage milestone = _milestone(pactId, index);
        if (milestone.status != MilestoneStatus.Funded) revert BadStatus();
        uint256 amount = milestone.amount;
        milestone.status = MilestoneStatus.Refunded;
        milestone.waitingSince = 0;
        _startNext(pactId, index);
        usdc.safeTransfer(pact.client, amount);
        emit MilestoneRefunded(pactId, index, amount);
    }

    function dispute(uint256 pactId, uint256 index) external {
        Pact storage pact = _existing(pactId);
        if (msg.sender != pact.client && msg.sender != pact.freelancer) revert NotParty();
        Milestone storage milestone = _milestone(pactId, index);
        if (milestone.status != MilestoneStatus.Funded && milestone.status != MilestoneStatus.Submitted) {
            revert BadStatus();
        }
        milestone.status = MilestoneStatus.Disputed;
        milestone.waitingSince = uint64(block.timestamp);
        emit MilestoneDisputed(pactId, index, msg.sender);
    }

    /// @notice Lets the freelancer fix the work and put the milestone back in review.
    ///         Only while the 2 hour dispute window is still open.
    function resubmit(uint256 pactId, uint256 index, bytes32 evidenceHash) external {
        Pact storage pact = _existing(pactId);
        if (msg.sender != pact.freelancer) revert NotFreelancer();
        if (evidenceHash == bytes32(0)) revert EmptyEvidence();
        Milestone storage milestone = _milestone(pactId, index);
        if (milestone.status != MilestoneStatus.Disputed) revert BadStatus();
        uint64 started = milestone.waitingSince;
        if (started == 0) revert ClockClosed();
        if (block.timestamp >= uint256(started) + DISPUTE_WINDOW) revert DisputeClosed();
        milestone.status = MilestoneStatus.Submitted;
        milestone.evidenceHash = evidenceHash;
        milestone.waitingSince = uint64(block.timestamp);
        emit MilestoneSubmitted(pactId, index, evidenceHash);
    }

    /// @notice Returns a timed-out milestone to the client. Anyone may call this.
    ///         A dispute returns after 2 hours. A funded or submitted milestone
    ///         returns after 3 hours with no response.
    function reclaim(uint256 pactId, uint256 index) external nonReentrant {
        Pact storage pact = _existing(pactId);
        Milestone storage milestone = _milestone(pactId, index);
        uint64 started = milestone.waitingSince;
        if (started == 0) revert ClockClosed();

        uint64 window;
        if (milestone.status == MilestoneStatus.Disputed) window = DISPUTE_WINDOW;
        else if (milestone.status == MilestoneStatus.Funded || milestone.status == MilestoneStatus.Submitted) {
            window = RESPONSE_WINDOW;
        } else revert BadStatus();
        if (block.timestamp < uint256(started) + window) revert TimeoutOpen();

        uint256 amount = milestone.amount;
        milestone.status = MilestoneStatus.Refunded;
        milestone.waitingSince = 0;
        _startNext(pactId, index);
        usdc.safeTransfer(pact.client, amount);
        emit MilestoneRefunded(pactId, index, amount);
    }

    function milestoneClocks(uint256 pactId)
        external
        view
        returns (uint64[] memory waitingSince, uint64 disputeWindow, uint64 responseWindow)
    {
        Pact storage pact = _existing(pactId);
        uint256 count = pact.milestoneCount;
        waitingSince = new uint64[](count);
        for (uint256 i; i < count; ++i) {
            waitingSince[i] = _milestones[pactId][i].waitingSince;
        }
        return (waitingSince, DISPUTE_WINDOW, RESPONSE_WINDOW);
    }

    function getPartyPacts(address party) external view returns (uint256[] memory) {
        return _partyPacts[party];
    }

    function getPact(uint256 pactId)
        external
        view
        returns (
            address client,
            address freelancer,
            address token,
            bytes32 termsHash,
            uint64 createdAt,
            uint256[] memory amounts,
            uint8[] memory statuses,
            bytes32[] memory evidenceHashes
        )
    {
        Pact storage pact = _existing(pactId);
        uint256 count = pact.milestoneCount;
        amounts = new uint256[](count);
        statuses = new uint8[](count);
        evidenceHashes = new bytes32[](count);
        for (uint256 i; i < count; ++i) {
            Milestone storage milestone = _milestones[pactId][i];
            amounts[i] = milestone.amount;
            statuses[i] = uint8(milestone.status);
            evidenceHashes[i] = milestone.evidenceHash;
        }
        return (
            pact.client,
            pact.freelancer,
            address(usdc),
            pact.termsHash,
            pact.createdAt,
            amounts,
            statuses,
            evidenceHashes
        );
    }

    function _existing(uint256 pactId) internal view returns (Pact storage pact) {
        pact = _pacts[pactId];
        if (pact.client == address(0)) revert UnknownPact();
    }

    function _milestone(uint256 pactId, uint256 index) internal view returns (Milestone storage milestone) {
        if (index >= _pacts[pactId].milestoneCount) revert BadMilestones();
        milestone = _milestones[pactId][index];
    }

    function _startNext(uint256 pactId, uint256 index) internal {
        uint256 next = index + 1;
        if (next >= _pacts[pactId].milestoneCount) return;
        Milestone storage milestone = _milestones[pactId][next];
        if (milestone.status == MilestoneStatus.Funded && milestone.waitingSince == 0) {
            milestone.waitingSince = uint64(block.timestamp);
        }
    }
}
