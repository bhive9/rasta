"use client";

import { SessionContext, useSessionState, type View } from "./session";
import DriverView from "./driver-view";
import CustomerView from "./customer-view";
import { cn } from "@/lib/utils";

export default function RaastaApp() {
  const session = useSessionState();

  return (
    <SessionContext.Provider value={session}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-black text-white">
        <header className="flex items-center justify-between px-4 py-3">
          <span className="text-lg font-bold tracking-tight">Raasta</span>
          {/* demo toggle */}
          <div className="flex rounded-full border border-white/20 p-0.5 text-xs font-semibold">
            {(["driver", "customer"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => session.setView(v)}
                className={cn(
                  "rounded-full px-3 py-1.5 capitalize transition-colors",
                  session.view === v ? "bg-white text-black" : "text-white/60"
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          {session.view === "driver" ? <DriverView /> : <CustomerView />}
        </div>
      </main>
    </SessionContext.Provider>
  );
}
