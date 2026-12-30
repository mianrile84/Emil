// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//  ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// Arma la carpeta de Emil para Windows y el script del instalador.
// Funciona igual en un equipo propio y en GitHub Actions. Las rutas se pueden cambiar con:
//   EMIL_DIST      carpeta de salida (por defecto ../dist-emil, al lado del proyecto)
//   EMIL_ELECTRON  Electron para Windows x64 ya descomprimido (por defecto node_modules/electron/dist)
//   EMIL_FFMPEG_DIR  carpeta de la compilación LGPL de FFmpeg para Windows (con bin/ffmpeg.exe y LICENSE.txt)
//   EMIL_FFMPEG_SRC  carpeta con el código fuente de FFmpeg para acompañar el motor (opcional)
const fs = require('fs'), path = require('path');
const VER = require('../app/package.json').version; const [MA, MI, PA] = VER.split('.').map(Number);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.resolve(process.env.EMIL_DIST || path.join(ROOT, '..', 'dist-emil')), OUT = path.join(DIST, 'Emil');
const first = (...l) => l.find(p => p && fs.existsSync(p));
const EW = first(process.env.EMIL_ELECTRON, path.join(ROOT, 'node_modules', 'electron', 'dist'), '/tmp/ew');
const FFW = first(process.env.EMIL_FFMPEG_DIR, '/home/claude/ff2/x/ffmpeg-n8.1-latest-win64-lgpl-8.1');
const FFSRC = first(process.env.EMIL_FFMPEG_SRC, '/home/claude/dist/Corto Suite/engines/codigo-fuente');
const Z7 = path.join(ROOT, 'node_modules', '7zip-bin');
const mod = async n => { for (const b of [path.join(ROOT, 'node_modules'), '/home/claude/pack/node_modules']) { const d = path.join(b, n, 'dist'); for (const f of ['index.js', 'index.mjs']) if (fs.existsSync(path.join(d, f))) return import(require('url').pathToFileURL(path.join(d, f)).href); } throw new Error('Falta ' + n + ' (npm ci)'); };
(async () => {
  if (!EW || !fs.existsSync(path.join(EW, 'electron.exe'))) throw new Error('No encuentro Electron para Windows (electron.exe). Indica la carpeta en EMIL_ELECTRON.');
  if (!FFW) throw new Error('No encuentro FFmpeg para Windows. Indica la carpeta en EMIL_FFMPEG_DIR.');
  if (!fs.existsSync(path.join(ROOT, 'app', 'vendor', 'voz', 'whisper-small', 'onnx'))) throw new Error('Falta el modelo de voz: corre antes «node pack/modelo-voz.js».');
  const ResEdit = await mod('resedit'), PE = await mod('pe-library');
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(EW, OUT, { recursive: true });
  fs.rmSync(path.join(OUT, 'resources', 'default_app.asar'), { force: true });
  for (const f of fs.readdirSync(path.join(OUT, 'locales'))) if (!/^(es|es-419|en-US)\.pak$/.test(f)) fs.rmSync(path.join(OUT, 'locales', f));
  // la app
  const A = path.join(OUT, 'resources', 'app');
  fs.cpSync(path.join(ROOT, 'app'), A, { recursive: true, filter: s => !/\/test\//.test(s) });
  // librerías: solo lo que Emil usa, sin ejemplos ni versiones duplicadas
  const keep = new Set(); const need = ['@kenjiuno/msgreader', '@mixmark-io/domino', 'ag-psd', 'cfb', 'fast-xml-parser', 'html-to-docx', 'iconv-lite', 'imagetracerjs', 'js-yaml', 'jszip', 'mammoth', 'marked', 'pdf-lib', 'pdfjs-dist', 'postal-mime', 'smol-toml', 'turndown', 'wawoff2', 'xlsx', 'tesseract.js', 'tesseract.js-core', 'docx', '@huggingface/transformers'];
  const walk = n => { if (keep.has(n)) return; const pj = path.join(ROOT, 'node_modules', n, 'package.json'); if (!fs.existsSync(pj)) return; keep.add(n); const j = JSON.parse(fs.readFileSync(pj)); for (const d of Object.keys(Object.assign({}, j.dependencies, j.optionalDependencies))) if (!/^@napi-rs/.test(d)) walk(d); };
  need.forEach(walk);
  for (const n of keep) fs.cpSync(path.join(ROOT, 'node_modules', n), path.join(A, 'node_modules', n), { recursive: true });
  const rm = p => fs.rmSync(path.join(A, 'node_modules', p), { recursive: true, force: true });
  ['pdfjs-dist/build', 'pdfjs-dist/web', 'pdfjs-dist/image_decoders', 'pdfjs-dist/types', 'pdf-lib/es', 'pdf-lib/dist', 'pdf-lib/src', 'ag-psd/dist-es', 'ag-psd/src', 'xlsx/types', 'jszip/dist', 'mammoth/browser', 'mammoth/mammoth.browser.js', 'mammoth/mammoth.browser.min.js', 'html-to-docx/example', 'marked/man', 'marked/src'].forEach(rm);
  ['pdfjs-dist/cmaps', 'pdfjs-dist/standard_fonts', 'pdfjs-dist/legacy/web', 'pdfjs-dist/legacy/image_decoders'].forEach(rm);
  // transcripción: solo lo que usa Node en Windows. Sin el motor web, sin imágenes (sharp queda como un módulo vacío)
  ['onnxruntime-web', 'sharp', '@img', 'onnxruntime-node/script'].forEach(rm);
  for (const f of fs.readdirSync(path.join(A, 'node_modules', '@huggingface', 'transformers', 'dist'))) if (!/^transformers\.node\.(c|m)js$/.test(f)) fs.rmSync(path.join(A, 'node_modules', '@huggingface', 'transformers', 'dist', f), { recursive: true });
  { const B = path.join(A, 'node_modules', 'onnxruntime-node', 'bin', 'napi-v3'); for (const os of fs.readdirSync(B)) for (const ar of fs.readdirSync(path.join(B, os))) if (!((os === 'win32' && ar === 'x64') || (process.env.EMIL_KEEP_LINUX && os === 'linux' && ar === 'x64'))) fs.rmSync(path.join(B, os, ar), { recursive: true }); }
  fs.mkdirSync(path.join(A, 'node_modules', 'sharp'), { recursive: true });
  fs.writeFileSync(path.join(A, 'node_modules', 'sharp', 'package.json'), JSON.stringify({ name: 'sharp', version: '0.0.0-emil', main: 'index.js', license: 'Apache-2.0' }));
  fs.writeFileSync(path.join(A, 'node_modules', 'sharp', 'index.js'), "module.exports = function () { throw new Error('Emil no usa imágenes en la transcripción'); };\n");
  // fuera mapas de depuración, tipos, cachés y documentación
  (function prune(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (/^(\.v8-cache|test|tests|__tests__|docs?|example|examples|benchmark|\.github)$/i.test(e.name)) fs.rmSync(p, { recursive: true, force: true }); else prune(p); } else if (/\.(map|d\.ts|d\.mts|d\.cts|md|markdown|tsbuildinfo)$/i.test(e.name) && !/^licen/i.test(e.name)) fs.rmSync(p); } })(path.join(A, 'node_modules'));
  for (const f of fs.readdirSync(path.join(A, 'node_modules', 'xlsx', 'dist'))) if (f !== 'cpexcel.js') fs.rmSync(path.join(A, 'node_modules', 'xlsx', 'dist', f), { recursive: true });
  // el visor de pdf.js ya va en vendor/; para leer texto en Node queda la compilación «legacy»
  fs.writeFileSync(path.join(A, 'AVISOS-LICENCIAS.txt'), fs.readFileSync(path.join(ROOT, 'pack', 'AVISOS-LICENCIAS.txt')));
  fs.copyFileSync(path.join(ROOT, 'pack', 'AVISOS-LICENCIAS.txt'), path.join(OUT, 'AVISOS-LICENCIAS.txt'));
  fs.copyFileSync(path.join(ROOT, 'pack', 'TERMINOS-DE-USO.txt'), path.join(OUT, 'TERMINOS-DE-USO.txt'));
  fs.mkdirSync(path.join(OUT, 'licencias'), { recursive: true }); if (fs.existsSync(path.join(OUT, 'LICENSE'))) fs.renameSync(path.join(OUT, 'LICENSE'), path.join(OUT, 'licencias', 'electron.txt'));
  // licencia de Emil: código AGPL-3.0, arte CC BY 4.0, y la lista de terceros
  for (const f of ['LICENSE', 'LICENSE-ARTE.txt', 'LICENCIA.md', 'TERCEROS.md']) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f === 'LICENSE' ? 'LICENSE.txt' : f));
  // licencias completas de cada componente
  const L = path.join(OUT, 'licencias'); fs.mkdirSync(L, { recursive: true });
  for (const n of keep) { if (/^(sharp$|@img\/|onnxruntime-web$)/.test(n)) continue; const d = path.join(ROOT, 'node_modules', n); const f = fs.readdirSync(d).find(x => /^(licen[cs]e|copying)/i.test(x)); if (f) fs.copyFileSync(path.join(d, f), path.join(L, n.replace('/', '__') + '.txt')); }
  fs.copyFileSync(path.join(ROOT, 'app', 'ui', 'fonts', 'LICENCIA-inter.txt'), path.join(L, 'fuente-inter.txt'));
  fs.copyFileSync(path.join(ROOT, 'pack', 'licencias', '7-Zip-LGPL-2.1.txt'), path.join(L, '7-Zip-LGPL-2.1.txt')); fs.copyFileSync(path.join(Z7, 'LICENSE.txt'), path.join(L, '7zip-bin.txt'));
  fs.writeFileSync(path.join(L, 'modelo-voz-whisper.txt'), 'Modelo de voz Whisper «small» de OpenAI (licencia MIT), en la versión ONNX cuantizada publicada por Xenova (onnx-community).\nhttps://github.com/openai/whisper · https://huggingface.co/Xenova/whisper-small\nSe verificó que los archivos son idénticos a los publicados (SHA-256).\n');
  fs.writeFileSync(path.join(L, 'datos-ocr-tessdata.txt'), 'Datos de idioma español e inglés (tessdata_best, versión 4.0.0) del proyecto Tesseract OCR.\nLicencia Apache 2.0: https://github.com/tesseract-ocr/tessdata_best\n');
  // motor
  fs.mkdirSync(path.join(OUT, 'engines'), { recursive: true });
  fs.copyFileSync(path.join(FFW, 'bin', 'ffmpeg.exe'), path.join(OUT, 'engines', 'ffmpeg.exe'));
  fs.copyFileSync(path.join(FFW, 'LICENSE.txt'), path.join(OUT, 'engines', 'LICENCIA-FFmpeg.txt'));
  if (FFSRC) fs.cpSync(FFSRC, path.join(OUT, 'engines', 'codigo-fuente'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'engines', 'FFmpeg-LEEME.txt'), 'MOTOR DE VIDEO, AUDIO E IMAGEN DE EMIL\r\n\r\nEs FFmpeg, compilación LGPL v3 para Windows de 64 bits hecha por BtbN (' + path.basename(FFW) + '), sin x264 ni x265.\r\nEmil lo ejecuta como un programa aparte (engines\\ffmpeg.exe); puedes reemplazarlo por otra compilación de FFmpeg.\r\nLicencia: GNU LGPL 3 (LICENCIA-FFmpeg.txt). Código fuente: ' + (FFSRC ? 'carpeta codigo-fuente' : 'https://ffmpeg.org/download.html y https://github.com/BtbN/FFmpeg-Builds') + '.\r\nContacto: mrincon@theempire.tech · theempire.tech\r\n');
  // comprimidos: 7-Zip oficial (7za), sin el código de RAR, como programa aparte
  fs.copyFileSync(path.join(Z7, 'win', 'x64', '7za.exe'), path.join(OUT, 'engines', '7za.exe'));
  fs.writeFileSync(path.join(OUT, 'engines', '7-Zip-LEEME.txt'), 'MOTOR DE COMPRIMIDOS DE EMIL\r\n\r\nEs 7za, la versión independiente de 7-Zip (© Igor Pavlov, https://www.7-zip.org), sin el código de RAR.\r\nLicencia: GNU LGPL 2.1 o posterior. Emil lo ejecuta como un programa aparte (engines\\7za.exe).\r\nCódigo fuente: https://www.7-zip.org/download.html · Lo empaqueta 7zip-bin (MIT): https://github.com/develar/7zip-bin\r\n');
  // íconos e imágenes para la barra de Corto Suite
  fs.copyFileSync(path.join(ROOT, 'app', 'img', 'emil.ico'), path.join(OUT, 'emil.ico'));
  fs.mkdirSync(path.join(OUT, 'barra'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'app', 'img', 'emil_cabeza.png'), path.join(OUT, 'barra', 'emil_cabeza.png'));
  fs.copyFileSync(path.join(ROOT, 'work', 'emil_src.png'), path.join(OUT, 'barra', 'emil_cuerpo.png'));
  // ejecutable con su ícono y sus datos
  const exeOld = path.join(OUT, 'electron.exe'), exe = path.join(OUT, 'Emil Transmutador.exe');
  const obj = PE.NtExecutable.from(fs.readFileSync(exeOld), { ignoreCert: true }); const res = PE.NtExecutableResource.from(obj);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groups[0].id, groups[0].lang, ResEdit.Data.IconFile.from(fs.readFileSync(path.join(ROOT, 'app', 'img', 'emil.ico'))).icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: 'Emil', FileDescription: 'Emil — transmutador · complemento de Corto Suite', CompanyName: 'the empire', LegalCopyright: '© 2026 Miguel Ángel Rincón León (MIGUEL CODE) y the empire · AGPL-3.0', OriginalFilename: 'Emil Convertidor.exe', InternalName: 'Emil' });
  vi.setFileVersion(MA, MI, PA, 0, 1033); vi.setProductVersion(MA, MI, PA, 0, 1033); vi.outputToResourceEntries(res.entries); res.outputResource(obj);
  fs.writeFileSync(exe, Buffer.from(obj.generate())); fs.rmSync(exeOld);
  // lista de extensiones para «Abrir con» y para la barra de Corto
  const F = require(path.join(ROOT, 'app', 'engine', 'formats.js'));
  const exts = [...new Set(Object.values(F.F).flatMap(([, , ...e]) => e).filter(e => !e.includes('.')))].sort();
  fs.writeFileSync(path.join(DIST, 'extensiones.txt'), exts.join('\n'));
  // instalador
  const tpl = fs.readFileSync(path.join(ROOT, 'pack', 'emil.nsi.tpl'), 'utf8');
  const openWith = exts.map(e => `  WriteRegStr HKLM "Software\\Classes\\.${e}\\OpenWithProgids" "theempire.Emil.Archivo" ""\n  WriteRegStr HKLM "Software\\Classes\\Applications\\\${EXE}\\SupportedTypes" ".${e}" ""`).join('\n');
  const unOpenWith = exts.map(e => `  DeleteRegValue HKLM "Software\\Classes\\.${e}\\OpenWithProgids" "theempire.Emil.Archivo"`).join('\n');
  const terms = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(fs.readFileSync(path.join(ROOT, 'pack', 'TERMINOS-DE-USO.txt'), 'utf8').replace(/\r?\n/g, '\r\n'), 'utf16le')]);
  fs.writeFileSync(path.join(DIST, 'terminos-utf16.txt'), terms);
  // En Windows, makensis necesita rutas con «\\»; en Linux, con «/».
  const ruta = (base, resto) => { const r = base.replace(/\\/g, '/') + resto; return process.platform === 'win32' ? r.replace(/\//g, '\\') : r; };
  fs.writeFileSync(path.join(DIST, 'emil.nsi'), tpl.replace(/@VERSION@/g, VER).replace(/@DIST@([^"\r\n]*)/g, (m, r) => ruta(DIST, r)).replace(/@ROOT@([^"\r\n]*)/g, (m, r) => ruta(ROOT, r)).replace('@OPENWITH@', openWith).replace('@UNOPENWITH@', unOpenWith).replace('@ABRE@', exts.map(e => '.' + e).join(';')).replace('@ABREJSON@', exts.map(e => '.' + e).join(';')));
  console.log('listo', VER, exts.length, 'extensiones', keep.size, 'paquetes');
})().catch(e => { console.error(e); process.exit(1); });
