// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {PactEscrow} from "../src/PactEscrow.sol";

contract Deploy is Script {
    function run() external returns (PactEscrow escrow) {
        address usdc = vm.envOr("USDC_ADDRESS", address(0x036CbD53842c5426634e7929541eC2318f3dCF7e));
        vm.startBroadcast();
        escrow = new PactEscrow(usdc);
        vm.stopBroadcast();
        console2.log("PactEscrow", address(escrow));
        console2.log("USDC", usdc);
    }
}
