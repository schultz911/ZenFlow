import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, exts, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry.startsWith('.')) continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, exts, out);
    else if (exts.some(ext => full.endsWith(ext))) out.push(full);
  }
  return out;
}

const files = [
  ...walk(path.join(rootDir, 'src'), ['.ts', '.tsx']),
  ...walk(path.join(rootDir, 'server'), ['.ts']),
  path.join(rootDir, 'server.ts'),
];

const rules = [
  {
    id: 'no-empty-catch',
    re: /catch\s*(\([^)]*\))?\s*\{\s*\}/,
    message: 'Empty catch {} block swallows errors silently.',
    files: () => true,
  },
  {
    id: 'no-transition-all',
    re: /\btransition-all\b/,
    message: 'Use explicit transition properties instead of transition-all.',
    files: f => f.endsWith('.tsx'),
  },
  {
    id: 'no-positive-tabindex',
    re: /tabIndex=\{?[1-9]/,
    message: 'Avoid positive tabIndex values; preserve natural DOM focus order.',
    files: f => f.endsWith('.tsx'),
  },
  {
    id: 'no-security-boundary-any',
    re: /:\s*any\b|\bas any\b/,
    message: 'Avoid any on server entry and security boundary files.',
    files: f => f.endsWith('server.ts') || f.endsWith('server/app.ts') || f.endsWith('server/security.ts'),
  },
  {
    id: 'no-locale-less-time',
    re: /\.toLocaleTimeString\(\)/,
    message: 'Use Intl.DateTimeFormat with explicit options instead of locale-less toLocaleTimeString().',
    files: f => f.endsWith('.tsx'),
  },
];

const violations = [];
for (const file of files) {
  const rel = path.relative(rootDir, file);
  const lines = readFileSync(file, 'utf8').split('\n');
  for (const rule of rules) {
    if (!rule.files(rel)) continue;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim().startsWith('//')) continue;
      if (rule.re.test(lines[i])) {
        violations.push(`${rel}:${i + 1} [${rule.id}] ${rule.message}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`Static lint failed with ${violations.length} violation(s):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(`✔ Static lint passed (${files.length} files, ${rules.length} rules, 0 violations).`);
