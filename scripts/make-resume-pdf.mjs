// Renders the site's resume view to public/Raymond_Yang_Resume.pdf, so every
// device downloads the exact same one-page file instead of printing its own.
// Also renders the in-person version (no hyperlinks, for handing out on paper)
// to resume/Raymond_Yang_Resume_In_Person.pdf, which the site does not serve.
//
//   npm run resume-pdf
//
// Needs a Chromium browser. Uses Edge or Chrome if found; set BROWSER to override.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const PORT = 4631;
const OUTPUTS = [
  { hash: "resume", out: resolve("public/Raymond_Yang_Resume.pdf") },
  { hash: "resume-in-person", out: resolve("resume/Raymond_Yang_Resume_In_Person.pdf") },
];
const candidates = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browser = candidates.find((path) => existsSync(path));
if (!browser) throw new Error("No Chromium browser found. Set the BROWSER environment variable.");

mkdirSync("public", { recursive: true });
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
spawnSync(npx, ["vite", "build"], { stdio: "inherit", shell: true });

const server = spawn(npx, ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", shell: true });
try {
  for (let i = 0; i < 40; i += 1) {
    try {
      if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  for (const { hash, out } of OUTPUTS) {
    const result = spawnSync(browser, [
      "--headless=new",
      "--disable-gpu",
      "--no-pdf-header-footer",
      "--virtual-time-budget=6000",
      `--print-to-pdf=${out}`,
      `http://localhost:${PORT}/#${hash}`,
    ]);
    if (result.status !== 0 || !existsSync(out)) throw new Error(`The browser did not produce ${out}.`);
    // A page that failed to render still prints, as a blank PDF of about 1 KB.
    if (statSync(out).size < 20_000) throw new Error(`${out} looks blank.`);
    console.log(`wrote ${out} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
  }
} finally {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"]);
  else server.kill();
}
