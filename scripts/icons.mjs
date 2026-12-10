// Generates the PWA / home-screen icons from inline SVG. Run: node scripts/icons.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });

const glyph = (stroke) => `
  <g fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M22 12V9.5a1.5 1.5 0 0 0-1.5-1.5H10a2 2 0 0 0 0 4h13a1 1 0 0 1 1 1v3h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/>
    <path d="M8 10v12a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-3"/>
  </g>`;
const grad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c1a3d"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs>`;

// Rounded app icon.
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${grad}<rect width="32" height="32" rx="7" fill="url(#g)"/>${glyph('#fff')}</svg>`;
// Maskable: full-bleed background, glyph inside the 80% safe zone.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${grad}<rect width="32" height="32" fill="url(#g)"/><g transform="translate(16 16) scale(0.72) translate(-16 -16)">${glyph('#fff')}</g></svg>`;
// Notification badge: white glyph on transparent (Android tints it).
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g transform="translate(16 16) scale(1.15) translate(-16 -16)">${glyph('#fff')}</g></svg>`;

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
