/**
 * Recusa travessão, meia-risca, setas e emojis em qualquer texto do projeto
 * (docs/00-regras-para-ia.md, 0.1, Regra 3). Roda dentro de `npm run check`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const FORBIDDEN =
  /[\u2013\u2014\u2190-\u21ff\u27f0-\u27ff\u2900-\u297f\u2b00-\u2bff]|(?![\u00a9\u00ae])\p{Extended_Pictographic}/gu;
const TEXT = /\.(ts|tsx|css|html|js|mjs|json|md|yml|rules|svg)$|(^|\/)\.[a-z.]+$/;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => TEXT.test(f) && f !== 'package-lock.json');

let found = 0;
for (const file of files) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const [ch] of line.matchAll(FORBIDDEN)) {
        const code = ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
        console.error(`${file}:${i + 1} caractere proibido U+${code}: ${line.trim().slice(0, 100)}`);
        found += 1;
      }
    });
}
if (found > 0) process.exit(1);
console.log(`Texto conferido em ${files.length} arquivos.`);
