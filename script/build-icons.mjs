/**
 * Gera os PNGs do app a partir de public/icons/favicon.svg. Só é preciso rodar
 * quando o desenho mudar: `npx playwright install chromium` uma vez e depois
 * `node script/build-icons.mjs`. O Playwright não é dependência do projeto.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync('public/icons/favicon.svg', 'utf8');
/** Sem canto arredondado: iPhone e Android recortam o ícone do jeito deles. */
const square = svg.replace(' rx="96"', '');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, art, scale] of [
  ['icon-192', 192, svg, 1],
  ['icon-512', 512, svg, 1],
  // O recorte do Android pode comer 20% de cada lado do ícone mascarável.
  ['icon-maskable-512', 512, square, 0.78],
  ['apple-touch-icon', 180, square, 1],
]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * scale);
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;height:${size}px;background:${scale < 1 ? '#0033a0' : 'transparent'}">
     <div style="width:${inner}px;height:${inner}px">${art}</div></body>`,
  );
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await browser.close();
