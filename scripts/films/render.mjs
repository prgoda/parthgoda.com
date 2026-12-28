// Usage: node scripts/films/render.mjs <film-dir> <scene> <output-without-extension>
// Needs: npm i --no-save three@0.170.0 @fontsource-variable/playfair-display @fontsource-variable/inter playwright, plus ffmpeg on PATH (or FFMPEG=/path).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [film, scene, output] = process.argv.slice(2);
const FPS = 24;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

const server = http.createServer((req, res) => {
  const file = path.join(process.cwd(), decodeURIComponent(new URL(req.url, "http://x").pathname));
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { "content-type": types[path.extname(file)] ?? "text/plain" });
    res.end(data);
  });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const frames = fs.mkdtempSync(path.join(os.tmpdir(), "film-"));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1.5 });
await page.goto(`http://127.0.0.1:${server.address().port}/${film}/film.html?scene=${scene}`);
await page.waitForFunction("window.ready");
const total = Math.round((await page.evaluate("window.D")) * FPS);
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.seek(t), i / FPS);
  await page.screenshot({ path: path.join(frames, `${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 96 });
}
await browser.close();
server.close();

execFileSync(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(frames, "%04d.jpg"),
  "-c:v", "libx264", "-crf", "21", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${output}.mp4`]);
fs.rmSync(frames, { recursive: true });
