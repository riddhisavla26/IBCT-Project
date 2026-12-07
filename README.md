# RentChain

RentChain is a complete Sepolia-first Web3 college project for proposing hash-bound rental agreements, accepting and funding deposits, recording one rent payment per period, settling deposit escrow, withdrawing credited balances, and publicly verifying an agreement document.

It is a technical demonstration, not legal advice. The contract cannot verify legal identity, property ownership, damage, access, eviction rights, or legal enforceability.

## Architecture

| Layer | Implementation | Trust boundary |
|---|---|---|
| Contract | Solidity `0.8.24`, Hardhat `2.29.1`, OpenZeppelin `5.6.1` | Agreement state, test ETH escrow, credits, events |
| Frontend | React `19.3.1`, Vite `7.1.12`, TypeScript `5.9.3`, Ethers `6.17.0` | MetaMask signing, reads, local document hashing |
| UI | Tailwind `3.4.18`, Framer Motion `14.6.0`, Lucide `0.546.0` | Responsive presentation and feedback |
| Forms | React Hook Form `7.65.0`, Zod `4.6.7` | Client-side validation before contract validation |
| Marketplace | Browser `localStorage` | Explicitly off-chain listing metadata; same-browser demo only |
| Documents | User-controlled off-chain storage | Only deterministic Keccak-256 hashes are on-chain |

There is no backend because no core workflow requires one. A production marketplace should replace browser-local listings with an authenticated database and private document store or encrypted IPFS workflow. No server or frontend ever stores a private key.

## Contract state model

Agreement states are `Proposed → Active → Completed`, with `Cancelled` and `Disputed` branches. Deposit state is tracked separately: `Unfunded → Held → SettlementProposed → Approved → Distributed`, or `Disputed → Distributed` through the configured resolver.

Rent is credited to the landlord rather than pushed during `payRent`. Deposit allocations are also credited. Each recipient calls `withdraw`, which is protected by `ReentrancyGuard` and checks-effects-interactions. A failed transfer reverts and restores the credit. The resolver can only split the deposit already held; it cannot create a larger claim or determine real-world damage on-chain. If a landlord takes no settlement action for 30 days after the lease ends, the tenant can claim the full deposit credit.

## Install and verify locally

Requirements: Node.js 20+ (Node 22 LTS recommended), npm 10+, and MetaMask.

```bash
cd rentchain
npm install
npm run compile
npm test
npm run frontend:lint
npm run frontend:build
```

Run a local Hardhat chain in terminal 1:

```bash
npx hardhat node
```

Deploy in terminal 2:

```bash
cp .env.example .env
npm run deploy:local
```

For a local chain, add Hardhat network (`http://127.0.0.1:8545`, chain ID `31337`) to MetaMask and import only one of the disposable keys printed by `hardhat node`. The supplied live UI defaults to Sepolia. Set `VITE_SUPPORTED_CHAIN_ID=31337` only in a disposable local development environment; explorer links remain Sepolia-specific.

## Deploy to Sepolia

1. Create a dedicated test-only wallet. Never reuse a wallet holding real assets.
2. Obtain Sepolia test ETH from a reputable faucet linked by [ethereum.org](https://ethereum.org/en/developers/docs/networks/#sepolia).
3. Copy `.env.example` to `.env` and set `SEPOLIA_RPC_URL`, the test-only `DEPLOYER_PRIVATE_KEY`, `DISPUTE_RESOLVER_ADDRESS`, and optional `ETHERSCAN_API_KEY`.
4. Run `npm run deploy:sepolia`.
5. Copy the returned address into `frontend/.env.local` as `VITE_RENTCHAIN_ADDRESS`, keep `VITE_SUPPORTED_CHAIN_ID=11155111`, and optionally set `VITE_SEPOLIA_RPC_URL` so public verification works without MetaMask.
6. Run `npm run frontend:dev` and open the printed local URL.
7. Optionally verify with `npx hardhat verify --network sepolia DEPLOYED_ADDRESS RESOLVER_ADDRESS`.

No deployment is claimed until your wallet confirms it and Sepolia returns a successful receipt.

## Remix IDE

1. Open Remix, create `contracts/RentChain.sol`, and paste the source.
2. OpenZeppelin imports resolve through Remix's npm import support. Compile with `0.8.24`, optimization enabled, 200 runs.
3. In **Deploy & Run**, select **Injected Provider – MetaMask**, confirm Sepolia, and pass a trusted Sepolia resolver address to the constructor.
4. Deploy with test ETH only, wait for the receipt, then copy the contract address to `frontend/.env.local`.
5. The frontend ABI fragments in `frontend/src/contracts/rentChainAbi.ts` match the public functions and events in `RentChain.sol`. If the contract changes, regenerate/replace the ABI before rebuilding.

## End-to-end demonstration

1. In Account A, switch MetaMask to Sepolia and create an off-chain property listing.
2. Create an agreement with Account B as tenant. The default start is five minutes ahead; the frontend converts the browser-local date-time to an exact UTC timestamp and shows that UTC value in the hashed document.
3. Download the exact generated agreement text and retain it. Confirm the proposal transaction.
4. Switch MetaMask to Account B. The account-change listener reloads tenant agreements.
5. Open Pending Agreements, verify the terms and hash, then accept and fund the exact deposit.
6. When the rental start is reached, open Payments and pay the due zero-based period. Wait for a successful receipt.
7. Switch to Account A to see the updated collected total and withdrawable credit. Call `withdraw` through Escrow.
8. After the rental end, Account A proposes a split. Account B approves it or raises a dispute. Any user can finalize an approved split; only the configured resolver can resolve a disputed split.
9. Each credited party calls `withdraw`. Both can inspect events and transaction hashes on Sepolia Etherscan.

Agreements are intentionally immutable. An amendment is a new versioned document and a new agreement proposal that both parties can inspect and accept; the original agreement and hash remain auditable.

For a live classroom demo, keep the default start a few minutes ahead. The first zero-based rent period becomes payable at that start time; later periods remain 30-day intervals.

## MetaMask troubleshooting

| Symptom | Resolution |
|---|---|
| MetaMask unavailable | Install the extension from `metamask.io`, unlock it, then reload. |
| No account prompt | Click Connect explicitly; the app never silently calls `eth_requestAccounts`. Check MetaMask’s connected-sites permissions. |
| Wrong network | Use **Switch to Sepolia**. Expected chain ID is `11155111` (`0xaa36a7`). |
| Insufficient funds | Obtain faucet test ETH for the sending account; deposit, rent and gas are separate costs. |
| Transaction rejected | Re-submit and approve in MetaMask. No on-chain change occurred. |
| Transaction reverted | Check role, agreement state, dates, exact `msg.value`, payment period and prior payment status. |
| Agreement does not appear | Confirm the frontend contract address, Sepolia network, and whether the connected wallet is the recorded landlord or tenant. |
| Hash mismatch | Hashing is byte-exact. Use the originally downloaded UTF-8 text without edits or line-ending conversion. |

## Security scope

Tests cover creation, invalid parties/terms, authorization, exact deposit funding, duplicate/future payments, state transitions, cancellation, timeout recovery, settlement authorization, dispute resolution, event emission, withdrawals, and failed receiver transfers. Passing tests is not an audit. Before real-value use, obtain an independent audit, legal review, privacy review, front-running analysis, incident plan and resolver-governance design.
