// Push the project source tree to GitHub using the REST Git Data API (no git CLI needed).
// Usage:
//   GITHUB_TOKEN=ghp_... node scripts/push-source-to-github.mjs [--owner X] [--repo Y] [--branch main] [--message "..."]
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error('Missing GITHUB_TOKEN');
  process.exit(1);
}
const owner = arg('owner', 'hmachikh16-boop');
const repo = arg('repo', 'Expose-AI');
const branch = arg('branch', 'main');
const message = arg('message', 'Expose AI v1.0.1 source');
const api = 'https://api.github.com';

const EXCLUDE = [
  /^node_modules\//,
  /^dist\//,
  /^dist-ssr\//,
  /^coverage\//,
  /^\.vercel\//,
  /^\.git\//,
  /^\.vscode\//,
  /^release-assets\//,
  /^src-tauri\/target\//,
  /^src-tauri\/gen\/android\/app\/build\//,
  /^src-tauri\/gen\/android\/app\/src\/main\/jniLibs\//,
  /^src-tauri\/gen\/android\/build\//,
  /^src-tauri\/gen\/android\/\.gradle\//,
  /^src-tauri\/gen\/android\/local\.properties$/,
  /^src-tauri\/update-keys$/,
  /(^|\/)keystore\.properties$/,
  /(^|\/)\.env$/,
  /(^|\/)\.env\.local$/,
  /(^|\/)\.env\..*\.local$/,
  /\.local$/,
  /npm-debug\.log.*$/,
  /yarn-(debug|error)\.log.*$/,
  /\.p12$/,
  /\.pfx$/,
  /\.jks$/,
  /\.keystore$/,
];

function walk(dir, root, out) {
  for (const entry of readdirSync(dir)) {
    if (entry === '.git' || entry === 'node_modules') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, root, out);
    } else if (st.isFile()) {
      const rel = relative(root, full).split(sep).join('/');
      if (!EXCLUDE.some((re) => re.test(rel))) out.push(rel);
    }
  }
  return out;
}

async function request(path, options = {}, attempt = 1) {
  const res = await fetch(`${api}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': 'expose-ai-publisher',
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    const rateLimited = res.status === 429 || (res.status === 403 && /rate limit/i.test(text));
    const retryable = res.status >= 500 || rateLimited;
    if (retryable && attempt < 8) {
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      const delay = retryAfter > 0 ? retryAfter * 1000 : Math.min(2000 * 2 ** (attempt - 1), 120000);
      console.log(`  retry ${attempt}/8 in ${Math.round(delay / 1000)}s (${res.status}) ${path}`);
      await new Promise((r) => setTimeout(r, delay));
      return request(path, options, attempt + 1);
    }
    throw new Error(`${options.method ?? 'GET'} ${path} -> ${res.status}: ${text}`);
  }
  return res.json();
}

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
      if ((i + 1) % 25 === 0 || i + 1 === items.length) {
        console.log(`  ${i + 1}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

const root = process.cwd();
const files = walk(root, root, []).sort();
console.log(`Pushing ${files.length} files from ${root} to ${owner}/${repo}#${branch}`);

// 1. parent commit + previous tree (reuse unchanged blobs to avoid rate limits)
let parents = [];
const previousBlobs = new Map();
try {
  const ref = await request(`/repos/${owner}/${repo}/git/ref/heads/${branch}`);
  parents = [ref.object.sha];
  console.log(`Parent: ${ref.object.sha}`);
  const parentCommit = await request(`/repos/${owner}/${repo}/git/commits/${ref.object.sha}`);
  const parentTree = await request(`/repos/${owner}/${repo}/git/trees/${parentCommit.tree.sha}?recursive=1`);
  for (const item of parentTree.tree) {
    if (item.type === 'blob') previousBlobs.set(item.path, item.sha);
  }
} catch {
  console.log('Branch does not exist yet; creating initial commit.');
}

function gitBlobSha(buffer) {
  return createHash('sha1').update(`blob ${buffer.length}\0`).update(buffer).digest('hex');
}

const entries = files.map((rel) => {
  const content = readFileSync(join(root, rel));
  return { rel, content, sha: gitBlobSha(content) };
});
const unchanged = entries.filter((entry) => previousBlobs.get(entry.rel) === entry.sha);
const changed = entries.filter((entry) => previousBlobs.get(entry.rel) !== entry.sha);
console.log(`Reusing ${unchanged.length} unchanged blobs; uploading ${changed.length} changed blobs...`);

// 2. blobs (sequential throttle stays under GitHub's content-creation limit)
const blobs = unchanged.map((entry) => ({ path: entry.rel, sha: entry.sha }));
for (const entry of changed) {
  const data = await request(`/repos/${owner}/${repo}/git/blobs`, {
    method: 'POST',
    body: JSON.stringify({ content: entry.content.toString('base64'), encoding: 'base64' }),
  });
  blobs.push({ path: entry.rel, sha: data.sha });
  await new Promise((r) => setTimeout(r, 900));
}
console.log(`Blobs ready: ${blobs.length}`);

// 3. tree
console.log('Creating tree...');
const treeData = await request(`/repos/${owner}/${repo}/git/trees`, {
  method: 'POST',
  body: JSON.stringify({
    tree: blobs.map((b) => ({
      path: b.path,
      mode: /\.(sh|ps1|mjs)$/.test(b.path) ? '100755' : '100644',
      type: 'blob',
      sha: b.sha,
    })),
  }),
});

// 4. commit
console.log('Creating commit...');
const commit = await request(`/repos/${owner}/${repo}/git/commits`, {
  method: 'POST',
  body: JSON.stringify({ message, tree: treeData.sha, parents }),
});
console.log('Commit:', commit.sha);

// 5. ref
if (parents.length === 0) {
  await request(`/repos/${owner}/${repo}/git/refs`, {
    method: 'POST',
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commit.sha }),
  });
  console.log(`Created refs/heads/${branch}`);
} else {
  await request(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  console.log(`Updated refs/heads/${branch}`);
}

console.log(`Done: https://github.com/${owner}/${repo}/commit/${commit.sha}`);
