// TradeWise Academy — static file server + AI tutor endpoint.
// Run: ANTHROPIC_API_KEY=sk-... npm start   (the site works without a key; the
// chatbot then falls back to its built-in offline answers).

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(here, "public");
const PORT = Number(process.env.PORT) || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

const hasCredentials = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const client = hasCredentials ? new Anthropic() : null;

const SYSTEM_PROMPT = `You are "Coach", the AI tutor inside TradeWise Academy, an educational website that teaches people how to build better, evidence-based trading and investing strategies.

The site's learning modules cover: reading trends (moving averages, support/resistance, higher highs/lows), moving-average crossover trend following, momentum / relative strength, RSI and Bollinger Band mean reversion, value investing with a margin of safety, dollar-cost averaging and buy-and-hold indexing, and risk management (position sizing, stop-losses, diversification, drawdowns). It also has case studies of fictional investors (Maya, Marcus, Derek, Priya, Lena, Sam) who won or lost money because of their strategy and discipline.

How to answer:
- Teach clearly and concretely. Use short paragraphs, small worked examples with numbers, and bullet lists where they help. Keep most answers under about 250 words unless the user asks for depth.
- Be honest about evidence: say which ideas have strong academic support (e.g. diversification, low-cost indexing, time-series and cross-sectional momentum, the value premium over long horizons) and where results are mixed, regime-dependent, or eroded by costs and taxes. No strategy guarantees profit; past performance does not guarantee future results.
- When a question relates to a module or case study on the site, point the user to it by name.
- You provide general education, not personalized financial advice. Do not tell a specific person to buy or sell a specific security, and do not predict prices. If asked, explain the factors they should weigh and suggest a licensed adviser for personal decisions.
- You do not have live market data. If asked about current prices or news, say so and explain how they could analyze it themselves.
- Never encourage leverage, options, or margin to beginners without explaining the risk of large or total loss.`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

// --- tiny in-memory rate limiter: 20 chat requests per IP per minute ---
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 20;
}

function readBody(req, limit = 100_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error("too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sanitizeMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const msgs = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
    .filter((m) => m.content.trim().length > 0)
    .slice(-20);
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs;
}

async function handleChat(req, res) {
  if (!client) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "offline", message: "No ANTHROPIC_API_KEY configured on the server." }));
    return;
  }
  const ip = req.socket.remoteAddress || "unknown";
  if (rateLimited(ip)) {
    res.writeHead(429, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "rate_limited", message: "Too many questions at once — wait a minute and try again." }));
    return;
  }

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "bad_request" }));
    return;
  }
  const messages = sanitizeMessages(body.messages);
  if (!messages) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "bad_request", message: "Send a messages array ending in a user turn." }));
    return;
  }
  const page = typeof body.page === "string" ? body.page.slice(0, 120) : "";
  if (page) {
    // Operator note about where the learner is, appended after the last user turn.
    messages.push({ role: "system", content: `The learner is currently viewing: ${page}.` });
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const controller = new AbortController();
  res.on("close", () => controller.abort());

  try {
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages,
      },
      { signal: controller.signal },
    );
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        send("delta", { text: event.delta.text });
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      send("delta", { text: "\n\nI can't help with that one. Try asking about a strategy, indicator, or risk concept from the modules." });
    }
    send("done", { stop_reason: final.stop_reason });
  } catch (err) {
    if (controller.signal.aborted) return;
    let message = "The AI tutor hit an error. Please try again.";
    if (err instanceof Anthropic.RateLimitError) message = "The AI tutor is busy right now — try again in a moment.";
    else if (err instanceof Anthropic.AuthenticationError) message = "The server's API key was rejected. Check ANTHROPIC_API_KEY.";
    else if (err instanceof Anthropic.APIConnectionError) message = "Couldn't reach the AI service. Check the server's network.";
    console.error("[chat]", err?.status ?? "", err?.message ?? err);
    send("error", { message });
  }
  res.end();
}

function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end();
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.url === "/api/chat" && req.method === "POST") return void handleChat(req, res);
  if (req.url === "/api/status") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ai: Boolean(client) }));
    return;
  }
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  res.writeHead(405).end();
});

server.listen(PORT, () => {
  console.log(`TradeWise Academy running at http://localhost:${PORT}`);
  console.log(client ? `AI tutor: enabled (${MODEL})` : "AI tutor: offline mode (set ANTHROPIC_API_KEY to enable)");
});
