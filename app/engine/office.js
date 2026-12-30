'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Si el equipo tiene Word, Excel, PowerPoint u Outlook (o LibreOffice), Emil los usa por detrás:
// así un .doc viejo o un Excel con formato salen idénticos. Una tarea de Office a la vez.
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const { register } = require('./registry');

const ENV = { word: false, excel: false, powerpoint: false, outlook: false, libre: null, tar: null };
const isWin = process.platform === 'win32';

function regHas(key) { return new Promise(res => { if (!isWin) return res(false); execFile('reg', ['query', key], { windowsHide: true }, e => res(!e)); }); }
async function detect() {
  if (isWin) {
    const [w, x, p, o] = await Promise.all(['Word', 'Excel', 'PowerPoint', 'Outlook'].map(a => regHas(`HKCR\\${a}.Application\\CLSID`)));
    Object.assign(ENV, { word: w, excel: x, powerpoint: p, outlook: o });
    const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
    ENV.libre = pf.map(d => path.join(d, 'LibreOffice', 'program', 'soffice.exe')).find(p => fs.existsSync(p)) || null;
    const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'); ENV.tar = fs.existsSync(tar) ? tar : null;
  } else {
    ENV.libre = ['/usr/bin/soffice', '/usr/lib/libreoffice/program/soffice', '/opt/libreoffice/program/soffice'].find(p => fs.existsSync(p)) || null;
    ENV.tar = ['/usr/bin/bsdtar'].find(p => fs.existsSync(p)) || null;
  }
  if (process.env.EMIL_NO_OFFICE) Object.assign(ENV, { word: false, excel: false, powerpoint: false, outlook: false, libre: null });
  return ENV;
}

let chain = Promise.resolve();
const serial = fn => { const p = chain.then(fn, fn); chain = p.catch(() => { }); return p; };

function ps(script, args, signal) {
  return serial(() => new Promise((resolve, reject) => {
    const f = path.join(os.tmpdir(), `emil-${process.pid}-${Date.now()}.ps1`);
    fs.writeFileSync(f, '\ufeff' + script, 'utf8');
    const p = execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f, ...args], { windowsHide: true, timeout: 15 * 60 * 1000, maxBuffer: 8 << 20 }, (e, out, err) => {
      try { fs.unlinkSync(f); } catch { }
      if (signal && signal.aborted) return reject(Object.assign(new Error('Cancelado'), { cancelled: true }));
      if (e) return reject(new Error(String(err || e.message).split('\n').filter(l => l.trim() && !/^\s*(At |\+|CategoryInfo|FullyQualified)/.test(l)).slice(0, 2).join(' ') || 'Office no pudo transmutarlo.'));
      resolve(String(out));
    });
    if (signal) signal.addEventListener('abort', () => { try { p.kill(); } catch { } }, { once: true });
  }));
}

const PS = {
  word: `param([string]$In,[string]$Out,[int]$Fmt)
$ErrorActionPreference='Stop'; $w=New-Object -ComObject Word.Application; $w.Visible=$false; $w.DisplayAlerts=0
try { $d=$w.Documents.Open($In,$false,$true,$false); $d.SaveAs2([ref]$Out,[ref]$Fmt); $d.Close([ref]0) } finally { $w.Quit([ref]0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($w) }`,
  excel: `param([string]$In,[string]$Out,[int]$Fmt)
$ErrorActionPreference='Stop'; $x=New-Object -ComObject Excel.Application; $x.Visible=$false; $x.DisplayAlerts=$false; $x.AskToUpdateLinks=$false
try { $b=$x.Workbooks.Open($In,0,$true); if($Fmt -eq -1){ $b.ExportAsFixedFormat(0,$Out) } else { $b.SaveAs($Out,$Fmt) }; $b.Close($false) } finally { $x.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($x) }`,
  powerpoint: `param([string]$In,[string]$Out,[int]$Fmt)
$ErrorActionPreference='Stop'; $p=New-Object -ComObject PowerPoint.Application
try { $r=$p.Presentations.Open($In,-1,0,0); $r.SaveAs($Out,$Fmt); $r.Close() } finally { $p.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($p) }`,
  outlook: `param([string]$In,[string]$Out,[int]$Fmt)
$ErrorActionPreference='Stop'; $o=New-Object -ComObject Outlook.Application
$it=$o.Session.OpenSharedItem($In); $it.SaveAs($Out,$Fmt); $it.Close(1); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($o)`,
};

function libre(src, filter, ext, ctx) {
  return serial(() => new Promise((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(ctx.tmp, 'lo-'));
    const prof = 'file:///' + path.join(os.tmpdir(), 'emil-libreoffice').replace(/\\/g, '/').replace(/^\//, '');
    const p = execFile(ENV.libre, ['-env:UserInstallation=' + prof, '--headless', '--norestore', '--nolockcheck', ...(/\.(html?|mht|mhtml)$/i.test(src) ? ['--infilter=HTML (StarWriter)'] : []), '--convert-to', filter, '--outdir', dir, src], { windowsHide: true, timeout: 15 * 60 * 1000 }, (e, out, err) => {
      if (ctx.signal && ctx.signal.aborted) return reject(Object.assign(new Error('Cancelado'), { cancelled: true }));
      const got = fs.readdirSync(dir).find(n => n.toLowerCase().endsWith('.' + ext));
      if (!got) return reject(new Error('LibreOffice no pudo transmutarlo. ' + String(err || '').split('\n')[0]));
      resolve(path.join(dir, got));
    });
    if (ctx.signal) ctx.signal.addEventListener('abort', () => { try { p.kill(); } catch { } }, { once: true });
  }));
}

// cómo llegar a cada destino con cada programa
const WORD = { pdf: 17, docx: 16, doc: 0, odt: 23, rtf: 6, txt: 7, html: 10 };
const EXCEL = { xlsx: 51, xls: 56, xlsb: 50, ods: 60, csv: 62, pdf: -1, html: 44 };
const PPT = { pptx: 24, ppt: 1, odp: 35, pdf: 32, png: 18, jpg: 17 };
const LO = { pdf: ['pdf', 'pdf'], docx: ['docx:MS Word 2007 XML', 'docx'], doc: ['doc:MS Word 97', 'doc'], odt: ['odt', 'odt'], rtf: ['rtf', 'rtf'], txt: ['txt:Text (encoded):UTF8', 'txt'], html: ['html', 'html'],
  xlsx: ['xlsx:Calc MS Excel 2007 XML', 'xlsx'], xls: ['xls:MS Excel 97', 'xls'], ods: ['ods', 'ods'], csv: ['csv:Text - txt - csv (StarCalc):44,34,76,1', 'csv'], xlsb: null,
  pptx: ['pptx:Impress MS PowerPoint 2007 XML', 'pptx'], ppt: ['ppt:MS PowerPoint 97', 'ppt'], odp: ['odp', 'odp'] };

async function viaOffice(kind, ctx, to) {
  const ext = to === 'png' || to === 'jpg' ? null : to;
  const out = ext ? ctx.out(ext) : ctx.outDir('diapositivas');
  const map = { word: WORD, excel: EXCEL, powerpoint: PPT }[kind];
  if (ENV[kind] && map && map[to] != null) {
    await ps(PS[kind], [path.resolve(ctx.src), path.resolve(out), String(map[to])], ctx.signal);
    if (!ext) { // PowerPoint crea una carpeta con las diapositivas
      if (!fs.readdirSync(out).length) throw new Error('PowerPoint no exportó las diapositivas.');
    } else if (!fs.existsSync(out)) throw new Error('Office no generó el archivo.');
    return [out];
  }
  if (ENV.libre && LO[to]) {
    const got = await libre(path.resolve(ctx.src), LO[to][0], LO[to][1], ctx);
    fs.copyFileSync(got, out); return [out];
  }
  if (ENV.libre && !ext) { // diapositivas en imagen con LibreOffice: primero PDF y luego páginas
    const pdf = await libre(path.resolve(ctx.src), 'pdf', 'pdf', ctx);
    const imgs = await ctx.helpers.pdfToImages(pdf, { fmt: to, scale: 2 });
    imgs.forEach((b, i) => fs.writeFileSync(path.join(out, `diapositiva_${String(i + 1).padStart(3, '0')}.${to}`), b));
    return [out];
  }
  throw new Error('No hay Office ni LibreOffice para esto.');
}

// ---------- rutas con Office (se registran primero: ganan cuando están) ----------
const WORD_IN = ['docx', 'doc', 'odt', 'rtf', 'wps', 'html', 'mht'];
const WLABEL = { pdf: 'PDF', docx: 'Word (DOCX)', doc: 'Word 97–2003 (DOC)', odt: 'OpenDocument (ODT)', rtf: 'Texto enriquecido (RTF)' };
for (const to of ['pdf', 'docx', 'doc', 'odt', 'rtf']) register({
  id: 'word-' + to, dest: 'doc-' + to, label: WLABEL[to], ext: to, group: 'Documento', needs: 'word', engineLabel: 'Office', showWhenMissing: to === 'doc',
  from: f => WORD_IN.includes(f) && f !== to, hint: to === 'pdf' ? 'Idéntico a como se ve' : '',
  run: ctx => viaOffice('word', ctx, to),
});
register({ id: 'word-pdf2docx', dest: 'doc-docx', label: 'Word (DOCX)', ext: 'docx', group: 'Documento', needs: 'word-only', engineLabel: 'Word', from: f => f === 'pdf', hint: 'Word rearma el diseño', run: ctx => viaOffice('word', ctx, 'docx') });

const XL_IN = ['xlsx', 'xls', 'xlsb', 'ods', 'csv', 'tsv', 'dbf'];
const XLABEL = { xlsx: 'Excel (XLSX)', xls: 'Excel 97–2003 (XLS)', xlsb: 'Excel binario (XLSB)', ods: 'OpenDocument Hoja (ODS)', pdf: 'PDF' };
for (const to of ['xlsx', 'xls', 'ods', 'pdf', 'xlsb']) register({
  id: 'excel-' + to, dest: 'sheet-' + to, label: XLABEL[to], ext: to, group: to === 'pdf' ? 'PDF' : 'Hoja de cálculo', needs: 'excel', engineLabel: 'Office',
  from: f => XL_IN.includes(f) && f !== to && !(to === 'xlsb' && !ENV.excel), hint: to === 'pdf' ? 'Con el formato de la hoja' : '',
  run: ctx => viaOffice('excel', ctx, to),
});

const PP_IN = ['pptx', 'ppt', 'odp'];
const PLABEL = { pdf: 'PDF', pptx: 'PowerPoint (PPTX)', ppt: 'PowerPoint 97–2003 (PPT)', odp: 'OpenDocument (ODP)', png: 'Diapositivas en PNG', jpg: 'Diapositivas en JPG' };
for (const to of ['pdf', 'pptx', 'ppt', 'odp', 'png', 'jpg']) register({
  id: 'ppt-' + to, dest: 'pres-' + to, label: PLABEL[to], ext: to, group: to === 'pdf' ? 'PDF' : to.length === 3 && (to === 'png' || to === 'jpg') ? 'Imagen' : 'Presentación', needs: 'powerpoint', engineLabel: 'Office', folder: to === 'png' || to === 'jpg', showWhenMissing: to === 'pdf',
  from: f => PP_IN.includes(f) && f !== to,
  run: ctx => viaOffice('powerpoint', ctx, to),
});

// Outlook: el homólogo exacto de un MSG (cita → ICS, contacto → VCF) y al revés
const OL = { ics: [8, 'Calendario (ICS)', 'Calendario'], vcf: [6, 'Contacto (VCF)', 'Contactos'], 'msg-from': [9, 'Outlook (MSG)', 'Correo'] };
register({ id: 'outlook-ics', dest: 'cal-from-msg', label: 'Calendario (ICS)', ext: 'ics', group: 'Calendario', needs: 'outlook', engineLabel: 'Outlook', from: f => f === 'msg', hint: 'Si el MSG es una cita',
  async run(ctx) { const o = ctx.out('ics'); await ps(PS.outlook, [path.resolve(ctx.src), path.resolve(o), '8'], ctx.signal); return [o]; } });
register({ id: 'outlook-vcf', dest: 'vcf-from-msg', label: 'Contacto (VCF)', ext: 'vcf', group: 'Contactos', needs: 'outlook', engineLabel: 'Outlook', from: f => f === 'msg', hint: 'Si el MSG es un contacto',
  async run(ctx) { const o = ctx.out('vcf'); await ps(PS.outlook, [path.resolve(ctx.src), path.resolve(o), '6'], ctx.signal); return [o]; } });
register({ id: 'outlook-to-msg', dest: 'outlook-msg', label: 'Elemento de Outlook (MSG)', ext: 'msg', group: 'Correo', needs: 'outlook', engineLabel: 'Outlook', from: f => f === 'ics' || f === 'vcf', hint: 'Para arrastrar a Outlook',
  async run(ctx) { const o = ctx.out('msg'); await ps(PS.outlook, [path.resolve(ctx.src), path.resolve(o), '9'], ctx.signal); return [o]; } });

module.exports = { ENV, detect, viaOffice, ps };
