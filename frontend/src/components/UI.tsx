import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { useWallet } from "../context/WalletContext";
import { explorer } from "../utils/format";
export function Button({
  className = "",
  variant = "primary",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
}) {
  return <button className={`btn btn-${variant} ${className}`} {...p} />;
}
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`glass ${className}`}
    >
      {children}
    </motion.div>
  );
}
export function Badge({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: "blue" | "green" | "amber" | "red";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Empty({ title, copy }: { title: string; copy: string }) {
  return (
    <Card className="p-10 text-center">
      <div className="mx-auto mb-4 h-2 w-2 rounded-full bg-electric shadow-glow" />
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-slate-400">{copy}</p>
    </Card>
  );
}
export function Skeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-24 rounded-2xl bg-white/5" />
      <div className="h-24 rounded-2xl bg-white/5" />
    </div>
  );
}
export function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className={`mt-2 text-2xl font-bold ${accent || "text-white"}`}
      >
        {value}
      </motion.p>
    </Card>
  );
}
export function TxModal() {
  const { tx, clearTransaction } = useWallet();
  if (tx.state === "idle") return null;
  const ok = tx.state === "confirmed",
    bad = tx.state === "failed" || tx.state === "rejected";
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-5 backdrop-blur-sm">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-start justify-between">
          <div
            className={`grid h-12 w-12 place-items-center rounded-2xl ${ok ? "bg-emerald-400/15 text-emerald-300" : bad ? "bg-red-400/15 text-red-300" : "bg-blue-400/15 text-blue-300"}`}
          >
            {ok ? (
              <CheckCircle2 />
            ) : bad ? (
              <AlertCircle />
            ) : (
              <LoaderCircle className="animate-spin" />
            )}
          </div>
          <button aria-label="Close" onClick={clearTransaction}>
            <X />
          </button>
        </div>
        <p className="mt-5 text-xs uppercase tracking-[.2em] text-slate-500">
          {tx.state}
        </p>
        <h3 className="mt-1 text-xl font-semibold">{tx.label}</h3>
        <p className="mt-2 break-words text-sm text-slate-400">
          {tx.error ||
            {
              awaiting: "Confirm this request in MetaMask.",
              submitted: "Transaction submitted to Sepolia.",
              pending: "Waiting for an on-chain confirmation.",
              confirmed: "Receipt status confirmed successfully.",
              rejected: "The wallet request was rejected.",
              failed: "The transaction could not be completed.",
              idle: "",
            }[tx.state]}
        </p>
        {tx.hash && (
          <a
            className="mt-5 inline-flex items-center gap-2 text-sm text-blue-300"
            href={explorer(tx.hash)}
            target="_blank"
            rel="noreferrer"
          >
            View on Etherscan <ExternalLink size={14} />
          </a>
        )}
      </Card>
    </div>
  );
}

export function ToastHost() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const show = (event: Event) => {
      setMessage((event as CustomEvent<string>).detail);
      window.setTimeout(() => setMessage(""), 3200);
    };
    window.addEventListener("rentchain:toast", show);
    return () => window.removeEventListener("rentchain:toast", show);
  }, []);
  return message ? (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed bottom-5 right-5 z-[90] flex items-center gap-3 rounded-2xl border border-emerald-400/20 bg-[#0b1020] px-5 py-4 text-sm text-emerald-200 shadow-2xl"
    >
      <CheckCircle2 size={17} /> {message}
    </motion.div>
  ) : null;
}

export const toast = (message: string) =>
  window.dispatchEvent(new CustomEvent("rentchain:toast", { detail: message }));
