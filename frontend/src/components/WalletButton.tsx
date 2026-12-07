import { Wallet, ChevronDown } from "lucide-react";
import { useWallet } from "../context/WalletContext";
import { eth, short } from "../utils/format";
import { Button } from "./UI";
export function WalletButton() {
  const w = useWallet();
  if (!w.installed)
    return (
      <a
        className="btn btn-primary"
        href="https://metamask.io/download/"
        target="_blank"
        rel="noreferrer"
      >
        Install MetaMask
      </a>
    );
  if (!w.account)
    return (
      <Button onClick={w.connect} disabled={w.connecting}>
        <Wallet size={16} />
        {w.connecting ? "Connecting…" : "Connect wallet"}
      </Button>
    );
  return (
    <details className="relative">
      <summary className="wallet-pill">
        <span className="avatar">{w.account.slice(2, 4).toUpperCase()}</span>
        <span>
          <b>{short(w.account)}</b>
          <small>
            {w.networkName} · {eth(w.balance)}
          </small>
        </span>
        <ChevronDown size={14} />
      </summary>
      <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/10 bg-[#0b1020] p-2 shadow-2xl">
        {w.chainId !== 11155111 && (
          <button
            className="menu-item text-amber-300"
            onClick={w.switchToSepolia}
          >
            Switch to Sepolia
          </button>
        )}
        <button className="menu-item" onClick={w.disconnect}>
          Disconnect local session
        </button>
      </div>
    </details>
  );
}
