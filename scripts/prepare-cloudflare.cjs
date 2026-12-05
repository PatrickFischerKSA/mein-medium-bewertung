const { mkdirSync, copyFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const root = join(__dirname, '..');
const target = join(root, '.cloudflare-assets');
rmSync(target, { recursive: true, force: true });
mkdirSync(target);
for (const file of ['index.html', 'styles.css', 'app.js', 'core.js', 'rubric.js', 'favicon.svg', 'BEWERTUNG.md', 'cloud-config.js']) copyFileSync(join(root, file), join(target, file));
