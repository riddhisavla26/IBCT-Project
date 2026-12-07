import { formatEther } from "ethers";
export const short = (v?: string) =>
  v ? `${v.slice(0, 6)}…${v.slice(-4)}` : "Not connected";
export const eth = (v: bigint | undefined) =>
  v === undefined
    ? "—"
    : `${Number(formatEther(v)).toLocaleString(undefined, { maximumFractionDigits: 4 })} ETH`;
export const date = (v: bigint | number) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Number(v) * (typeof v === "bigint" ? 1000 : 1)));
export const statusNames = [
  "Proposed",
  "Active",
  "Completed",
  "Cancelled",
  "Disputed",
];
export const depositNames = [
  "Unfunded",
  "Held",
  "Settlement proposed",
  "Approved",
  "Distributed",
  "Disputed",
];
export const explorer = (hashOrAddress: string) =>
  `https://sepolia.etherscan.io/${hashOrAddress.startsWith("0x") && hashOrAddress.length === 42 ? "address" : "tx"}/${hashOrAddress}`;
