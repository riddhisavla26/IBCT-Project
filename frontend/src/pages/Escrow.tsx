import { Contract, ethers } from "ethers";
import { ShieldCheck, TriangleAlert, WalletCards } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Page } from "../components/Layout";
import { Badge, Button, Card, Empty } from "../components/UI";
import { useData } from "../context/DataContext";
import { useWallet } from "../context/WalletContext";
import { depositNames, eth, statusNames } from "../utils/format";
export function Escrow() {
  const [params] = useSearchParams();
  const { agreements, refresh } = useData();
  const { account, runTransaction } = useWallet();
  const [selected, setSelected] = useState(
    params.get("agreement") || agreements[0]?.id.toString() || "",
  );
  const [refund, setRefund] = useState("");
  const a = agreements.find((x) => x.id.toString() === selected);
  const act = async (
    label: string,
    fn: (contract: Contract) => Promise<any>,
  ) => {
    if (await runTransaction(label, fn)) await refresh();
  };
  return (
    <Page
      eyebrow="Security deposit"
      title="Escrow settlement"
      copy="RentChain cannot assess physical damage. The landlord proposes a split; the tenant approves or disputes it; the resolver is limited to allocating the recorded escrow."
    >
      <Card className="mb-5 p-5">
        <label className="field mb-0">
          <span>Agreement</span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Select agreement</option>
            {agreements.map((x) => (
              <option key={x.id.toString()} value={x.id.toString()}>
                Agreement #{x.id.toString()}
              </option>
            ))}
          </select>
        </label>
      </Card>
      {!a ? (
        <Empty
          title="Select an agreement"
          copy="Escrow controls are shown only for agreements connected to this wallet."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_.8fr]">
          <Card className="p-7">
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow">Agreement #{a.id.toString()}</p>
                <h2 className="mt-2 text-2xl font-semibold">
                  {eth(a.securityDeposit)} in recorded escrow
                </h2>
              </div>
              <ShieldCheck className="text-violet-300" />
            </div>
            <div className="details-grid">
              <div>
                <small>Agreement state</small>
                <strong>{statusNames[Number(a.status)]}</strong>
              </div>
              <div>
                <small>Deposit state</small>
                <strong>{depositNames[Number(a.depositStatus)]}</strong>
              </div>
              <div>
                <small>Tenant</small>
                <strong className="break-all">{a.tenant}</strong>
              </div>
              <div>
                <small>Landlord</small>
                <strong className="break-all">{a.landlord}</strong>
              </div>
            </div>
          </Card>
          <Card className="p-7">
            <h3 className="font-semibold">Settlement actions</h3>
            {account.toLowerCase() === a.landlord.toLowerCase() &&
              a.status === 1n &&
              a.depositStatus === 1n && (
                <div className="mt-5">
                  <label className="field">
                    <span>Tenant refund (ETH)</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={refund}
                      onChange={(e) => setRefund(e.target.value)}
                    />
                  </label>
                  <p className="mb-4 text-xs text-slate-500">
                    Landlord deduction is calculated as deposit minus refund.
                  </p>
                  <Button
                    onClick={() => {
                      const r = ethers.parseEther(refund || "0");
                      if (r > a.securityDeposit) return;
                      act("Propose deposit settlement", (c) =>
                        c.proposeDepositSettlement(
                          a.id,
                          r,
                          a.securityDeposit - r,
                        ),
                      );
                    }}
                  >
                    Propose split
                  </Button>
                </div>
              )}
            {account.toLowerCase() === a.tenant.toLowerCase() &&
              a.depositStatus === 2n && (
                <div className="mt-5 grid gap-3">
                  <Button
                    onClick={() =>
                      act("Approve deposit settlement", (c) =>
                        c.approveDepositSettlement(a.id),
                      )
                    }
                  >
                    Approve proposal
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() =>
                      act("Raise deposit dispute", (c) => c.raiseDispute(a.id))
                    }
                  >
                    <TriangleAlert size={16} />
                    Raise dispute
                  </Button>
                </div>
              )}
            {a.depositStatus === 3n && (
              <Button
                className="mt-5"
                onClick={() =>
                  act("Finalize deposit settlement", (c) =>
                    c.finalizeDepositSettlement(a.id),
                  )
                }
              >
                Finalize approved split
              </Button>
            )}
            {a.status === 4n && (
              <div className="mt-5 rounded-2xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">
                <TriangleAlert className="mb-2" />
                Frozen pending the configured resolver’s allocation.
              </div>
            )}
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() =>
                act("Withdraw credited balance", (c) => c.withdraw())
              }
            >
              <WalletCards size={16} />
              Withdraw my credits
            </Button>
          </Card>
        </div>
      )}
    </Page>
  );
}
