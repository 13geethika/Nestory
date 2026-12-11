import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const serverProc = spawn(process.execPath, [path.join(__dirname, 'server.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '4000' },
});

const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const viteProc = spawn(npmBin, ['run', 'dev'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

function shutdown(code = 0) {
  serverProc.kill();
  viteProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

serverProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});

viteProc.on('exit', (code) => {
  if (code && code !== 0) shutdown(code);
});
