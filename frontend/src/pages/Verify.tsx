import { Contract, JsonRpcProvider, ethers } from "ethers";
import { CheckCircle2, FileSearch, XCircle } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Page } from "../components/Layout";
import { Badge, Button, Card } from "../components/UI";
import { rentChainAbi } from "../contracts/rentChainAbi";
import { useWallet } from "../context/WalletContext";
import type { ChainAgreement } from "../types";
import { date, eth, statusNames } from "../utils/format";
export function Verify() {
  const [p] = useSearchParams();
  const [id, setId] = useState(p.get("id") || "");
  const { provider, contractAddress } = useWallet();
  const publicRpc = import.meta.env.VITE_SEPOLIA_RPC_URL as string | undefined;
  const [a, setA] = useState<ChainAgreement>();
  const [localHash, setLocalHash] = useState("");
  const [error, setError] = useState("");
  const lookup = async () => {
    setError("");
    try {
      const readProvider =
        provider || (publicRpc ? new JsonRpcProvider(publicRpc) : undefined);
      if (!readProvider || !contractAddress)
        throw new Error(
          "Configure the contract and either connect MetaMask or provide VITE_SEPOLIA_RPC_URL",
        );
      const c = new Contract(contractAddress, rentChainAbi, readProvider);
      setA(await c.getAgreement(id));
    } catch (e: any) {
      setA(undefined);
      setError(e.shortMessage || e.message);
    }
  };
  const file = async (f?: File) => {
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    setLocalHash(ethers.keccak256(bytes));
  };
  const match =
    !!a &&
    !!localHash &&
    a.documentHash.toLowerCase() === localHash.toLowerCase();
  return (
    <Page
      eyebrow="Public verification"
      title="Verify without revealing the document"
      copy="Look up non-sensitive metadata, then hash a local file entirely in your browser. The file is never uploaded."
    >
      <div className="grid gap-5 lg:grid-cols-[.7fr_1fr]">
        <Card className="p-6">
          <label className="field">
            <span>Agreement ID</span>
            <input
              type="number"
              min="1"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </label>
          <Button onClick={lookup}>
            <FileSearch size={16} />
            Look up on-chain
          </Button>
          {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
          <div className="my-6 h-px bg-white/10" />
          <label className="field">
            <span>Exact local agreement file</span>
            <input type="file" onChange={(e) => file(e.target.files?.[0])} />
          </label>
          {localHash && (
            <p className="break-all font-mono text-xs text-slate-500">
              {localHash}
            </p>
          )}
        </Card>
        <Card className="p-7">
          {!a ? (
            <div className="grid min-h-72 place-items-center text-center text-slate-500">
              <div>
                <FileSearch className="mx-auto mb-3" />
                No agreement loaded.
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">
                  Agreement #{a.id.toString()}
                </h2>
                <Badge>{statusNames[Number(a.status)]}</Badge>
              </div>
              <div className="details-grid">
                <div>
                  <small>Monthly rent</small>
                  <strong>{eth(a.monthlyRent)}</strong>
                </div>
                <div>
                  <small>Rental window</small>
                  <strong>
                    {date(a.rentalStart)} – {date(a.rentalEnd)}
                  </strong>
                </div>
                <div>
                  <small>Property reference</small>
                  <strong className="break-all">{a.propertyRefId}</strong>
                </div>
                <div>
                  <small>Recorded document hash</small>
                  <strong className="break-all">{a.documentHash}</strong>
                </div>
              </div>
              {localHash && (
                <div className={`verify-result ${match ? "ok" : "bad"}`}>
                  {match ? <CheckCircle2 /> : <XCircle />}
                  <div>
                    <b>{match ? "Exact hash match" : "Hash mismatch"}</b>
                    <p>
                      {match
                        ? "This file’s bytes match the recorded version."
                        : "Do not treat this file as the accepted version."}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </Page>
  );
}
