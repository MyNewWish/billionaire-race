// Builds dist/index.html: the whole game in one file (engine, app and data inlined), for hosts
// that serve a single page. The repo itself runs unbuilt: index.html loads src/app.js and fetches data/.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = p => readFile(new URL(p, root), 'utf8');
const engineSrc = await read('src/engine.js');
const names = [...engineSrc.matchAll(/^export (?:async )?(?:function|const|let) (\w+)/gm)].map(m => m[1]);
const engine = `const E = (() => {\n${engineSrc.replace(/^export /gm, '')}\nreturn { ${names.join(', ')} };\n})();`;
const app = (await read('src/app.js')).replace(/^import \* as E from '\.\/engine\.js';$/m, engine);
const data = { market: JSON.parse(await read('data/market.json')), rivals: JSON.parse(await read('data/rivals.json')) };
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const html = (await read('index.html')).replace(
  '<script type="module" src="src/app.js"></script>',
  () => `<script>globalThis.GAME_DATA = ${json};</script>\n<script type="module">\n${app}\n</script>`,
);
await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/index.html', root), html);
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB`);
