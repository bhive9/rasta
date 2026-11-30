"use client";

// Shared driver/customer session state for the single-browser demo.
// Plain React context; localStorage only for the offline-steps cache.

import { createContext, useContext, useEffect, useState } from "react";
import type { Step } from "@/lib/translate";

export type View = "driver" | "customer";

export type Ping = {
  quote: string; // driver's spoken line
  landmark?: string;
  lat?: number;
  lng?: number;
};

export type Session = {
  view: View;
  setView: (v: View) => void;
  ping: Ping | null;
  setPing: (p: Ping | null) => void;
  steps: Step[];
  setSteps: (s: Step[]) => void;
  done: boolean;
  setDone: (d: boolean) => void;
  /** Driver tapped through the last step. */
  arrived: boolean;
  setArrived: (a: boolean) => void;
  /** Index of the driver's current step card. */
  current: number;
  setCurrent: (i: number) => void;
  /** Customer asked to re-describe after driver tapped No. */
  redescribe: boolean;
  setRedescribe: (r: boolean) => void;
};

const Ctx = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession outside provider");
  return s;
}

const CACHE_KEY = "rasta.steps";

export function useSessionState(): Session {
  const [view, setView] = useState<View>("driver");
  const [ping, setPing] = useState<Ping | null>(null);
  const [steps, setStepsState] = useState<Step[]>([]);
  const [done, setDone] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [current, setCurrent] = useState(0);
  const [redescribe, setRedescribe] = useState(false);

  // offline cache: read on load, write on change
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) setStepsState(JSON.parse(raw));
    } catch {}
  }, []);
  const setSteps = (s: Step[]) => {
    setStepsState(s);
    setArrived(false);
    setCurrent(0);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(s));
    } catch {}
  };

  return { view, setView, ping, setPing, steps, setSteps, done, setDone, arrived, setArrived, current, setCurrent, redescribe, setRedescribe };
}

export { Ctx as SessionContext };
