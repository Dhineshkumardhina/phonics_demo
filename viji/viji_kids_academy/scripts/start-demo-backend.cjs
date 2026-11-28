const { spawn } = require('child_process');
const path = require('path');
const dotenv = require('dotenv');

const backendDirectory = path.resolve(__dirname, '../backend');
const environmentPath = path.join(backendDirectory, '.env.demo');
const loaded = dotenv.config({ path: environmentPath, override: true });

if (loaded.error) {
  console.error('Demo backend requires backend/.env.demo. Copy it from backend/.env.demo.example and configure a dedicated demo database.');
  process.exit(1);
}

const demoDatabaseUrl = process.env.DEMO_DATABASE_URL;
let databaseName = '';
let databaseHost = '';
try {
  const parsedDatabaseUrl = new URL(demoDatabaseUrl);
  databaseName = parsedDatabaseUrl.pathname.replace(/^\/+/, '').split('/')[0];
  databaseHost = parsedDatabaseUrl.hostname.toLowerCase();
} catch {
  console.error('DEMO_DATABASE_URL must be a valid PostgreSQL URL.');
  process.exit(1);
}

if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseHost)) {
  console.error('DEMO_DATABASE_URL must target a local database host.');
  process.exit(1);
}

if (!databaseName.toLowerCase().includes('demo')) {
  console.error('DEMO_DATABASE_URL must target a database whose name contains "demo".');
  process.exit(1);
}

process.env.DEMO_MODE = 'true';
process.env.DATABASE_URL = demoDatabaseUrl;

const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const server = spawn(command, ['run', 'dev'], {
  cwd: backendDirectory,
  env: process.env,
  stdio: 'inherit',
});

server.on('error', (error) => {
  console.error('Unable to start the demo backend:', error.message);
  process.exitCode = 1;
});

server.on('exit', (code) => {
  process.exitCode = code || 0;
});
