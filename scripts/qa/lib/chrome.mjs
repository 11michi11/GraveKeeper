// Headless Chrome over the DevTools Protocol. Only ever stops the processes started here.
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const running = new Set();

// Last line of defence: a failure, timeout or Ctrl+C must not leave browsers behind.
process.on('exit', () => {
  for (const { child, profile } of running) {
    child.kill();
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Still locked by the dying browser; the OS temp cleanup takes it.
    }
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(1));
}

function candidates() {
  if (process.platform === 'win32') {
    const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA];
    return roots.filter(Boolean).flatMap((root) => [
      path.join(root, 'Google/Chrome/Application/chrome.exe'),
      path.join(root, 'Microsoft/Edge/Application/msedge.exe'),
    ]);
  }
  if (process.platform === 'darwin') {
    return [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
  }
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  return (process.env.PATH ?? '')
    .split(path.delimiter)
    .flatMap((dir) => names.map((name) => path.join(dir, name)));
}

export function findChrome() {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv) {
    if (existsSync(fromEnv)) return fromEnv;
    throw new Error(`CHROME_PATH points to a missing file: ${fromEnv}`);
  }
  const found = candidates().find((file) => existsSync(file));
  if (found) return found;
  throw new Error('Chrome not found. Set CHROME_PATH to the browser executable.');
}

function withTimeout(promise, ms, what) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms / 1000} s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function readDebugPort(child) {
  return new Promise((resolve, reject) => {
    let log = '';
    child.stderr.on('data', (chunk) => {
      log += chunk;
      const match = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (match) resolve(Number(match[1]));
    });
    child.on('error', reject);
    child.on('exit', (code) => reject(new Error(`Chrome exited early (${code}): ${log.slice(-500)}`)));
  });
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.onopen = () => resolve(socket);
    socket.onerror = () => reject(new Error('Cannot connect to Chrome'));
  });
}

export async function launchChrome() {
  const executable = findChrome();
  const profile = await mkdtemp(path.join(tmpdir(), 'gk-qa-chrome-'));
  const child = spawn(
    executable,
    [
      '--headless=new',
      '--remote-debugging-port=0', // Chrome picks a free port.
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--mute-audio',
      '--enable-unsafe-swiftshader', // WebGL without a GPU.
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const entry = { child, profile };
  running.add(entry);
  const exited = new Promise((resolve) => child.once('exit', resolve));

  const port = await withTimeout(readDebugPort(child), 15000, 'Chrome start');
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = await connect(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);

  let nextId = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') {
      const { exception, text } = message.params.exceptionDetails;
      errors.push(exception?.description ?? text);
    }
    const waiting = pending.get(message.id);
    if (!waiting) return;
    pending.delete(message.id);
    if (message.error) waiting.reject(new Error(message.error.message));
    else waiting.resolve(message.result);
  };

  const send = (method, params = {}, timeoutMs = 15000) =>
    withTimeout(
      new Promise((resolve, reject) => {
        pending.set(++nextId, { resolve, reject });
        socket.send(JSON.stringify({ id: nextId, method, params }));
      }),
      timeoutMs,
      params.expression?.slice(0, 60) ?? method,
    );

  const evaluate = async (expression, timeoutMs = 20000) => {
    const { result, exceptionDetails } = await send(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true },
      timeoutMs,
    );
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');

  return {
    /** Uncaught page errors since the last `open`. */
    errors,
    evaluate,
    async open(url, { width, height, touch = false, cutout = 0 }) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: touch ? 2 : 1,
        mobile: touch,
      });
      await send('Emulation.setTouchEmulationEnabled', { enabled: touch });
      // A camera beside the picture, as on a phone held sideways.
      await send('Emulation.setSafeAreaInsetsOverride', { insets: { left: cutout, leftMax: cutout } });
      errors.length = 0;
      // The blank page first, so `ready` below cannot see the previous one.
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url });
      await evaluate(
        `new Promise((done) => { const poll = () => (window.qa ? done() : setTimeout(poll, 20)); poll(); })`,
      ).catch((error) => {
        throw new Error(`Page did not start: ${errors[0] ?? error.message}`);
      });
    },
    async screenshot() {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      return Buffer.from(data, 'base64');
    },
    async close() {
      send('Browser.close').catch(() => {});
      await withTimeout(exited, 4000, 'Chrome exit').catch(() => child.kill());
      await exited;
      await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
      running.delete(entry);
    },
  };
}
