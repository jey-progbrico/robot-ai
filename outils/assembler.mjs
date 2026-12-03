// Assemble les morceaux de js/ (dans l'ordre des numéros) en un seul fichier app.js chargé par index.html.
// Usage : node outils/assembler.mjs          → écrit app.js
//         node outils/assembler.mjs --check  → échoue si app.js n'est pas à jour (vérifié par GitHub)
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'js')).filter(f => /^\d\d-.+\.js$/.test(f)).sort();
const out = '// Fichier assemblé automatiquement depuis js/ : ne pas modifier ici, modifier js/ puis lancer node outils/assembler.mjs\n' +
  files.map(f => `// ---------- js/${f} ----------\n` + readFileSync(join(root, 'js', f), 'utf8').replace(/^'use strict';\n/, '')).join('\n');
const dest = join(root, 'app.js');
if (process.argv.includes('--check')) {
  if (!existsSync(dest) || readFileSync(dest, 'utf8') !== out) { console.error('app.js n’est pas à jour : lance node outils/assembler.mjs'); process.exit(1); }
  console.log('app.js à jour (' + files.length + ' morceaux)');
} else { writeFileSync(dest, out); console.log('app.js assemblé : ' + files.length + ' morceaux, ' + out.split('\n').length + ' lignes'); }
