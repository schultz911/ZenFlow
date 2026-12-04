import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const previewUrl = 'http://127.0.0.1:4175/tests/ui-preview/index.html';

function startPreviewServer() {
  const proc = spawn('node', ['--import', 'tsx', 'tests/ui-preview.ts'], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      proc.kill('SIGTERM');
      reject(new Error('UI preview server timed out starting on port 4175'));
    }, 15000);
    const poll = async () => {
      try {
        const res = await fetch(previewUrl);
        if (res.ok) {
          clearTimeout(timer);
          resolve(proc);
          return;
        }
      } catch {
        // Preview server still starting
      }
      setTimeout(poll, 250);
    };
    poll();
    proc.on('exit', code => {
      clearTimeout(timer);
      reject(new Error(`UI preview server exited early with code ${code}`));
    });
  });
}

function runScript(scriptPath) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [scriptPath], { cwd: rootDir, stdio: 'inherit' });
    child.on('exit', code => {
      if (code === 0) resolve();
      else reject(new Error(`${scriptPath} failed with exit code ${code}`));
    });
  });
}

const requested = process.argv.slice(2);
const defaultSuites = [
  'tests/ui-audit-laptop-regression.mjs',
  'tests/ui-laptop-overlays-regression.mjs',
  'tests/ui-polish-regression.mjs',
];
const suites = requested.includes('--all')
  ? readdirSync(path.join(rootDir, 'tests'))
      .filter(f => f.startsWith('ui-') && f.endsWith('.mjs'))
      .sort()
      .map(f => path.join('tests', f))
  : requested.length > 0
    ? requested
    : defaultSuites;

const server = await startPreviewServer();
try {
  for (const suite of suites) {
    console.log(`\n▶ Running ${suite}`);
    await runScript(suite);
  }
  console.log(`\n✔ All ${suites.length} UI regression suites passed.`);
} finally {
  server.kill('SIGTERM');
}
