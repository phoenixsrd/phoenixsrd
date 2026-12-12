// Teste estático: lê arquivos como texto e só faz parse do JS (vm.Script compila, não executa).
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
let failures = 0;
const check = (name, ok) => { console.log((ok ? 'ok' : 'FALHOU') + ' - ' + name); if (!ok) failures++; };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function parseScripts(html, label) {
  const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  blocks.forEach((code, i) => { try { new vm.Script(code); check(label + ' script ' + i + ' parse', true); } catch (e) { check(label + ' script ' + i + ' parse: ' + e.message, false); } });
}
function parseJsFile(path) { try { new vm.Script(read(path)); check(path + ' parse', true); } catch (e) { check(path + ' parse: ' + e.message, false); } }

const html = read('index.html');
parseScripts(html, 'index.html');
parseJsFile('sw.js');
check('manifest.json é JSON válido', (() => { try { JSON.parse(read('manifest.json')); return true; } catch { return false; } })());
check('homepage/html_url validados com safeUrl', html.includes('safeUrl(r.homepage)') && html.includes('safeUrl(r.html_url)') && html.includes('safeUrl(u.html_url)'));
check('sem interpolação crua de homepage/html_url', !html.includes('${r.homepage}') && !html.includes('${r.html_url}'));
check('language escapada', html.includes('escapeHtml(r.language)') && html.includes('escapeHtml(lang)'));
check('mensagem de erro escapada', html.includes('escapeHtml(e.message)'));
check('sem handlers inline / insertAdjacentHTML', !/\sonclick\s*=/.test(html) && !html.includes('insertAdjacentHTML'));
check('fetch com timeout', html.includes('AbortController'));
check('sem <img src=""> inicial', !html.includes('src=""'));
check('CSP presente', html.includes('Content-Security-Policy'));
const sw = read('sw.js');
check('SW network-first para HTML e cache versionado', sw.includes('phoenixsrd-v2') && sw.includes('Network-first'));
check('SW sem caminhos absolutos de raiz', !sw.includes("'/index.html'") && sw.includes("'./index.html'"));

if (failures) { console.error(failures + ' falha(s)'); process.exit(1); }
console.log('Todos os testes estáticos passaram.');
