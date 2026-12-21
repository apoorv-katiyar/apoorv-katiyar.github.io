import { exec } from "child_process";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 8000;
const ROOT = path.join(__dirname, "../dist");

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".xml": "application/xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function build() {
  return new Promise((resolve, reject) => {
    exec("node scripts/build.js", (error, stdout, stderr) => {
      console.log(stdout);
      if (stderr) console.error(stderr);
      if (error) return reject(error);
      resolve();
    });
  });
}

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Not Found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
}

function startServer() {
  const server = http.createServer((req, res) => {
    const requestPath = decodeURIComponent(req.url.split("?")[0]);
    let filePath = path.join(ROOT, requestPath);

    // Prevent path traversal outside of ROOT
    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      res.end("403 Forbidden");
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (!err && stats.isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!path.extname(filePath) && err) {
        // No extension and not found as-is — try appending .html
        filePath += ".html";
      }
      serveFile(filePath, res);
    });
  });

  server.listen(PORT, () => {
    console.log("\n🚀 Development server running at:");
    console.log(`📍 http://localhost:${PORT}\n`);
    console.log("Press Ctrl+C to stop\n");
  });
}

console.log("🔨 Building project...\n");

build()
  .then(startServer)
  .catch((error) => {
    console.error("Build failed:", error);
    process.exit(1);
  });
