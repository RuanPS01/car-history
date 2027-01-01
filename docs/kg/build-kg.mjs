/**
 * Gera o índice (index.json) e o grafo (graph.json) da documentação, para um
 * agente achar o trecho certo sem abrir os arquivos inteiros. Ver schema.md.
 *
 *   node docs/kg/build-kg.mjs           grava os dois arquivos
 *   node docs/kg/build-kg.mjs --check   falha se estiverem velhos ou se houver link quebrado
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STOP = new Set(
  'a o as os um uma de do da dos das em no na nos nas e ou para por com sem que se ao aos como quando onde qual quais mais menos ja nao cada sobre entre ate'.split(' '),
);

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slug = (text) => plain(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Âncora que o GitHub dá a um título. */
const anchor = (title) =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

function markdownFiles(dir) {
  return readdirSync(join(ROOT, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? markdownFiles(`${dir}/${e.name}`) : e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []))
    .sort();
}

const files = [...markdownFiles('docs'), 'README.md', 'CLAUDE.md'].filter((f) => f !== 'docs/kg/schema.md');
const nodes = [];
const links = [];
const broken = [];

for (const file of files) {
  const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
  const domain = slug(file.replace(/^docs\//, '').replace(/^[\d-]+/, '').replace(/\.md$/, ''));
  const open = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      while (open.length > 0 && open.at(-1).level >= level) open.pop().line_end = i;
      const title = heading[2].trim();
      const number = file.startsWith('docs/') ? /^(\d+(?:\.\d+)*)\.?\s/.exec(title)?.[1] : undefined;
      const parent = open.at(-1);
      const node = {
        id: number ?? (parent ? `${parent.id}/${slug(title)}` : file === 'docs/README.md' ? 'docs' : domain),
        file,
        title,
        level,
        line_start: i + 1,
        line_end: lines.length,
        domain,
        status: file.startsWith('docs/historico/') ? 'historico' : (parent?.status ?? 'vigente'),
        parent: parent?.id ?? null,
        terms: new Set(plain(title).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w))),
      };
      nodes.push(node);
      open.push(node);
      return;
    }
    const node = open.at(-1);
    if (!node) return;
    const status = /^<!--\s*status:\s*(\w+)\s*-->$/.exec(line.trim());
    if (status) node.status = status[1];
    // Nome de código citado no texto também acha o trecho: `persistRecord`, `useCapture.ts`.
    for (const [, code] of line.matchAll(/`([^`]+)`/g)) {
      if (/^[\w./-]{4,40}$/.test(code)) node.terms.add(plain(code.split('/').at(-1)));
    }
    for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/.test(target)) continue;
      const [path, hash] = target.split('#');
      const to = path ? normalize(join(dirname(file), path)) : file;
      if (!existsSync(join(ROOT, to))) broken.push(`${file}:${i + 1} aponta para ${target}, que não existe`);
      else links.push({ node, to, hash, where: `${file}:${i + 1}`, target });
    }
  });
}

const ids = new Set();
for (const n of nodes) {
  if (ids.has(n.id)) broken.push(`${n.file}:${n.line_start} repete o número ${n.id}`);
  ids.add(n.id);
}

const edges = nodes.filter((n) => n.parent).map((n) => ({ from: n.parent, to: n.id, type: 'contem' }));
const seen = new Set();
for (const { node, to, hash, where, target } of links) {
  let edge;
  if (to.endsWith('.md')) {
    const inFile = nodes.filter((n) => n.file === to);
    const found = hash ? inFile.find((n) => anchor(n.title) === decodeURIComponent(hash)) : inFile[0];
    if (!found) {
      if (hash) broken.push(`${where} aponta para ${target}, e o título não existe`);
      continue;
    }
    if (found.id === node.id) continue;
    edge = { from: node.id, to: found.id, type: 'cita' };
  } else {
    edge = { from: node.id, to: relative('.', to), type: 'codigo' };
  }
  const key = JSON.stringify(edge);
  if (!seen.has(key)) edges.push(edge);
  seen.add(key);
}

const group = (entries) => {
  const out = {};
  for (const [key, id] of entries) (out[key] ??= []).push(id);
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
};
const live = nodes.filter((n) => n.status === 'vigente');
const index = {
  domains: group(live.map((n) => [n.domain, n.id])),
  keywords: group(live.flatMap((n) => [...n.terms].map((t) => [t, n.id]))),
  restricted: nodes.filter((n) => n.status !== 'vigente').map((n) => ({ id: n.id, status: n.status })),
};
const graph = {
  nodes: Object.fromEntries(nodes.map(({ id, terms: _t, parent: _p, level: _l, ...rest }) => [id, rest])),
  edges,
};

/** Uma entrada por linha: o diff mostra só o trecho que mudou, e o `rg` devolve a entrada inteira. */
function lines(object) {
  const row = ([key, value]) =>
    Array.isArray(value) && typeof value[0] === 'object'
      ? `  ${JSON.stringify(key)}: [\n${value.map((v) => `    ${JSON.stringify(v)}`).join(',\n')}\n  ]`
      : Array.isArray(value)
        ? `  ${JSON.stringify(key)}: []`
        : `  ${JSON.stringify(key)}: {\n${Object.entries(value)
            .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
            .join(',\n')}\n  }`;
  return `{\n${Object.entries(object).map(row).join(',\n')}\n}\n`;
}

const outputs = [
  ['docs/kg/index.json', lines(index)],
  ['docs/kg/graph.json', lines(graph)],
];

if (process.argv.includes('--check')) {
  for (const [file, content] of outputs) {
    const current = existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : '';
    if (current !== content) broken.push(`${file} está velho: rode npm run docs:kg`);
  }
} else {
  for (const [file, content] of outputs) writeFileSync(join(ROOT, file), content);
}
if (broken.length > 0) {
  console.error(broken.join('\n'));
  process.exit(1);
}
console.log(`Documentação: ${nodes.length} trechos, ${edges.length} relações, links conferidos.`);
