import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const bundleDir = resolve(process.argv[2] ?? 'src-tauri/target/release/bundle/nsis');
const version = process.argv[3] ?? '1.0.0';
const baseUrl = process.argv[4] ?? 'https://example.com/expose-ai';

// Find the installer matching the requested version and its signature
const files = readdirSync(bundleDir);
const installers = files.filter((f) => f.toLowerCase().endsWith('.exe'));
const versioned = installers.filter((f) => f.includes(`_${version}_`));
const pool = versioned.length > 0 ? versioned : installers;
if (pool.length === 0) {
  console.error('Missing installer in', bundleDir);
  process.exit(1);
}

const installer = pool.sort().at(-1);
const sigFile = `${installer}.sig`;
if (!files.includes(sigFile)) {
  console.error(`Missing signature ${sigFile} in`, bundleDir);
  process.exit(1);
}
const signature = readFileSync(resolve(bundleDir, sigFile), 'utf8').trim();

const manifest = {
  version,
  notes: 'Exposé AI update',
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': {
      signature,
      url: `${baseUrl}/${encodeURIComponent(installer)}`,
    },
  },
};

const outPath = resolve(bundleDir, 'latest.json');
writeFileSync(outPath, JSON.stringify(manifest, null, 2));
console.log('Wrote', outPath);
console.log('Installer:', installer);
console.log('Signature length:', signature.length);
