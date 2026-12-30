// Builds page.html, the template truman.mjs fills with a session. Only needed after editing src/.
import { buildSync } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const js = buildSync({ entryPoints: ['src/app.js'], bundle: true, write: false, format: 'iife' }).outputFiles[0].text
writeFileSync('page.html', readFileSync('src/shell.html', 'utf8').replace('__FONT__', () => readFileSync('src/vt.ttf').toString('base64')).replace('__JS__', () => js.replace(/<\/script/g, '<\\/script')))
