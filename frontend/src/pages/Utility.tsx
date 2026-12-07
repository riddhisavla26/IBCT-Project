import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  Network,
  Shield,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Page } from "../components/Layout";
import { Button, Card } from "../components/UI";
import { WalletButton } from "../components/WalletButton";
import { useWallet } from "../context/WalletContext";
import { explorer, short } from "../utils/format";
export function ConnectWallet() {
  const w = useWallet();
  return (
    <Page
      eyebrow="Wallet access"
      title="Connect MetaMask deliberately"
      copy="RentChain checks prior authorization with eth_accounts. It requests access only after you click Connect."
    >
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="feature-icon mx-auto">
          <Wallet />
        </div>
        <h2 className="mt-6 text-2xl font-semibold">
          {w.account ? "Wallet connected" : "Ready for Sepolia"}
        </h2>
        <p className="my-5 text-slate-400">
          {w.account
            ? `${short(w.account)} on ${w.networkName}`
            : "MetaMask signs transactions locally. RentChain never requests or stores a seed phrase or private key."}
        </p>
        <div className="flex justify-center">
          <WalletButton />
        </div>
        {w.account && w.chainId !== 11155111 && (
          <Button className="mt-4" onClick={w.switchToSepolia}>
            Switch to Sepolia
          </Button>
        )}
      </Card>
    </Page>
  );
}
export function SettingsPage() {
  const w = useWallet();
  return (
    <Page
      eyebrow="Configuration"
      title="Network and contract settings"
      copy="Runtime values are read from the frontend environment at build time."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-6">
          <Network className="text-blue-300" />
          <h2 className="mt-5 font-semibold">Supported network</h2>
          <p className="mt-2 text-sm text-slate-400">
            Sepolia · chain ID 11155111
          </p>
          {w.chainId !== 11155111 && w.account && (
            <Button className="mt-5" onClick={w.switchToSepolia}>
              Switch network
            </Button>
          )}
        </Card>
        <Card className="p-6">
          <Shield className="text-violet-300" />
          <h2 className="mt-5 font-semibold">Contract address</h2>
          <p className="mt-2 break-all font-mono text-sm text-slate-400">
            {w.contractAddress || "VITE_RENTCHAIN_ADDRESS is not configured"}
          </p>
          {w.contractAddress && (
            <a
              className="text-link mt-5"
              href={explorer(w.contractAddress)}
              target="_blank"
              rel="noreferrer"
            >
              Inspect contract <ExternalLink size={14} />
            </a>
          )}
        </Card>
      </div>
      <Card className="mt-5 p-6">
        <div className="flex gap-4">
          <AlertTriangle className="shrink-0 text-amber-300" />
          <div>
            <h3 className="font-semibold">Testnet safety</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Use only Sepolia test ETH and dedicated development accounts.
              Never paste a seed phrase into this application or commit
              deployment keys to source control.
            </p>
          </div>
        </div>
      </Card>
    </Page>
  );
}
export function About() {
  return (
    <Page
      eyebrow="About the protocol"
      title="Public certainty, private context"
      copy="RentChain is a college demonstration of a constrained rental state machine—not an oracle for real-world property facts."
    >
      <div className="grid gap-5 md:grid-cols-3">
        {[
          [
            Shield,
            "Escrow discipline",
            "Deposits follow explicit funding, proposal, approval, dispute and allocation states.",
          ],
          [
            BookOpen,
            "Document integrity",
            "An exact file hash binds the on-chain proposal to a reproducible off-chain document.",
          ],
          [
            Network,
            "Transparent receipts",
            "Confirmed events and period identifiers make payment history auditable.",
          ],
        ].map(([Icon, t, c]: any) => (
          <Card className="p-6" key={t}>
            <Icon className="text-blue-300" />
            <h2 className="mt-5 font-semibold">{t}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{c}</p>
          </Card>
        ))}
      </div>
    </Page>
  );
}
export function NotFound() {
  return (
    <Page
      eyebrow="404"
      title="This route is off-chain"
      copy="The page you requested does not exist."
    >
      <Link className="btn btn-primary" to="/">
        Return home
      </Link>
    </Page>
  );
}
