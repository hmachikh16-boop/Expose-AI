import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const out = path.join(root, 'src-tauri', 'icons');
await mkdir(out, { recursive: true });
const svg = await readSvg();
const sizes = [16, 32, 48, 128, 256, 512];
const pngs = new Map();

for (const size of sizes) {
  const name = size === 128 ? '128x128.png' : size === 32 ? '32x32.png' : size === 256 ? 'icon.png' : `${size}x${size}.png`;
  const buffer = await sharp(svg).resize(size, size).png().toBuffer();
  await writeFile(path.join(out, name), buffer);
  pngs.set(size, buffer);
}
await sharp(svg).resize(256, 256).png().toBuffer().then((buffer) =>
  writeFile(path.join(out, '128x128@2x.png'), buffer),
);

// ICO with PNG-compressed entries, supported by Windows Vista+.
const entries = [16, 32, 48, 256];
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(entries.length, 4);
const directory = Buffer.alloc(16 * entries.length);
let offset = 6 + directory.length;
entries.forEach((size, index) => {
  const image = pngs.get(size);
  directory.writeUInt8(size >= 256 ? 0 : size, index * 16);
  directory.writeUInt8(size >= 256 ? 0 : size, index * 16 + 1);
  directory.writeUInt8(0, index * 16 + 2);
  directory.writeUInt8(0, index * 16 + 3);
  directory.writeUInt16LE(1, index * 16 + 4);
  directory.writeUInt16LE(32, index * 16 + 6);
  directory.writeUInt32LE(image.length, index * 16 + 8);
  directory.writeUInt32LE(offset, index * 16 + 12);
  offset += image.length;
});
await writeFile(path.join(out, 'icon.ico'), Buffer.concat([header, directory, ...entries.map((size) => pngs.get(size))]));
await writeFile(path.join(root, 'public', 'favicon.svg'), svg);

function readSvg() {
  return import('node:fs/promises').then((fs) => fs.readFile(path.join(out, 'icon.svg')));
}
console.log('Generated Tauri icons in src-tauri/icons');
