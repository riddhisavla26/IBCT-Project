import type { Property } from "../types";
export const seedProperties: Property[] = [
  {
    id: "azure-loft",
    title: "Azure Skyline Loft",
    location: "Bandra West, Mumbai",
    description:
      "Sunlit two-bedroom loft with a skyline terrace, secure access and a quiet work alcove.",
    rentEth: "0.012",
    depositEth: "0.024",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=80",
    landlord: "0x0000000000000000000000000000000000000001",
    createdAt: 1,
  },
  {
    id: "violet-studio",
    title: "Violet Garden Studio",
    location: "Powai, Mumbai",
    description:
      "Efficient furnished studio near the lake with garden views and fiber connectivity.",
    rentEth: "0.008",
    depositEth: "0.016",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=80",
    landlord: "0x0000000000000000000000000000000000000002",
    createdAt: 2,
  },
  {
    id: "harbor-home",
    title: "Harbor Quiet Home",
    location: "Nerul, Navi Mumbai",
    description:
      "A calm three-room home with harbor light, modular kitchen and transit access.",
    rentEth: "0.01",
    depositEth: "0.02",
    image:
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1400&q=80",
    landlord: "0x0000000000000000000000000000000000000003",
    createdAt: 3,
  },
];
export const loadProperties = (): Property[] => {
  try {
    const x = localStorage.getItem("rentchain.properties");
    return x ? JSON.parse(x) : seedProperties;
  } catch {
    return seedProperties;
  }
};
export const saveProperties = (p: Property[]) =>
  localStorage.setItem("rentchain.properties", JSON.stringify(p));
