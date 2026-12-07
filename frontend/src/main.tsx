import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { WalletProvider } from "./context/WalletContext";
import { DataProvider } from "./context/DataContext";
import App from "./App";
import "./styles/index.css";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <WalletProvider>
        <DataProvider>
          <App />
        </DataProvider>
      </WalletProvider>
    </BrowserRouter>
  </StrictMode>,
);
