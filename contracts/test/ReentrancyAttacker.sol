// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IRentChainWithdraw {
    function withdraw() external;
}

contract ReentrancyAttacker {
    IRentChainWithdraw public immutable target;
    bool public attempted;
    constructor(address targetAddress) { target = IRentChainWithdraw(targetAddress); }
    function attack() external { target.withdraw(); }
    receive() external payable {
        if (!attempted) {
            attempted = true;
            try target.withdraw() {} catch {}
        }
    }
}

contract RejectingReceiver {
    IRentChainWithdraw public immutable target;
    constructor(address targetAddress) { target = IRentChainWithdraw(targetAddress); }
    function triggerWithdraw() external { target.withdraw(); }
    receive() external payable { revert("reject ETH"); }
}
