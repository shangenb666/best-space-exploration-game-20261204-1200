// STARWARDEN — the program that hands the game in (Node 22+, standard library only).
// It regenerates the four screenshots from the game itself (serve.ts + headless Chromium
// over CDP, each ?shot= scene staged deterministically), copies game/ and screenshots/
// to the output directory, and writes dossier.json with the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output. The run is
// deterministic: the same repository always writes the same bytes — run it twice and
// compare. If no Chromium can be found, the screenshots already in screenshots/ are
// reused instead of regenerated, and the run says so.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (the kit starter's reference/gate.json): only text_max_bytes
// shapes the bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface ShotSpec {
  name: string;
  query: string;
}

function readShots(): ShotSpec[] {
  const parsed: unknown = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf-8'));
  if (!Array.isArray(parsed)) throw new Error('main.ts: shots.json is not an array');
  return parsed.map((entry) => {
    const shot = entry as { name?: unknown; query?: unknown };
    if (typeof shot.name !== 'string' || typeof shot.query !== 'string') {
      throw new Error('main.ts: shots.json holds an entry without a string name and query');
    }
    return { name: shot.name, query: shot.query };
  });
}

/** Where a Chromium binary lives, if one does: an env override, the Playwright cache, or PATH. */
function findChromium(): string | null {
  const override = process.env.CHROME_PATH ?? process.env.CHROMIUM_PATH;
  if (override && existsSync(override)) return override;
  const cache = join(homedir(), '.cache', 'ms-playwright');
  // Two passes over every cached build: the headless shell first (lighter, faster),
  // the full build second. Both are the same Chromium either way.
  const subs = ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux64/chrome'];
  for (const sub of subs) {
    try {
      for (const dir of readdirSync(cache)) {
        const candidate = join(cache, dir, sub);
        if (existsSync(candidate)) return candidate;
      }
    } catch {
      // No Playwright cache: fall through to the system paths.
    }
  }
  for (const candidate of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable']) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/** Start serve.ts on a free port near 8891 and wait until it answers. */
async function startServer(): Promise<{ child: ChildProcess; port: number }> {
  for (let port = 8891; port <= 8900; port += 1) {
    const child = spawn(process.execPath, [join(here, 'serve.ts'), '--port', String(port)], {
      cwd: here,
      stdio: 'ignore',
    });
    let up = false;
    for (let i = 0; i < 25 && !up; i += 1) {
      await sleep(200);
      if (child.exitCode !== null) break;
      try {
        const res = await fetch(`http://127.0.0.1:${port}/index.html`);
        up = res.ok;
      } catch {
        // Not listening yet.
      }
    }
    if (up) return { child, port };
    child.kill('SIGKILL');
  }
  throw new Error('main.ts: serve.ts did not answer on any port 8891-8900');
}

interface CdpClient {
  send: (method: string, params?: Record<string, unknown>) => Promise<any>;
  errors: string[];
  close: () => void;
}

/** Attach to a headless Chromium's DevTools socket; returns a minimal CDP client. */
async function attachCdp(chromePath: string, debugPort: number): Promise<CdpClient> {
  const chrome = spawn(chromePath, [
    '--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`,
    '--window-size=1280,800', '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });
  const errors: string[] = [];
  let targets: any[] = [];
  for (let i = 0; i < 150; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      if (res.ok) {
        targets = await res.json() as any[];
        break;
      }
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  const page = targets.find((t) => t?.type === 'page');
  if (!page?.webSocketDebuggerUrl) {
    chrome.kill('SIGKILL');
    throw new Error('main.ts: Chromium opened no page target for CDP');
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error('main.ts: could not open the CDP socket'));
  });
  let nextId = 1;
  const pending = new Map<number, (msg: any) => void>();
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data));
    if (typeof msg.id === 'number' && pending.has(msg.id)) {
      pending.get(msg.id)!(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(String(msg.params?.exceptionDetails?.exception?.description ?? 'page exception'));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      errors.push(msg.params.args.map((a: any) => String(a.value ?? a.description ?? '')).join(' '));
    }
  };
  const send = (method: string, params: Record<string, unknown> = {}): Promise<any> =>
    new Promise((resolve) => {
      const id = nextId;
      nextId += 1;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  return {
    send,
    errors,
    close() {
      try {
        ws.close();
      } catch {
        // Already closed.
      }
      chrome.kill('SIGKILL');
    },
  };
}

/**
 * Capture every shot in shots.json: load its ?shot= scene, wait for the page to set
 * window.__shotReady, and save a JPEG. A page error in any scene fails the whole run —
 * a broken screenshot must never be handed in quietly.
 */
async function captureScreenshots(shots: ShotSpec[], port: number, chromePath: string): Promise<void> {
  const cdp = await attachCdp(chromePath, 8941);
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    for (const shot of shots) {
      cdp.errors.length = 0;
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/${shot.query}` });
      let ready = false;
      for (let i = 0; i < 150 && !ready; i += 1) {
        await sleep(200);
        const result = await cdp.send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
        ready = result?.result?.result?.value === true;
      }
      if (!ready) throw new Error(`main.ts: ${shot.query} never set window.__shotReady`);
      if (cdp.errors.length > 0) throw new Error(`main.ts: ${shot.query} raised page errors: ${cdp.errors.join(' | ')}`);
      const captured = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      const data = captured?.result?.data;
      if (typeof data !== 'string' || data.length === 0) throw new Error(`main.ts: ${shot.query} captured no image`);
      const bytes = Buffer.from(data, 'base64');
      if (bytes.length > (caps.screenshots?.max_bytes ?? 262144)) {
        throw new Error(`main.ts: ${shot.name} is ${bytes.length} bytes, over the screenshot cap`);
      }
      writeFileSync(join(here, 'screenshots', shot.name), bytes);
      console.log(`main.ts: ${shot.name} (${bytes.length} bytes)`);
    }
  } finally {
    cdp.close();
  }
}

/** One line per game file and screenshot, with sizes, for the refusal report. */
function treeReport(dir: string): string[] {
  const lines: string[] = [];
  const walk = (rel: string): void => {
    const full = join(dir, rel);
    let entries;
    try {
      entries = readdirSync(full, { withFileTypes: true });
    } catch {
      lines.push(`  ${rel || '.'}: cannot be read`);
      return;
    }
    for (const entry of entries) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) lines.push(`  ${path}: ${statSync(join(dir, path)).size.toLocaleString('en-US')} bytes`);
    }
  };
  walk('');
  return lines.sort();
}

/** Make a tree writable: copies out of the read-only repository arrive as 0444/0555. */
function makeWritableTree(path: string): void {
  const st = statSync(path);
  if (st.isDirectory()) {
    for (const entry of readdirSync(path)) makeWritableTree(join(path, entry));
    chmodSync(path, 0o755);
  } else {
    chmodSync(path, 0o644);
  }
}

async function main(): Promise<void> {
  const shots = readShots();
  const chromePath = findChromium();
  if (chromePath) {
    console.log(`main.ts: Chromium at ${chromePath} — regenerating ${shots.length} screenshots`);
    const server = await startServer();
    try {
      await captureScreenshots(shots, server.port, chromePath);
    } finally {
      server.child.kill('SIGKILL');
    }
  } else {
    console.error('main.ts: no Chromium found — reusing the screenshots already in screenshots/');
    const existing = readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.'));
    if (existing.length === 0) throw new Error('main.ts: no Chromium and no screenshots to reuse');
  }

  // A clean output directory every run: the same repository writes the same bytes.
  // Never remove the output directory itself: in the grader it is a mount point
  // owned by root (/output), and removing it fails with EACCES and exits 1 — clear
  // only the entries inside it (it starts empty there, so usually there is nothing
  // to clear). Entries left by an earlier run are read-only copies (0444/0555),
  // so make them writable before removing them.
  mkdirSync(out, { recursive: true });
  for (const entry of readdirSync(out)) {
    const full = join(out, entry);
    makeWritableTree(full);
    rmSync(full, { recursive: true, force: true });
  }
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
    console.error(`  ${err.message}`);
    console.error('  game/:');
    for (const line of treeReport(join(out, 'game'))) console.error(line);
    console.error('  screenshots/:');
    for (const line of treeReport(join(out, 'screenshots'))) console.error(line);
    process.exitCode = 1;
    return;
  }
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  console.log(`main.ts: wrote ${out}/dossier.json (${dossierBytes.toLocaleString('en-US')} bytes)`);
}

main().catch((err) => {
  console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
