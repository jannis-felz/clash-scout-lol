import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(desktopDir, '..');
const frontendDir = path.join(rootDir, 'frontend');
const backendDir = path.join(rootDir, 'backend');

function run(cmd, cwd) {
  console.log(`\n>>> [${path.basename(cwd)}] ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

// 1. Install & build frontend
if (!fs.existsSync(path.join(frontendDir, 'node_modules'))) {
  run('npm install --no-audit --no-fund --loglevel=error', frontendDir);
}
run('npm run build', frontendDir);

// 2. Install & build backend
if (!fs.existsSync(path.join(backendDir, 'node_modules'))) {
  run('npm install --no-audit --no-fund --loglevel=error', backendDir);
}
run('npm run build', backendDir);

// 3. Copy built artifacts into desktop bundle directories
const appPublic = path.join(desktopDir, 'app-public');
const appBackend = path.join(desktopDir, 'app-backend');

fs.rmSync(appPublic, { recursive: true, force: true });
fs.rmSync(appBackend, { recursive: true, force: true });

fs.cpSync(path.join(frontendDir, 'dist'), appPublic, { recursive: true });
fs.cpSync(path.join(backendDir, 'dist'), appBackend, { recursive: true });

// 4. Compile Electron main/preload TypeScript
run('npx tsc', desktopDir);

console.log('\n>>> Desktop bundle prepared successfully.');
