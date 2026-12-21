import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, serialize } from 'parse5';
import { transformSync } from 'esbuild';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = name => readFileSync('src/' + name, 'utf8');
const html = read('index.html');
const page = parse(html, {onParseError: e => { throw Error(e.code + ' on line ' + e.startLine); }});
const head = page.childNodes.find(n => n.tagName === 'html').childNodes.find(n => n.tagName === 'head');
const attr = (node, name) => node.attrs?.find(a => a.name === name);
const scripts = head.childNodes.filter(n => n.tagName === 'script' && attr(n, 'src'));
const styles = head.childNodes.filter(n => attr(n, 'rel')?.value === 'stylesheet');
const vendor = scripts.filter(n => attr(n, 'src').value.startsWith('vendor/'));
const app = scripts.slice(vendor.length);
if (!app.length || !styles.length || !vendor.length ||
    !scripts.every((n, i) => attr(n, 'defer') && (i >= vendor.length || n === vendor[i]))) {
  throw Error('Expected deferred vendor scripts, then deferred portfolio scripts.');
}

function minify(source, css = false) {
  const options = css ? {loader:'css', minifyWhitespace:true}
    : {loader:'js', format:'iife', minify:true};
  const result = transformSync(source, {
    ...options, charset:'utf8', sourcemap:false, legalComments:'none', target:'esnext'
  });
  if (result.warnings.length) throw Error(result.warnings.map(w => w.text).join('\n'));
  return result.code.trim();
}

// Keep the original cascade and execution order. Each third-party library is
// already minified, so concatenate those files with their licenses intact.
const output = new Map();
function bundle(nodes, name, transform) {
  const type = name.endsWith('.css') ? 'href' : 'src';
  const code = nodes.map(n => read(attr(n, type).value)).join(type === 'href' ? '\n' : '\n;\n');
  const result = transform(code);
  output.set(name, result);
  const version = createHash('sha256').update(result).digest('hex').slice(0, 12);
  attr(nodes[0], type).value = name + '?v=' + version;
  head.childNodes = head.childNodes.filter(n => !nodes.includes(n) || n === nodes[0]);
  return code;
}
const css = bundle(styles, 'site.min.css', code => minify(code, true));
bundle(vendor, 'vendor.min.js', code => code);
const js = bundle(app, 'site.min.js', code => minify(code));

// Preserve spaces between inline words, nonbreaking spaces and SVG attributes.
// Keep both early scripts in place for the opt-out and the handwriting loader.
function compact(node) {
  if (node.content) compact(node.content);
  if (!node.childNodes || ['pre', 'textarea', 'style'].includes(node.tagName)) return;
  if (node.tagName === 'script') {
    if (!attr(node, 'src')) node.childNodes[0].value = minify(node.childNodes[0].value);
    return;
  }
  node.childNodes = node.childNodes.filter(n => n.nodeName !== '#comment');
  for (const child of node.childNodes) {
    if (child.nodeName === '#text') child.value = child.value.replace(/[ \t\r\n\f]+/g, ' ');
    else compact(child);
  }
}
compact(page);
output.set('index.html', serialize(page));
for (const [name, text] of output) {
  if (/sourceMappingURL|sourcesContent/.test(text)) throw Error('Source map in ' + name);
}

// The output is an allowlist. Do not publish the project directory or copy the
// whole assets tree. The project reel assembles its image paths dynamically.
const files = new Set(['CNAME', '.nojekyll', 'assets/inter-tight-LICENSE.txt', 'assets/instrument-serif-LICENSE.txt']);
const refs = html + '\n' + css + '\n' + js;
for (const match of refs.matchAll(/(?:["'(]|https:\/\/kiet\.here\/)(assets\/[\w/-]+\.(?:woff2|jpe?g|png|webp|svg|pdf))\b/gi)) {
  files.add(match[1]);
}
for (const [, image] of js.matchAll(/\bimage:\s*["']([\w-]+\.(?:webp|jpe?g|png|svg))["']/gi)) {
  files.add('assets/work/' + image);
}
rmSync('dist', {recursive:true, force:true});
mkdirSync('dist');
for (const path of files) {
  mkdirSync(dirname('dist/' + path), {recursive:true});
  copyFileSync('src/' + path, 'dist/' + path);
}
for (const [name, text] of output) {
  writeFileSync('dist/' + name, text);
  console.log(name, Buffer.byteLength(text), 'bytes');
}
console.log(files.size, 'static files copied');
