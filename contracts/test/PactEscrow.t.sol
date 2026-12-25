// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PactEscrow} from "../src/PactEscrow.sol";

contract MockUSDC {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function decimals() external pure returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

contract PactEscrowTest is Test {
    MockUSDC internal token;
    PactEscrow internal escrow;
    address internal client;
    address internal freelancer;
    address internal stranger;

    function setUp() public {
        token = new MockUSDC();
        escrow = new PactEscrow(address(token));
        client = makeAddr("client");
        freelancer = makeAddr("freelancer");
        stranger = makeAddr("stranger");
        token.mint(client, 10_000e6);
        vm.prank(client);
        token.approve(address(escrow), type(uint256).max);
    }

    function _amounts() internal pure returns (uint256[] memory amounts) {
        amounts = new uint256[](2);
        amounts[0] = 400e6;
        amounts[1] = 600e6;
    }

    function _create() internal returns (uint256 pactId) {
        vm.prank(client);
        pactId = escrow.createAndFund(freelancer, _amounts(), keccak256("terms"));
    }

    function test_createAndFund_locksTheFullAmount() public {
        uint256 pactId = _create();
        assertEq(token.balanceOf(address(escrow)), 1_000e6);
        assertEq(token.balanceOf(client), 9_000e6);
        assertEq(escrow.nextPactId(), 1);

        (
            address pactClient,
            address pactFreelancer,
            address pactToken,
            bytes32 termsHash,
            ,
            uint256[] memory amounts,
            uint8[] memory statuses,
        ) = escrow.getPact(pactId);

        assertEq(pactClient, client);
        assertEq(pactFreelancer, freelancer);
        assertEq(pactToken, address(token));
        assertEq(termsHash, keccak256("terms"));
        assertEq(amounts[0], 400e6);
        assertEq(statuses[0], uint8(PactEscrow.MilestoneStatus.Funded));
        assertEq(escrow.getPartyPacts(client).length, 1);
        assertEq(escrow.getPartyPacts(freelancer)[0], pactId);
    }

    function test_revert_freelancerCannotBeClient() public {
        vm.prank(client);
        vm.expectRevert(PactEscrow.BadFreelancer.selector);
        escrow.createAndFund(client, _amounts(), bytes32("terms"));
    }

    function test_revert_strangerCannotSubmit() public {
        uint256 pactId = _create();
        vm.prank(stranger);
        vm.expectRevert(PactEscrow.NotFreelancer.selector);
        escrow.submit(pactId, 0, keccak256("evidence"));
    }

    function test_revert_releaseBeforeSubmit() public {
        uint256 pactId = _create();
        vm.prank(client);
        vm.expectRevert(PactEscrow.BadStatus.selector);
        escrow.release(pactId, 0);
    }

    function test_release_paysFreelancerAndUpdatesReputation() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("evidence"));

        vm.prank(client);
        escrow.release(pactId, 0);

        assertEq(token.balanceOf(freelancer), 400e6);
        assertEq(escrow.releasedCount(freelancer), 1);
        assertEq(escrow.releasedVolume(freelancer), 400e6);
        (, , , , , , uint8[] memory statuses, bytes32[] memory hashes) = escrow.getPact(pactId);
        assertEq(statuses[0], uint8(PactEscrow.MilestoneStatus.Released));
        assertEq(hashes[0], keccak256("evidence"));
    }

    function test_refund_beforeSubmit() public {
        uint256 pactId = _create();
        vm.prank(client);
        escrow.refund(pactId, 1);
        assertEq(token.balanceOf(client), 9_600e6);
        assertEq(token.balanceOf(address(escrow)), 400e6);
        assertEq(escrow.releasedCount(freelancer), 0);
    }

    function test_revert_refundAfterSubmit() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("evidence"));
        vm.prank(client);
        vm.expectRevert(PactEscrow.BadStatus.selector);
        escrow.refund(pactId, 0);
    }

    function test_dispute_freezesReleaseAndRefund() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.dispute(pactId, 0);

        vm.prank(client);
        vm.expectRevert(PactEscrow.BadStatus.selector);
        escrow.refund(pactId, 0);

        vm.prank(freelancer);
        escrow.submit(pactId, 1, keccak256("evidence"));
        vm.prank(client);
        escrow.dispute(pactId, 1);

        vm.prank(client);
        vm.expectRevert(PactEscrow.BadStatus.selector);
        escrow.release(pactId, 1);

        vm.prank(stranger);
        vm.expectRevert(PactEscrow.NotParty.selector);
        escrow.dispute(pactId, 0);
    }

    function test_resubmit_reopensDisputeForClientReview() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("first"));
        vm.prank(client);
        escrow.dispute(pactId, 0);

        vm.prank(freelancer);
        escrow.resubmit(pactId, 0, keccak256("fixed"));

        (, , , , , , uint8[] memory statuses, bytes32[] memory hashes) = escrow.getPact(pactId);
        assertEq(statuses[0], uint8(PactEscrow.MilestoneStatus.Submitted));
        assertEq(hashes[0], keccak256("fixed"));

        vm.prank(client);
        escrow.release(pactId, 0);
        assertEq(token.balanceOf(freelancer), 400e6);
    }

    function test_revert_resubmitAfterDisputeWindow() public {
        uint256 pactId = _create();
        vm.prank(client);
        escrow.dispute(pactId, 0);
        vm.warp(block.timestamp + 2 hours);
        vm.prank(freelancer);
        vm.expectRevert(PactEscrow.DisputeClosed.selector);
        escrow.resubmit(pactId, 0, keccak256("late"));
    }

    function test_revert_clientCannotResubmit() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.dispute(pactId, 0);
        vm.prank(client);
        vm.expectRevert(PactEscrow.NotFreelancer.selector);
        escrow.resubmit(pactId, 0, keccak256("fixed"));
    }

    function test_revert_clientCannotSubmit() public {
        uint256 pactId = _create();
        vm.prank(client);
        vm.expectRevert(PactEscrow.NotFreelancer.selector);
        escrow.submit(pactId, 0, keccak256("evidence"));
    }

    function test_revert_reclaimBeforeDisputeWindow() public {
        uint256 pactId = _create();
        vm.prank(client);
        escrow.dispute(pactId, 0);
        vm.expectRevert(PactEscrow.TimeoutOpen.selector);
        escrow.reclaim(pactId, 0);
    }

    function test_reclaim_returnsDisputedMilestoneAfterTwoHours() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.dispute(pactId, 0);
        vm.warp(block.timestamp + 2 hours);
        vm.prank(stranger);
        escrow.reclaim(pactId, 0);
        assertEq(token.balanceOf(client), 9_400e6);
        (, , , , , , uint8[] memory statuses,) = escrow.getPact(pactId);
        assertEq(statuses[0], uint8(PactEscrow.MilestoneStatus.Refunded));
    }

    function test_reclaim_returnsUnansweredFundedMilestoneAfterThreeHours() public {
        uint256 pactId = _create();
        vm.warp(block.timestamp + 3 hours);
        escrow.reclaim(pactId, 0);
        assertEq(token.balanceOf(client), 9_400e6);
    }

    function test_reclaim_returnsUnansweredSubmissionAfterThreeHours() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("evidence"));
        vm.warp(block.timestamp + 3 hours);
        escrow.reclaim(pactId, 0);
        assertEq(token.balanceOf(client), 9_400e6);
        assertEq(token.balanceOf(freelancer), 0);
    }

    function test_revert_reclaimSubmittedMilestoneBeforeThreeHours() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("evidence"));
        vm.warp(block.timestamp + 2 hours);
        vm.expectRevert(PactEscrow.TimeoutOpen.selector);
        escrow.reclaim(pactId, 0);
    }

    function test_release_stillPaysBeforeReclaim() public {
        uint256 pactId = _create();
        vm.prank(freelancer);
        escrow.submit(pactId, 0, keccak256("evidence"));
        vm.warp(block.timestamp + 3 hours);
        vm.prank(client);
        escrow.release(pactId, 0);
        assertEq(token.balanceOf(freelancer), 400e6);
    }

    function test_revert_laterMilestoneClockStartsAfterPreviousSettles() public {
        uint256 pactId = _create();
        vm.warp(block.timestamp + 3 hours);
        vm.expectRevert(PactEscrow.ClockClosed.selector);
        escrow.reclaim(pactId, 1);

        vm.prank(client);
        escrow.refund(pactId, 0);
        vm.warp(block.timestamp + 3 hours);
        escrow.reclaim(pactId, 1);
        assertEq(token.balanceOf(client), 10_000e6);
    }
}
