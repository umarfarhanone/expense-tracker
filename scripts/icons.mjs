// Generates the PWA / home-screen icons from inline SVG. Run: node scripts/icons.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });

// The app's own wallet icon (src/components/icons.tsx), centred and scaled to a 32px canvas.
const ACCENT = '#2557d6';
const glyph = (stroke, scale = 1) => `
  <g transform="translate(16 16) scale(${(0.95 * scale).toFixed(3)}) translate(-12 -12.75)" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 6.5h13.5V9M4 6.5V19h16V9H4"/>
    <circle cx="16.1" cy="14" r="1.15" fill="${stroke}" stroke="none"/>
  </g>`;

// Rounded app icon: flat accent square, white wallet.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${ACCENT}"/>${glyph('#fff')}</svg>`;
// Maskable: full-bleed background, glyph inside the 80% safe zone.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${ACCENT}"/>${glyph('#fff', 0.92)}</svg>`;
// Notification badge: white glyph on transparent (Android tints it).
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${glyph('#fff', 1.25)}</svg>`;

export const favicon = rounded;

const jobs = [
  [rounded, 'icon-192.png', 192],
  [rounded, 'icon-512.png', 512],
  [maskable, 'maskable-512.png', 512],
  [maskable, 'apple-touch-icon.png', 180],
  [badge, 'badge-96.png', 96],
];
for (const [svg, name, size] of jobs) {
  await sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toFile(fileURLToPath(new URL(name, out)));
  console.log('wrote', name);
}

import { writeFileSync } from 'node:fs';
writeFileSync(fileURLToPath(new URL('../public/favicon.svg', import.meta.url)), rounded);
console.log('wrote favicon.svg');
