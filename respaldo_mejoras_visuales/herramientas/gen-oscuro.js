// Genera frontend/src/styles/modo-oscuro.css a partir de las clases de color usadas en src.
// Uso: node gen-oscuro.js <ruta frontend/src> <archivo salida>
const fs = require('fs');
const path = require('path');
const [, , SRC, OUT] = process.argv;

const NEUTRO = ['gray', 'slate', 'neutral', 'zinc', 'stone'];
const TINTE = {
  green: ['34,197,94', '#4ade80', '#86efac'],
  emerald: ['16,185,129', '#34d399', '#6ee7b7'],
  red: ['239,68,68', '#f87171', '#fca5a5'],
  amber: ['245,158,11', '#fbbf24', '#fcd34d'],
  yellow: ['234,179,8', '#facc15', '#fde047'],
  blue: ['59,130,246', '#60a5fa', '#93c5fd'],
  orange: ['249,115,22', '#fb923c', '#fdba74'],
  indigo: ['99,102,241', '#818cf8', '#a5b4fc'],
  purple: ['168,85,247', '#c084fc', '#d8b4fe'],
  sky: ['14,165,233', '#38bdf8', '#7dd3fc'],
  teal: ['20,184,166', '#2dd4bf', '#5eead4'],
  lime: ['132,204,22', '#a3e635', '#bef264'],
};
const N = {
  // Contenido en grises neutros (el azul oscuro queda solo para el marco: ver extras-oscuro.css)
  bg: { white: '#313131', 50: '#242424', 100: '#3a3a3a', 200: '#424242', 300: '#545454', 400: '#6b6b6b' },
  text: { 50: '#262626', black: '#f5f5f5', 900: '#fafafa', 800: '#f5f5f5', 700: '#e5e5e5', 600: '#d4d4d4', 500: '#a3a3a3', 400: '#8a8a8a' },
  border: { 50: '#3d3d3d', 100: '#3d3d3d', 200: '#474747', 300: '#575757', 400: '#6b6b6b' },
  ring: { 100: '#3d3d3d', 200: '#474747', 300: '#575757' },
  divide: { 100: '#3d3d3d', 200: '#474747', 300: '#575757' },
  from: { white: '#313131', 50: '#262626', 100: '#212121' },
  to: { white: '#313131', 50: '#262626', 100: '#212121' },
  placeholder: { 400: '#8a8a8a', 500: '#a3a3a3' },
};

function valor(prop, color, tono) {
  if (color === 'white' || color === 'black') return N[prop]?.[color] ?? null;
  if (color === 'primary') return prop === 'text' ? '#4ade80' : null;
  if (NEUTRO.includes(color)) return N[prop]?.[tono] ?? null;
  const t = TINTE[color];
  if (!t) return null;
  const [rgb, c400, c300] = t;
  const a = (x) => `rgba(${rgb},${x})`;
  switch (prop) {
    case 'bg': return { 50: a(0.12), 100: a(0.18), 200: a(0.26) }[tono] ?? null;
    case 'border': return { 50: a(0.25), 100: a(0.25), 200: a(0.35), 300: a(0.45) }[tono] ?? null;
    case 'ring': return { 50: a(0.25), 100: a(0.25), 200: a(0.35) }[tono] ?? null;
    case 'from': case 'to': return { 50: a(0.12), 100: a(0.12) }[tono] ?? null;
    case 'text': return { 600: c400, 700: c400, 800: c300, 900: c300 }[tono] ?? null;
    default: return null;
  }
}

function decl(prop, v) {
  switch (prop) {
    case 'bg': return `background-color: ${v};`;
    case 'text': case 'placeholder': return `color: ${v};`;
    case 'border': case 'divide': return `border-color: ${v};`;
    case 'ring': return `--tw-ring-color: ${v};`;
    case 'from': return `--tw-gradient-from: ${v} var(--tw-gradient-from-position); --tw-gradient-to: transparent var(--tw-gradient-to-position); --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to);`;
    case 'to': return `--tw-gradient-to: ${v} var(--tw-gradient-to-position);`;
  }
}

const PSEUDO = {
  hover: ':hover', focus: ':focus', 'focus-visible': ':focus-visible', 'focus-within': ':focus-within',
  active: ':active', disabled: ':disabled', even: ':nth-child(even)', odd: ':nth-child(odd)',
  first: ':first-child', last: ':last-child', checked: ':checked',
};
const MEDIA = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 };
const esc = (c) => c.replace(/([:/.[\]])/g, '\\$1');

// Recolectar clases
const re = /(?<![\w-])((?:[\w-]+:)*)(bg|text|border|ring|divide|from|to|placeholder)-(white|black|primary|gray|slate|neutral|zinc|stone|green|emerald|red|amber|yellow|blue|orange|indigo|purple|sky|teal|lime)(?:-(\d{2,3}))?(?![\w/-])/g;
const clases = new Map();
(function rec(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) rec(p);
    else if (/\.(jsx?|tsx?)$/.test(e.name)) {
      const s = fs.readFileSync(p, 'utf8');
      for (const m of s.matchAll(re)) clases.set(m[0], m);
    }
  }
})(SRC);

const grupos = { base: [], media: {} };
const orden = ['from', 'to', 'bg', 'border', 'divide', 'ring', 'text', 'placeholder'];
const lista = [...clases.values()].sort((a, b) => orden.indexOf(a[2]) - orden.indexOf(b[2]) || a[0].localeCompare(b[0]));
let omitidas = 0;
for (const m of lista) {
  const [full, varsRaw, prop, color, tono] = m;
  const vars = varsRaw ? varsRaw.split(':').filter(Boolean) : [];
  const v = valor(prop, color, tono);
  if (!v) continue;
  let media = null, pseudo = '', grupo = '', valido = true;
  for (const x of vars) {
    if (MEDIA[x]) media = x;
    else if (PSEUDO[x]) pseudo += PSEUDO[x];
    else if (x === 'group-hover') grupo = '.group:hover ';
    else { valido = false; }
  }
  if (!valido) { omitidas++; continue; }
  let sel = `:where(html.modo-oscuro) ${grupo}.${esc(full)}${pseudo}`;
  if (prop === 'divide') sel += ' > :not([hidden]) ~ :not([hidden])';
  if (prop === 'placeholder') sel += '::placeholder';
  const regla = `  ${sel} { ${decl(prop, v)} }`;
  if (media) (grupos.media[media] ||= []).push(regla);
  else grupos.base.push(regla);
}

let css = fs.readFileSync(path.join(__dirname, 'extras-oscuro.css'), 'utf8');
css += '\n@media screen {\n  /* ===== Equivalencias de clases de color (generadas) ===== */\n' + grupos.base.join('\n') + '\n}\n';
for (const k of Object.keys(MEDIA)) {
  if (grupos.media[k]) css += `\n@media screen and (min-width: ${MEDIA[k]}px) {\n${grupos.media[k].join('\n')}\n}\n`;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, css.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n'));
console.log('clases detectadas:', clases.size, '| reglas:', grupos.base.length + Object.values(grupos.media).flat().length, '| omitidas (variantes no soportadas):', omitidas);
