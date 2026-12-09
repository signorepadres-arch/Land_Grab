"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";

interface Miss {
  promptId: string;
  q: string;
  cat: string | null;
  text: string;
  norm: string;
  count: number;
  lastDate: string;
  entries: string[];
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Request failed"), { status: res.status });
  return data as T;
}

export function AdminMisses() {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [misses, setMisses] = useState<Miss[]>([]);
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await call<{ misses: Miss[] }>("/api/admin/misses");
      setMisses(d.misses);
      setState("ready");
    } catch (e) {
      if ((e as { status?: number }).status === 401) setState("login");
      else setMsg((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await call("/api/admin/login", { password });
      await load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  if (state === "loading") return <p className="pt-10 text-ink-soft">Loading…</p>;
  if (state === "login") {
    return (
      <form onSubmit={login} className="pt-10 max-w-sm grid gap-3">
        <h1 className="font-display font-bold text-[26px]">Admin</h1>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" className="h-11 rounded-lg border border-line bg-white/80 px-3" autoFocus />
        <button className="h-11 rounded-lg bg-ink text-paper font-semibold">Log in</button>
        {msg && <p className="text-oxblood text-[14px]">{msg}</p>}
      </form>
    );
  }

  return (
    <div className="pt-2">
      <h1 className="font-display font-bold text-[28px]">Rejected answers</h1>
      <p className="text-[13.5px] text-ink-soft mt-1">
        The most common wrong answers from the last 14 days. <strong>Accept</strong> adds it to the prompt for future maps and today&apos;s map right away. If it&apos;s just another
        spelling of an existing answer, pick that answer so it doesn&apos;t count as a separate one on fortresses and caravans.
      </p>
      {msg && <p className="mt-3 text-oxblood text-[14px]">{msg}</p>}
      {misses.length === 0 && <p className="mt-6 text-ink-soft">Nothing to review.</p>}
      <ul className="mt-4 grid gap-2">
        {misses.map((m) => (
          <MissRow
            key={`${m.promptId}|${m.norm}`}
            m={m}
            onDone={() => setMisses((list) => list.filter((x) => !(x.promptId === m.promptId && x.norm === m.norm)))}
            onError={setMsg}
          />
        ))}
      </ul>
    </div>
  );
}

function MissRow({ m, onDone, onError }: { m: Miss; onDone: () => void; onError: (s: string) => void }) {
  const [text, setText] = useState(m.text);
  const [aliasOf, setAliasOf] = useState("");
  const [busy, setBusy] = useState(false);
  const listId = `entries-${m.promptId}-${m.norm}`;

  async function act(action: "accept" | "dismiss") {
    setBusy(true);
    try {
      await call("/api/admin/misses", { action, promptId: m.promptId, text, norm: m.norm, aliasOf: aliasOf || null });
      onDone();
    } catch (e) {
      onError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <li className="rounded-[var(--radius-card)] border border-line bg-paper px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] text-ink-soft">
          <span className="uppercase tracking-wider font-semibold">{m.cat}</span> · {m.q}
        </p>
        <span className="text-[12px] text-ink-soft shrink-0">
          ×{m.count} · {m.lastDate}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-line bg-white/80 px-2.5 font-semibold" />
        <input
          value={aliasOf}
          onChange={(e) => setAliasOf(e.target.value)}
          list={listId}
          placeholder="New answer (or spelling of…)"
          className="h-9 w-56 max-w-full rounded-md border border-line bg-white/80 px-2.5 text-[14px]"
        />
        <datalist id={listId}>
          {m.entries.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
        <button disabled={busy} onClick={() => act("accept")} className="h-9 px-3 rounded-md bg-land text-paper text-[14px] font-semibold inline-flex items-center gap-1 disabled:opacity-50">
          <Check size={15} /> Accept
        </button>
        <button disabled={busy} onClick={() => act("dismiss")} className="h-9 px-3 rounded-md border border-line text-[14px] font-semibold inline-flex items-center gap-1 disabled:opacity-50">
          <X size={15} /> Dismiss
        </button>
      </div>
    </li>
  );
}
