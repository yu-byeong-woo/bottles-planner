const { spawn } = require('node:child_process');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const binDir = path.join(rootDir, 'node_modules', '.bin');
const viteBin = path.join(binDir, process.platform === 'win32' ? 'vite.cmd' : 'vite');
const electronBin = path.join(binDir, process.platform === 'win32' ? 'electron.cmd' : 'electron');

const viteProc = spawn(viteBin, [], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

let electronProc = null;

async function waitForVite() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch('http://localhost:5173');
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

waitForVite().then((ready) => {
  if (!ready) {
    console.error('Vite dev server did not start in time.');
    viteProc.kill();
    process.exit(1);
  }
  electronProc = spawn(electronBin, ['.'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_DEV: '1' },
    shell: process.platform === 'win32',
  });
  electronProc.on('exit', (code) => {
    viteProc.kill();
    process.exit(code ?? 0);
  });
});

process.on('SIGINT', () => {
  if (electronProc) electronProc.kill();
  viteProc.kill();
  process.exit(0);
});
