// Local test server: serves /public and runs the Pages Function for /api/*.
// Usage: node tests/devserver.mjs [port]   (uses mock AI and mock sign-in)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { onRequest } from "../functions/api/[[path]].js";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const port = Number(process.argv[2] || 8788);
export const env = {
  MOCK_AI: "1",
  MOCK_AUTH: "1",
  OWNER_EMAIL: "anjan@example.com",
  ALLOWED_EMAILS: "tester@example.com, friend@example.com",
  USER_DAILY_TOKENS: "40000",
};
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname.startsWith("/api/")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const request = new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
    const r = await onRequest({ request, env });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  if (p === "/" || p === "") p = "/index.html";
  try {
    const data = await readFile(join(root, p));
    res.writeHead(200, { "Content-Type": types[extname(p)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
}).listen(port, () => console.log("Venu dev server on http://localhost:" + port));
