// Generates PNG app icons from inline SVG using sharp.
// Run with: npm run icons
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const out = new URL('../public/icons/', import.meta.url);
await mkdir(out, { recursive: true });

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1b1f2a"/><stop offset="1" stop-color="#0a0b0f"/>
    </linearGradient>
    <linearGradient id="ln" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#c6f432"/><stop offset="1" stop-color="#2ee6c5"/>
    </linearGradient>
  </defs>`;

// Full-bleed square (iOS applies its own rounded mask; maskable icons need full bleed).
const square = (scale) => {
  const t = (1 - scale) * 256;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(${t} ${t}) scale(${scale})">
    <path d="M96 276h78l34-88 56 176 42-120 24 32h86" fill="none" stroke="url(#ln)" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;
};

const jobs = [
  ['icon-192.png', 192, square(1)],
  ['icon-512.png', 512, square(1)],
  ['icon-maskable-512.png', 512, square(0.78)],
  ['apple-touch-icon.png', 180, square(0.92)],
];

for (const [name, size, svg] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(new URL(name, out).pathname.replace(/^\/(\w:)/, '$1'));
  console.log('wrote', name);
}
