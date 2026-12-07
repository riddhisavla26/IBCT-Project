import { zodResolver } from "@hookform/resolvers/zod";
import { Contract, ethers } from "ethers";
import {
  ArrowRight,
  Download,
  FileCheck2,
  Hash,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { z } from "zod";
import { Page } from "../components/Layout";
import { Badge, Button, Card, Empty, Skeleton } from "../components/UI";
import { rentChainAbi } from "../contracts/rentChainAbi";
import { useData } from "../context/DataContext";
import { useWallet } from "../context/WalletContext";
import type { ChainAgreement, ChainPayment } from "../types";
import {
  downloadText,
  renderAgreementDocument,
  type AgreementDocument,
} from "../utils/document";
import { date, depositNames, eth, short, statusNames } from "../utils/format";
import { Field } from "./Properties";
export function Agreements() {
  const { agreements, loading } = useData();
  return (
    <Page
      eyebrow="On-chain agreements"
      title="Terms that stay verifiable"
      copy="Every row is read from the configured RentChain contract for the connected wallet."
      actions={
        <div className="flex gap-2">
          <Link className="btn btn-secondary" to="/agreements/pending">
            Pending
          </Link>
          <Link className="btn btn-primary" to="/agreements/new">
            <Plus size={16} />
            New agreement
          </Link>
        </div>
      }
    >
      {loading ? (
        <Skeleton />
      ) : agreements.length === 0 ? (
        <Empty
          title="No agreements yet"
          copy="Create a landlord proposal or connect the designated tenant wallet."
        />
      ) : (
        <div className="grid gap-4">
          {agreements.map((a) => (
            <AgreementCard key={a.id.toString()} a={a} />
          ))}
        </div>
      )}
    </Page>
  );
}
function AgreementCard({ a }: { a: ChainAgreement }) {
  return (
    <Link to={`/agreements/${a.id}`}>
      <Card className="agreement-card">
        <div className="flex items-center gap-4">
          <div className="agreement-id">#{a.id.toString()}</div>
          <div>
            <h3 className="font-semibold">
              Property ref {short(a.propertyRefId)}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {short(a.landlord)} → {short(a.tenant)}
            </p>
          </div>
        </div>
        <div>
          <small>Monthly rent</small>
          <b>{eth(a.monthlyRent)}</b>
        </div>
        <Badge
          tone={a.status === 1n ? "green" : a.status === 4n ? "red" : "amber"}
        >
          {statusNames[Number(a.status)]}
        </Badge>
        <ArrowRight className="text-slate-600" />
      </Card>
    </Link>
  );
}
export function PendingAgreements() {
  const { account } = useWallet();
  const { agreements } = useData();
  const pending = agreements.filter(
    (a) => a.status === 0n && a.tenant.toLowerCase() === account.toLowerCase(),
  );
  return (
    <Page
      eyebrow="Tenant invitations"
      title="Pending agreements"
      copy="Review the document hash and every public term before funding escrow."
    >
      {pending.length ? (
        <div className="grid gap-4">
          {pending.map((a) => (
            <AgreementCard key={a.id.toString()} a={a} />
          ))}
        </div>
      ) : (
        <Empty
          title="No pending invitations"
          copy="A proposal appears here only for its designated tenant wallet."
        />
      )}
    </Page>
  );
}
const schema = z
  .object({
    propertyId: z.string().min(1),
    tenant: z.string().refine(ethers.isAddress, "Invalid Ethereum address"),
    monthlyRentEth: z.string().refine((v) => +v > 0, "Must be positive"),
    securityDepositEth: z.string().refine((v) => +v > 0, "Must be positive"),
    start: z.string().min(1),
    end: z.string().min(1),
    rentDueDay: z.coerce.number().int().min(1).max(28),
    additionalConditions: z.string().max(2000),
    documentReference: z.string().max(300),
  })
  .refine((v) => new Date(v.end) > new Date(v.start), {
    message: "End must follow start",
    path: ["end"],
  });
type AgreementInput = z.input<typeof schema>;
type AgreementForm = z.output<typeof schema>;
export function CreateAgreement() {
  const { properties } = useData();
  const { account, runTransaction } = useWallet();
  const { refresh } = useData();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const localDateTimeValue = (time: number) => {
    const value = new Date(time);
    value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
    return value.toISOString().slice(0, 16);
  };
  const startDefault = localDateTimeValue(Date.now() + 5 * 60 * 1000);
  const endDefault = localDateTimeValue(Date.now() + 366 * 86400000);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AgreementInput, unknown, AgreementForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      propertyId: params.get("property") || properties[0]?.id || "",
      start: startDefault,
      end: endDefault,
      rentDueDay: 5,
      additionalConditions:
        "No structural modifications without written consent.",
      documentReference: "Off-chain original retained by both parties.",
    },
  });
  const values = watch();
  const property = properties.find((p) => p.id === values.propertyId);
  const document = useMemo(
    () =>
      property && account && values.tenant && values.start && values.end
        ? renderAgreementDocument({
            propertyTitle: property.title,
            propertyLocation: property.location,
            propertyDescription: property.description,
            landlord: account,
            tenant: values.tenant,
            monthlyRentEth: values.monthlyRentEth,
            securityDepositEth: values.securityDepositEth,
            rentalStartUtc: new Date(values.start).toISOString(),
            rentalEndUtc: new Date(values.end).toISOString(),
            rentDueDay: Number(values.rentDueDay),
            additionalConditions: values.additionalConditions,
            documentReference: values.documentReference,
            version: 1,
          })
        : "",
    [property, account, values],
  );
  const docHash = document
    ? ethers.keccak256(ethers.toUtf8Bytes(document))
    : "";
  const submit = async (v: AgreementForm) => {
    const p = properties.find((x) => x.id === v.propertyId);
    if (!p) return;
    const response = await runTransaction("Create rental agreement", (c) =>
      c.createAgreement(
        v.tenant,
        ethers.id(p.id),
        ethers.parseEther(v.monthlyRentEth),
        ethers.parseEther(v.securityDepositEth),
        Math.floor(new Date(v.start).getTime() / 1000),
        Math.floor(new Date(v.end).getTime() / 1000),
        30 * 24 * 60 * 60,
        v.rentDueDay,
        docHash,
      ),
    );
    if (response) {
      await refresh();
      nav("/agreements");
    }
  };
  return (
    <Page
      eyebrow="Hash-bound proposal"
      title="Create rental agreement"
      copy="The document preview is deterministic: exactly these rendered bytes are hashed and recorded on-chain."
    >
      <form
        onSubmit={handleSubmit(submit)}
        className="grid gap-6 lg:grid-cols-[1fr_.85fr]"
      >
        <Card className="form-card">
          <Field label="Property" error={errors.propertyId?.message}>
            <select {...register("propertyId")}>
              {properties
                .filter(
                  (p) =>
                    !account ||
                    p.landlord.toLowerCase() === account.toLowerCase(),
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Tenant wallet" error={errors.tenant?.message}>
            <input placeholder="0x…" {...register("tenant")} />
          </Field>
          <div className="field-grid">
            <Field
              label="Monthly rent (ETH)"
              error={errors.monthlyRentEth?.message}
            >
              <input
                type="number"
                step="0.0001"
                {...register("monthlyRentEth")}
              />
            </Field>
            <Field
              label="Deposit (ETH)"
              error={errors.securityDepositEth?.message}
            >
              <input
                type="number"
                step="0.0001"
                {...register("securityDepositEth")}
              />
            </Field>
            <Field
              label="Start time (converted to UTC)"
              error={errors.start?.message}
            >
              <input type="datetime-local" {...register("start")} />
            </Field>
            <Field
              label="End time (converted to UTC)"
              error={errors.end?.message}
            >
              <input type="datetime-local" {...register("end")} />
            </Field>
          </div>
          <Field label="Rent due day (1–28)" error={errors.rentDueDay?.message}>
            <input type="number" {...register("rentDueDay")} />
          </Field>
          <Field
            label="Additional conditions"
            error={errors.additionalConditions?.message}
          >
            <textarea rows={4} {...register("additionalConditions")} />
          </Field>
          <Field
            label="Document reference (off-chain)"
            error={errors.documentReference?.message}
          >
            <input {...register("documentReference")} />
          </Field>
          <Button disabled={!account || !document || isSubmitting}>
            {isSubmitting ? "Preparing…" : "Confirm proposal in MetaMask"}
          </Button>
        </Card>
        <Card className="sticky top-24 h-fit overflow-hidden">
          <div className="border-b border-white/10 p-5">
            <p className="eyebrow">Exact signed preview</p>
            <div className="mt-3 flex items-center gap-2 break-all font-mono text-xs text-blue-300">
              <Hash size={14} />
              {docHash || "Complete all required fields"}
            </div>
          </div>
          <pre className="max-h-[620px] overflow-auto whitespace-pre-wrap p-6 text-xs leading-6 text-slate-400">
            {document || "Agreement preview will appear here."}
          </pre>
          {document && (
            <button
              type="button"
              className="menu-item border-t border-white/10 p-5 text-blue-300"
              onClick={() =>
                downloadText("rentchain-agreement-v1.txt", document)
              }
            >
              <Download size={15} /> Download exact document
            </button>
          )}
        </Card>
      </form>
    </Page>
  );
}
export function AgreementDetails() {
  const { id } = useParams();
  const { agreements, refresh } = useData();
  const { account, runTransaction, provider, contractAddress } = useWallet();
  const a = agreements.find((x) => x.id.toString() === id);
  const [payments, setPayments] = useState<ChainPayment[]>([]);
  const [period, setPeriod] = useState(0);
  useEffect(() => {
    if (!a || !provider || !contractAddress) return;
    const c = new Contract(contractAddress, rentChainAbi, provider);
    Promise.all([c.getPaymentHistory(a.id), c.currentPaymentPeriod(a.id)])
      .then(([p, n]) => {
        setPayments(p);
        setPeriod(Number(n));
      })
      .catch(() => undefined);
  }, [a, provider, contractAddress]);
  if (!a)
    return (
      <Page
        eyebrow="Agreement"
        title={`Agreement #${id}`}
        copy="Connect a participant wallet or use public verification for non-sensitive metadata."
      >
        <Empty
          title="Agreement unavailable"
          copy="It is not in the connected wallet's landlord or tenant index."
        />
      </Page>
    );
  const tenant = account.toLowerCase() === a.tenant.toLowerCase();
  const landlord = account.toLowerCase() === a.landlord.toLowerCase();
  const act = async (label: string, fn: (c: Contract) => Promise<any>) => {
    if (await runTransaction(label, fn)) await refresh();
  };
  return (
    <Page
      eyebrow="Agreement record"
      title={`Agreement #${a.id}`}
      copy={`Created ${date(a.createdAt)} · Property reference ${a.propertyRefId}`}
      actions={
        <Badge
          tone={a.status === 1n ? "green" : a.status === 4n ? "red" : "amber"}
        >
          {statusNames[Number(a.status)]}
        </Badge>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_.75fr]">
        <Card className="p-7">
          <h2 className="text-xl font-semibold">Recorded terms</h2>
          <div className="details-grid">
            <Detail k="Landlord" v={a.landlord} />
            <Detail k="Tenant" v={a.tenant} />
            <Detail k="Monthly rent" v={eth(a.monthlyRent)} />
            <Detail k="Security deposit" v={eth(a.securityDeposit)} />
            <Detail k="Rental start" v={date(a.rentalStart)} />
            <Detail k="Rental end" v={date(a.rentalEnd)} />
            <Detail k="Due day" v={a.rentDueDay.toString()} />
            <Detail
              k="Deposit state"
              v={depositNames[Number(a.depositStatus)]}
            />
            <Detail k="Document hash" v={a.documentHash} />
          </div>
        </Card>
        <div className="space-y-5">
          <Card className="p-6">
            <h3 className="font-semibold">Available actions</h3>
            <div className="mt-5 grid gap-3">
              {tenant && a.status === 0n && (
                <>
                  <Button
                    onClick={() =>
                      act("Accept agreement and fund escrow", (c) =>
                        c.acceptAgreement(a.id, { value: a.securityDeposit }),
                      )
                    }
                  >
                    Accept + fund {eth(a.securityDeposit)}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      act("Reject agreement", (c) => c.rejectAgreement(a.id))
                    }
                  >
                    Reject proposal
                  </Button>
                </>
              )}
              {landlord && a.status === 0n && (
                <Button
                  variant="danger"
                  onClick={() =>
                    act("Cancel proposal", (c) => c.cancelAgreement(a.id))
                  }
                >
                  Cancel proposal
                </Button>
              )}
              {tenant && a.status === 1n && (
                <Button
                  onClick={() =>
                    act(`Pay rent period ${period}`, (c) =>
                      c.payRent(a.id, period, { value: a.monthlyRent }),
                    )
                  }
                >
                  Pay period {period} · {eth(a.monthlyRent)}
                </Button>
              )}
              <Link
                className="btn btn-secondary"
                to={`/escrow?agreement=${a.id}`}
              >
                Open escrow settlement
              </Link>
              <Link className="btn btn-secondary" to={`/verify?id=${a.id}`}>
                Verify document hash
              </Link>
            </div>
          </Card>
          <Card className="p-6">
            <h3 className="font-semibold">Payment receipts</h3>
            {payments.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No confirmed rent payments.
              </p>
            ) : (
              payments.map((p) => (
                <div className="receipt" key={p.period.toString()}>
                  <span>Period {p.period.toString()}</span>
                  <b>{eth(p.amount)}</b>
                  <small>{date(p.paidAt)}</small>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
function Detail({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <small>{k}</small>
      <strong className="break-all">{v}</strong>
    </div>
  );
}
