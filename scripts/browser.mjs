#!/usr/bin/env node
// ☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™
// Small CDP driver for the logged-in Chromium inside the VNC desktop.
// Usage: node browser.mjs <command> [args...]
//   tabs                       list open pages
//   goto <url>                 navigate the DeepSeek tab (or first page)
//   eval <js-expression>       evaluate JS, print JSON result
//   text [selector]            document/element innerText
//   click <selector>           click an element via JS
//   type <selector> <text>     set an input value + fire input/change events
//   screenshot <path>          save a PNG of the page
//   cookies [domain-substr]    list cookies (optionally filtered)
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";

const CDP = `http://127.0.0.1:${process.env.SHEN_DEEPSEEK_CDP_PORT || "9222"}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const [cmd, ...args] = process.argv.slice(2);

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pending = new Map();
    let seq = 0;
    ws.onopen = () => resolve({ send, close: () => ws.close() });
    ws.onerror = (e) => reject(new Error(`CDP websocket error: ${e?.message || e}`));
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
      }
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

async function page() {
  const targets = await (await fetch(`${CDP}/json/list`)).json();
  const t = targets.find((t) => t.type === "page" && t.url.includes("chat.deepseek.com"))
         || targets.find((t) => t.type === "page");
  if (!t) throw new Error("No page target found");
  return t;
}

const print = (v) => console.log(typeof v === "string" ? v : JSON.stringify(v, null, 2));

(async () => {
  if (cmd === "tabs") {
    const targets = await (await fetch(`${CDP}/json/list`)).json();
    return print(targets.filter((t) => t.type === "page").map((t) => ({ url: t.url, title: t.title })));
  }
  if (!cmd) throw new Error("Usage: node browser.mjs <tabs|goto|eval|text|click|type|screenshot|cookies> ...");
  const target = await page();
  const { send, close } = await connect(target.webSocketDebuggerUrl);
  await send("Runtime.enable");
  await send("Page.enable");

  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true, userGesture: true,
    });
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.text + " " + JSON.stringify(r.exceptionDetails.exception?.description || ""));
    return r?.result?.value;
  };

  let result;
  switch (cmd) {
    case "goto": {
      const url = args[0];
      if (!url) throw new Error("goto needs a URL");
      await send("Page.navigate", { url });
      await sleep(3500);
      result = { url, title: await evaluate("document.title"), current: await evaluate("location.href") };
      break;
    }
    case "eval":
      result = await evaluate(args.join(" "));
      break;
    case "text": {
      const sel = args[0] ? JSON.stringify(args[0]) : "null";
      result = await evaluate(`((${sel}) ? (document.querySelector(${sel})?.innerText ?? null) : document.body.innerText)`);
      break;
    }
    case "click": {
      if (!args[0]) throw new Error("click needs a selector");
      const sel = JSON.stringify(args[0]);
      result = await evaluate(`(() => { const e = document.querySelector(${sel}); if (!e) return "NOT_FOUND"; e.click(); return "clicked"; })()`);
      break;
    }
    case "type": {
      const [sel, text] = args;
      if (!sel || text === undefined) throw new Error("type needs selector and text");
      result = await evaluate(`(() => {
        const e = document.querySelector(${JSON.stringify(sel)});
        if (!e) return "NOT_FOUND";
        const v = ${JSON.stringify(text)};
        const proto = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(e, v);
        e.dispatchEvent(new Event("input", {bubbles:true}));
        e.dispatchEvent(new Event("change", {bubbles:true}));
        return "typed";
      })()`);
      break;
    }
    case "screenshot": {
      const path = args[0] || `${homedir()}/shen-shot.png`;
      const r = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(path, Buffer.from(r.data, "base64"));
      result = { saved: path };
      break;
    }
    case "cookies": {
      const { cookies = [] } = await send("Network.getAllCookies");
      const filter = args[0]?.toLowerCase();
      result = cookies.filter((c) => !filter || c.domain.toLowerCase().includes(filter))
        .map(({ name, domain, path }) => ({ name, domain, path }));
      break;
    }
    default:
      throw new Error(`Unknown command: ${cmd}`);
  }
  print(result);
  close();
})().catch((e) => { console.error(`[browser] ${e.message}`); process.exit(1); });
