// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockUSDC
 * @notice Simple ERC20 token for Sepolia testnet, mimicking USDC
 *         with 6 decimals and a faucet for testing.
 */
contract MockUSDC is ERC20 {
    uint8 private constant _DECIMALS = 6;

    constructor() ERC20("USD Coin (Mock)", "USDC") {
        _mint(msg.sender, 1_000_000 * 10 ** _DECIMALS); // 1M mock USDC
    }

    function decimals() public view virtual override returns (uint8) {
        return _DECIMALS;
    }

    /** Anyone can mint 1,000 test USDC (for demo purposes). */
    function faucet() external {
        _mint(msg.sender, 1_000 * 10 ** _DECIMALS);
    }
}
