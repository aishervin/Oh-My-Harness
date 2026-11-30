#!/usr/bin/env node
// ☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™
// Capture the logged-in DeepSeek web session over CDP and hand it to the bridge.
// Requires Node >= 22 (global WebSocket). Run after logging in via vnc-start.sh.
import { writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HOME_DIR = process.env.SHEN_DEEPSEEK_HOME || join(homedir(), ".config/shen-deepseek");
const OUT = join(HOME_DIR, "session.json");
const PORT = process.env.SHEN_DEEPSEEK_PORT || "8202";
const CDP = `http://127.0.0.1:${process.env.SHEN_DEEPSEEK_CDP_PORT || "9222"}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    const events = [];
    let seq = 0;
    ws.onopen = () => resolve({ send, events, close: () => ws.close() });
    ws.onerror = (e) => reject(new Error(`CDP websocket error: ${e?.message || e}`));
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
      } else if (msg.method) events.push(msg);
    };
    function send(method, params = {}) {
      const id = ++seq;
      return new Promise((res, rej) => {
        pending.set(id, { resolve: res, reject: rej });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
  });
}

(async () => {
  const targets = await (await fetch(`${CDP}/json/list`)).json();
  const page = targets.find((t) => t.type === "page" && t.url.includes("chat.deepseek.com"))
            || targets.find((t) => t.type === "page");
  if (!page) throw new Error("No Chromium page found — run vnc-start.sh first");
  console.log(`[capture] page: ${page.url}`);

  const { send, events, close } = await connect(page.webSocketDebuggerUrl);
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Page.enable");

  // Reload so DeepSeek re-emits /api/v0/* requests carrying its real headers.
  await send("Page.reload", { ignoreCache: false }).catch(() => {});
  console.log("[capture] reloading to sniff request headers…");
  await sleep(9000);

  const captured = {};
  for (const ev of events) {
    if (ev.method !== "Network.requestWillBeSent") continue;
    const req = ev.params?.request || {};
    if (!String(req.url || "").includes("deepseek.com/api/")) continue;
    for (const [k, v] of Object.entries(req.headers || {})) {
      const lk = k.toLowerCase();
      if (/^(authorization|x-client-|x-device-id|user-agent|accept-language|origin|referer|content-type|charset)$/.test(lk)
          || lk.startsWith("x-client-")) captured[lk] = v;
    }
  }

  const probe = await send("Runtime.evaluate", {
    expression: `(() => {
      const out = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /token|auth|session|user/i.test(k)) out[k] = localStorage.getItem(k);
      }
      return { keys: out, cookie: document.cookie, url: location.href };
    })()`,
    returnByValue: true,
  });
  const info = probe?.result?.value || {};
  let lsToken = "";
  try {
    const raw = info.keys?.userToken;
    if (raw) {
      const parsed = JSON.parse(raw);
      lsToken = parsed?.value || "";
    }
  } catch { /* ignore */ }
  if (!lsToken) {
    lsToken = Object.values(info.keys || {}).find(
      (v) => typeof v === "string" && /^(Bearer\s+)?ey[A-Za-z0-9_-]+\./i.test(v)
    ) || "";
  }

  const cookieJar = Object.fromEntries(
    String(info.cookie || "").split(";").filter(Boolean).map((c) => {
      const i = c.indexOf("=");
      return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))];
    })
  );
  const { cookies: allCookies = [] } = await send("Network.getAllCookies");

  const auth = String(
    captured.authorization || lsToken ||
    cookieJar.user_token || cookieJar.token || ""
  ).replace(/^Bearer\s+/i, "").trim();

  if (!auth && !allCookies.length) {
    console.error("[capture] NO SESSION FOUND — log in first at http://127.0.0.1:6080/vnc.html");
    close();
    process.exit(2);
  }

  const session = {
    captured_at: new Date().toISOString(),
    page: info.url || page.url,
    authorization: auth,
    cookies: allCookies.map(({ name, value, domain, path }) => ({ name, value, domain, path })),
    headers: captured,
    localStorage: info.keys || {},
  };
  writeFileSync(OUT, JSON.stringify(session, null, 2), { mode: 0o600 });
  chmodSync(OUT, 0o600);
  console.log(`[capture] saved ${OUT}`);
  console.log(`[capture] token=${auth ? auth.slice(0, 12) + "…" : "none"} cookies=${session.cookies.length}`);
  console.log(`[capture] sniffed headers: ${Object.keys(captured).join(", ") || "none"}`);

  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/admin/reload`, { method: "POST" });
    console.log(`[capture] bridge reload: ${r.status} ${(await r.text()).slice(0, 80)}`);
  } catch (e) {
    console.log(`[capture] bridge reload skipped: ${e.message}`);
  }
  close();
})().catch((e) => { console.error("[capture] failed:", e.message); process.exit(1); });
