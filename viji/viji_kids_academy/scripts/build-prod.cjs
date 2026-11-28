const { execSync } = require('child_process');

console.log('Starting production build...');

// Ensure a valid connection string format so Prisma client generation never fails
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://neondb_owner:placeholder@ep-placeholder.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
}

try {
  console.log('Generating Prisma Client models...');
  execSync('npx prisma generate --schema=backend/prisma/schema.prisma', {
    stdio: 'inherit',
    env: process.env,
  });

  const fs = require('fs');
  const path = require('path');
  const backendPrisma = path.resolve(__dirname, '../backend/node_modules/@prisma');
  const backendDotPrisma = path.resolve(__dirname, '../backend/node_modules/.prisma');

  // Copy to frontend node_modules
  const fePrisma = path.resolve(__dirname, '../node_modules/@prisma');
  if (fs.existsSync(backendPrisma)) fs.cpSync(backendPrisma, fePrisma, { recursive: true, force: true });

  // Copy to repository root node_modules so Vercel Serverless Function has direct access
  const repoRootPrisma = path.resolve(__dirname, '../../../node_modules/@prisma');
  const repoRootDotPrisma = path.resolve(__dirname, '../../../node_modules/.prisma');
  fs.mkdirSync(path.dirname(repoRootPrisma), { recursive: true });
  if (fs.existsSync(backendPrisma)) fs.cpSync(backendPrisma, repoRootPrisma, { recursive: true, force: true });
  if (fs.existsSync(backendDotPrisma)) fs.cpSync(backendDotPrisma, repoRootDotPrisma, { recursive: true, force: true });
  console.log('Synchronized Prisma client & engines to repo root node_modules.');

  // Copy Prisma engine binaries to all locations searched by Vercel serverless runtime:
  // 1. /var/task/backend/node_modules/.prisma/client
  const repoRootBackendPrisma = path.resolve(__dirname, '../../../backend/node_modules/@prisma');
  const repoRootBackendDotPrisma = path.resolve(__dirname, '../../../backend/node_modules/.prisma');
  if (fs.existsSync(backendPrisma)) {
    fs.mkdirSync(path.dirname(repoRootBackendPrisma), { recursive: true });
    fs.cpSync(backendPrisma, repoRootBackendPrisma, { recursive: true, force: true });
  }
  if (fs.existsSync(backendDotPrisma)) {
    fs.mkdirSync(path.dirname(repoRootBackendDotPrisma), { recursive: true });
    fs.cpSync(backendDotPrisma, repoRootBackendDotPrisma, { recursive: true, force: true });
  }

  // 2. Directly in /var/task/ (repo root) and /var/task/api/
  const apiDir = path.resolve(__dirname, '../../../api');
  if (!fs.existsSync(apiDir)) fs.mkdirSync(apiDir, { recursive: true });
  const rhelBinary = path.resolve(backendDotPrisma, 'client/libquery_engine-rhel-openssl-3.0.x.so.node');
  if (fs.existsSync(rhelBinary)) {
    fs.copyFileSync(rhelBinary, path.resolve(__dirname, '../../../libquery_engine-rhel-openssl-3.0.x.so.node'));
    fs.copyFileSync(rhelBinary, path.resolve(apiDir, 'libquery_engine-rhel-openssl-3.0.x.so.node'));
  }
  console.log('Copied Prisma engine binaries to root, backend, and api locations.');
} catch (err) {
  console.warn('Notice: Prisma generation warning or locked DLL by local server. Continuing frontend bundle...');
  console.warn(err.message || err);
}

console.log('Bundling serverless API handler...');
try {
  const fs = require('fs');
  const path = require('path');
  const apiDir = path.resolve(__dirname, '../../../api');
  if (!fs.existsSync(apiDir)) {
    fs.mkdirSync(apiDir, { recursive: true });
  }

  // Bundle the serverless handler. Mark native .node binaries and Prisma engine
  // packages as external — with PrismaNeon driverAdapters, no native query engine
  // binary is needed for database operations. Target node20 to match Vercel runtime.
  const bundledApiPath = path.join(apiDir, 'index.js');
  execSync(
    `npx esbuild api/index.ts --bundle --platform=node --target=node20 --format=cjs` +
    ` --external:*.node --external:@prisma/engines --outfile="${bundledApiPath}"`,
    {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
    }
  );
  console.log('Bundled serverless API handler to ../../api/index.js successfully.');
} catch (bundleErr) {
  console.error('Serverless API bundling failed:', bundleErr.message);
  throw bundleErr;
}

console.log('Building Vite frontend bundle...');
execSync('npx vite build', { stdio: 'inherit' });
console.log('Production build completed successfully.');
