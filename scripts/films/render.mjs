// Usage (from the repo root; see README.md for setup):
//   node scripts/films/render.mjs still <film> <scene> <out-dir> <seconds...>   quick previews
//   node scripts/films/render.mjs film <film> <scene> <out-without-extension>   final .mp4 and poster .jpg
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [mode, film, scene, out, ...times] = process.argv.slice(2);
if (!["still", "film"].includes(mode) || !out) throw new Error("See the usage notes at the top of render.mjs");
const FPS = 24, WORKERS = +(process.env.WORKERS ?? 3);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

const server = http.createServer((req, res) => {
  const file = path.join(process.cwd(), decodeURIComponent(new URL(req.url, "http://x").pathname));
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { "content-type": types[path.extname(file)] ?? "text/plain" });
    res.end(data);
  });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
// One browser per page: pages in the same browser share a single software-rendering process and would queue.
const browsers = [];
async function open(scale) {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: scale });
  page.setDefaultTimeout(180_000);
  page.on("pageerror", (e) => { console.error(e.message); process.exit(1); });
  await page.goto(`http://127.0.0.1:${server.address().port}/scripts/films/${film}/film.html?scene=${scene}`);
  await page.waitForFunction("window.ready");
  return page;
}
const shot = async (page, t, file) => {
  await page.evaluate((s) => window.seek(s), t);
  await page.screenshot({ path: file, type: "jpeg", quality: 96 });
};

if (mode === "still") {
  fs.mkdirSync(out, { recursive: true });
  const page = await open(1);
  for (const t of times) await shot(page, +t, path.join(out, `${scene}-${t}.jpg`));
} else {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), "film-"));
  const pages = await Promise.all(Array.from({ length: WORKERS }, () => open(1.5)));
  const { D, poster } = await pages[0].evaluate("({ D: window.D, poster: window.poster })");
  const total = Math.round(D * FPS);
  let next = 0;
  await Promise.all(pages.map(async (page) => {
    while (next < total) {
      const i = next++;
      await shot(page, i / FPS, path.join(frames, `${String(i).padStart(4, "0")}.jpg`));
      if (i % 24 === 0) console.log(`scene ${scene}: ${i}/${total}`);
    }
  }));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(process.env.FFMPEG ?? "ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(frames, "%04d.jpg"),
    "-c:v", "libx264", "-crf", "19", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${out}.mp4`]);
  fs.copyFileSync(path.join(frames, `${String(Math.round(poster * FPS)).padStart(4, "0")}.jpg`), `${out}.jpg`);
  fs.rmSync(frames, { recursive: true });
}
await Promise.all(browsers.map((b) => b.close()));
server.close();
