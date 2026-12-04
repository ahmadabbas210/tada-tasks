// Renders the app icon and splash screen PNGs from SVG (run: npm run assets).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

mkdirSync('assets', { recursive: true });
mkdirSync('public', { recursive: true });

const grad = (id) => `
  <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#7c3aed"/>
    <stop offset="0.55" stop-color="#c026d3"/>
    <stop offset="1" stop-color="#f472b6"/>
  </linearGradient>`;

// The mark: a white rounded "bubble" with a gradient check, plus sparkles.
const mark = (cx, cy, s) => `
  <g transform="translate(${cx - 512 * s} ${cy - 512 * s}) scale(${s})">
    <rect x="232" y="232" width="560" height="560" rx="170" fill="#ffffff"/>
    <path d="M372 520 L470 618 L660 410" fill="none" stroke="url(#chk)" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M800 170 l22 56 56 22 -56 22 -22 56 -22 -56 -56 -22 56 -22z" fill="#fde047"/>
    <path d="M190 760 l15 38 38 15 -38 15 -15 38 -15 -38 -38 -15 38 -15z" fill="#fef9c3"/>
    <circle cx="840" cy="760" r="22" fill="#ffffff" opacity="0.8"/>
  </g>`;

const defs = `<defs>${grad('bg')}
  <linearGradient id="chk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#ec4899"/></linearGradient>
  <radialGradient id="glow" cx="0.3" cy="0.2" r="0.8"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
</defs>`;

const iconOnly = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${defs}
  <rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>${mark(512, 512, 1)}</svg>`;

const foreground = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${defs}${mark(512, 512, 0.62)}</svg>`;

const background = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${defs}
  <rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/></svg>`;

const splash = (dark) => `<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732">${defs}
  <rect width="2732" height="2732" fill="${dark ? '#1e1033' : 'url(#bg)'}"/>
  ${dark ? '' : '<rect width="2732" height="2732" fill="url(#glow)"/>'}
  ${mark(1366, 1250, 0.75)}
  <text x="1366" y="1740" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="150" fill="#ffffff">Ta-da!</text>
</svg>`;

const out = [
  ['assets/icon-only.png', iconOnly],
  ['assets/icon-foreground.png', foreground],
  ['assets/icon-background.png', background],
  ['assets/splash.png', splash(false)],
  ['assets/splash-dark.png', splash(true)],
];
for (const [file, svg] of out) {
  await sharp(Buffer.from(svg)).png().toFile(file);
  console.log('wrote', file);
}
await sharp(Buffer.from(iconOnly)).resize(192, 192).png().toFile('public/favicon.png');
console.log('wrote public/favicon.png');
