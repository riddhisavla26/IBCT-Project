import { ethers } from "ethers";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Page } from "../components/Layout";
import { Badge, Button, Card, Empty, toast } from "../components/UI";
import { useData } from "../context/DataContext";
import { useWallet } from "../context/WalletContext";
export function Explore() {
  const { properties } = useData();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("new");
  const shown = useMemo(
    () =>
      properties
        .filter((p) =>
          (p.title + " " + p.location).toLowerCase().includes(q.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "low"
            ? +a.rentEth - +b.rentEth
            : sort === "high"
              ? +b.rentEth - +a.rentEth
              : b.createdAt - a.createdAt,
        ),
    [properties, q, sort],
  );
  return (
    <Page
      eyebrow="Off-chain marketplace"
      title="Find a place worth calling home."
      copy="Listings and images are browser-local metadata. A listing becomes an on-chain relationship only after a landlord submits an agreement transaction."
      actions={
        <Link to="/properties/new" className="btn btn-primary">
          <Plus size={16} />
          List property
        </Link>
      }
    >
      <div className="filterbar">
        <label>
          <Search />
          <input
            placeholder="Search title or location"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label>
          <SlidersHorizontal />
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="new">Newest</option>
            <option value="low">Rent: low to high</option>
            <option value="high">Rent: high to low</option>
          </select>
        </label>
      </div>
      <div className="property-grid">
        {shown.map((p) => (
          <Link key={p.id} to={`/properties/${p.id}`} className="property-card">
            <img src={p.image} alt="" />
            <div className="p-5">
              <div className="flex items-center justify-between">
                <Badge>Available</Badge>
                <span className="text-xs text-slate-500">Off-chain</span>
              </div>
              <h3>{p.title}</h3>
              <p className="location">
                <MapPin />
                {p.location}
              </p>
              <div className="property-price">
                <b>{p.rentEth} ETH</b>
                <span>/ month</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </Page>
  );
}
export function PropertyDetails() {
  const { id } = useParams();
  const { properties } = useData();
  const p = properties.find((x) => x.id === id);
  if (!p)
    return (
      <Page
        eyebrow="Property"
        title="Listing not found"
        copy="This browser does not contain that off-chain listing."
      >
        <Empty title="No listing" copy="Return to Explore Properties." />
      </Page>
    );
  return (
    <Page
      eyebrow="Property details"
      title={p.title}
      copy={p.location}
      actions={
        <Link to="/explore" className="btn btn-secondary">
          <ArrowLeft size={16} />
          Explore
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.4fr_.8fr]">
        <Card className="overflow-hidden">
          <img
            className="h-[420px] w-full object-cover"
            src={p.image}
            alt={p.title}
          />
          <div className="p-7">
            <h2 className="text-xl font-semibold">About this property</h2>
            <p className="mt-3 leading-7 text-slate-400">{p.description}</p>
          </div>
        </Card>
        <Card className="h-fit p-7">
          <p className="eyebrow">Rental terms</p>
          <div className="mt-5 space-y-5">
            <div>
              <small>Monthly rent</small>
              <strong>{p.rentEth} ETH</strong>
            </div>
            <div>
              <small>Security deposit</small>
              <strong>{p.depositEth} ETH</strong>
            </div>
            <div>
              <small>Landlord wallet</small>
              <code className="break-all">{p.landlord}</code>
            </div>
          </div>
          <Link
            className="btn btn-primary mt-7 w-full"
            to={`/agreements/new?property=${p.id}`}
          >
            Create agreement
          </Link>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Contact and rental intent are off-chain. Only the signed agreement
            transaction creates on-chain obligations.
          </p>
        </Card>
      </div>
    </Page>
  );
}
const schema = z.object({
  title: z.string().min(3),
  location: z.string().min(3),
  description: z.string().min(20),
  rentEth: z.string().refine((v) => +v > 0, "Must be positive"),
  depositEth: z.string().refine((v) => +v > 0, "Must be positive"),
  image: z.string().url(),
});
type Form = z.infer<typeof schema>;
export function CreateProperty() {
  const { account } = useWallet();
  const { addProperty } = useData();
  const nav = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      image:
        "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1400&q=80",
    },
  });
  const submit = (v: Form) => {
    const id = `${v.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
    addProperty({ ...v, id, landlord: account, createdAt: Date.now() });
    toast("Property listing saved off-chain in this browser");
    nav(`/properties/${id}`);
  };
  return (
    <Page
      eyebrow="Marketplace metadata"
      title="Create a property listing"
      copy="This listing is stored off-chain in this browser. Do not enter identity documents or sensitive personal information."
    >
      <form className="form-card" onSubmit={handleSubmit(submit)}>
        <div className="field-grid">
          <Field label="Property title" error={errors.title?.message}>
            <input {...register("title")} />
          </Field>
          <Field label="Location" error={errors.location?.message}>
            <input {...register("location")} />
          </Field>
          <Field
            label="Monthly rent (test ETH)"
            error={errors.rentEth?.message}
          >
            <input type="number" step="0.0001" {...register("rentEth")} />
          </Field>
          <Field
            label="Security deposit (test ETH)"
            error={errors.depositEth?.message}
          >
            <input type="number" step="0.0001" {...register("depositEth")} />
          </Field>
        </div>
        <Field label="Description" error={errors.description?.message}>
          <textarea rows={5} {...register("description")} />
        </Field>
        <Field label="Image URL" error={errors.image?.message}>
          <input {...register("image")} />
        </Field>
        <Button disabled={!account}>
          {account ? "Save off-chain listing" : "Connect wallet first"}
        </Button>
      </form>
    </Page>
  );
}
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <em>{error}</em>}
    </label>
  );
}
