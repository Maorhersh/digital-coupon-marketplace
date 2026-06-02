import { useState } from "react";
import { AdminPanel } from "./components/AdminPanel";
import { CustomerPanel } from "./components/CustomerPanel";

type Mode = "customer" | "admin";

export default function App() {
  const [mode, setMode] = useState<Mode>("customer");
  // Admin session is lifted here so it survives tab switches. (Switching tabs
  // unmounts the panel, so keeping this state in App preserves the login.)
  const [adminToken, setAdminToken] = useState("");
  const [adminAuthed, setAdminAuthed] = useState(false);

  return (
    <div className="app">
      <header className="header">
        <h1>Coupon Marketplace</h1>
        <nav className="tabs">
          <button className={mode === "customer" ? "tab active" : "tab"} onClick={() => setMode("customer")}>
            Customer
          </button>
          <button className={mode === "admin" ? "tab active" : "tab"} onClick={() => setMode("admin")}>
            Admin
          </button>
        </nav>
      </header>

      <main className="content">
        {mode === "customer" ? (
          <CustomerPanel />
        ) : (
          <AdminPanel
            token={adminToken}
            setToken={setAdminToken}
            authed={adminAuthed}
            setAuthed={setAdminAuthed}
          />
        )}
      </main>
    </div>
  );
}
