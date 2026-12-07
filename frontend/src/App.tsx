import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Landing } from "./pages/Landing";
import { Explore, PropertyDetails, CreateProperty } from "./pages/Properties";
import {
  Dashboard,
  LandlordDashboard,
  TenantDashboard,
} from "./pages/Dashboards";
import {
  Agreements,
  AgreementDetails,
  CreateAgreement,
  PendingAgreements,
} from "./pages/Agreements";
import { Payments, PaymentHistory } from "./pages/Payments";
import { Escrow } from "./pages/Escrow";
import { Verify } from "./pages/Verify";
import { Activity } from "./pages/Activity";
import { SettingsPage, ConnectWallet, About, NotFound } from "./pages/Utility";
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="connect" element={<ConnectWallet />} />
        <Route path="explore" element={<Explore />} />
        <Route path="properties/new" element={<CreateProperty />} />
        <Route path="properties/:id" element={<PropertyDetails />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="dashboard/landlord" element={<LandlordDashboard />} />
        <Route path="dashboard/tenant" element={<TenantDashboard />} />
        <Route path="agreements" element={<Agreements />} />
        <Route path="agreements/new" element={<CreateAgreement />} />
        <Route path="agreements/pending" element={<PendingAgreements />} />
        <Route path="agreements/:id" element={<AgreementDetails />} />
        <Route path="payments" element={<Payments />} />
        <Route path="payments/history" element={<PaymentHistory />} />
        <Route path="escrow" element={<Escrow />} />
        <Route path="verify" element={<Verify />} />
        <Route path="activity" element={<Activity />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
