"use client";

import { SessionContext, useSessionState, type View } from "./session";
import DriverView from "./driver-view";
import CustomerView from "./customer-view";

export default function RastaApp() {
  const session = useSessionState();

  return (
    <SessionContext.Provider value={session}>
      <main className="rasta-shell">
        <a className="skip-link" href="#view-content">Skip to directions</a>
        <header className="app-header">
          <span className="wordmark">Rasta<span className="wordmark-route" aria-hidden="true" /></span>
          <div className="view-switch" role="group" aria-label="Demo view">
            {(["driver", "customer"] as View[]).map((view) => (
              <button key={view} onClick={() => session.setView(view)} aria-pressed={session.view === view}>
                {view === "driver" ? "Driver" : "Customer"}
              </button>
            ))}
          </div>
        </header>
        <div id="view-content" tabIndex={-1} className="view-content" key={session.view}>
          {session.view === "driver" ? <DriverView /> : <CustomerView />}
        </div>
      </main>
    </SessionContext.Provider>
  );
}
