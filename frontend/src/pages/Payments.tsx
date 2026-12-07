import { Contract } from "ethers";
import { Download, ExternalLink, ReceiptText } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Page } from "../components/Layout";
import { Badge, Button, Card, Empty } from "../components/UI";
import { rentChainAbi } from "../contracts/rentChainAbi";
import { useData } from "../context/DataContext";
import { useWallet } from "../context/WalletContext";
import type { ChainAgreement, ChainPayment } from "../types";
import { downloadText } from "../utils/document";
import { date, eth, short } from "../utils/format";
export function Payments() {
  const { account, runTransaction, provider, contractAddress } = useWallet();
  const { agreements, refresh } = useData();
  const active = agreements.filter(
    (a) => a.status === 1n && a.tenant.toLowerCase() === account.toLowerCase(),
  );
  const [periods, setPeriods] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!provider || !contractAddress) return;
    const c = new Contract(contractAddress, rentChainAbi, provider);
    Promise.all(
      active.map(
        async (a) =>
          [
            a.id.toString(),
            Number(await c.currentPaymentPeriod(a.id)),
          ] as const,
      ),
    )
      .then((x) => setPeriods(Object.fromEntries(x)))
      .catch(() => undefined);
  }, [provider, contractAddress, active]);
  const pay = async (a: ChainAgreement) => {
    const period = periods[a.id.toString()] || 0;
    if (
      await runTransaction(`Pay agreement #${a.id}, period ${period}`, (c) =>
        c.payRent(a.id, period, { value: a.monthlyRent }),
      )
    )
      await refresh();
  };
  return (
    <Page
      eyebrow="Rent payments"
      title="Pay the exact period. Keep the proof."
      copy="A period can be recorded only once. Success appears only after the receipt status is confirmed on-chain."
      actions={
        <Link className="btn btn-secondary" to="/payments/history">
          <ReceiptText size={16} />
          Payment history
        </Link>
      }
    >
      {active.length === 0 ? (
        <Empty
          title="No payable agreement"
          copy="An accepted agreement appears here when its rental start has arrived."
        />
      ) : (
        <div className="grid gap-4">
          {active.map((a) => (
            <Card key={a.id.toString()} className="payment-row">
              <div>
                <Badge tone="green">Active</Badge>
                <h3>Agreement #{a.id.toString()}</h3>
                <p>
                  {short(a.landlord)} · Period {periods[a.id.toString()] ?? "…"}
                </p>
              </div>
              <div>
                <small>Amount due</small>
                <b>{eth(a.monthlyRent)}</b>
              </div>
              <Button onClick={() => pay(a)}>Pay rent</Button>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}
export function PaymentHistory() {
  const { agreements } = useData();
  const { provider, contractAddress } = useWallet();
  const [rows, setRows] = useState<{ a: ChainAgreement; p: ChainPayment }[]>(
    [],
  );
  useEffect(() => {
    if (!provider || !contractAddress) return;
    const c = new Contract(contractAddress, rentChainAbi, provider);
    Promise.all(
      agreements.map(async (a) =>
        ((await c.getPaymentHistory(a.id)) as ChainPayment[]).map((p) => ({
          a,
          p,
        })),
      ),
    )
      .then((x) => setRows(x.flat()))
      .catch(() => undefined);
  }, [agreements, provider, contractAddress]);
  const receipt = (a: ChainAgreement, p: ChainPayment) =>
    downloadText(
      `rentchain-receipt-${a.id}-${p.period}.txt`,
      [
        `RENTCHAIN RENT RECEIPT`,
        `Agreement: ${a.id}`,
        `Payment period: ${p.period}`,
        `Amount: ${eth(p.amount)}`,
        `Paid at (UTC): ${new Date(Number(p.paidAt) * 1000).toISOString()}`,
        `On-chain reference: ${p.transactionRef}`,
        `Contract: ${contractAddress}`,
      ].join("\n"),
    );
  return (
    <Page
      eyebrow="Confirmed records"
      title="Payment history"
      copy="Receipt files reproduce confirmed on-chain payment data; they are not tax invoices."
    >
      {rows.length === 0 ? (
        <Empty
          title="No payments recorded"
          copy="Confirmed RentPaid entries will appear here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Agreement</th>
                  <th>Period</th>
                  <th>Paid UTC</th>
                  <th>Amount</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ a, p }) => (
                  <tr key={`${a.id}-${p.period}`}>
                    <td>#{a.id.toString()}</td>
                    <td>{p.period.toString()}</td>
                    <td>{date(p.paidAt)}</td>
                    <td>{eth(p.amount)}</td>
                    <td>
                      <button
                        className="text-link"
                        onClick={() => receipt(a, p)}
                      >
                        <Download size={14} />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </Page>
  );
}
export const PaymentIcons = { ExternalLink };
