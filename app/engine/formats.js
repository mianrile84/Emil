'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Catálogo de formatos que Emil reconoce: familia, nombre legible y extensiones.
// La familia decide a qué se puede transmutar algo de forma coherente.

const FAM = {
  video: { name: 'Video', plural: 'Videos', icon: 'video' },
  audio: { name: 'Audio', plural: 'Audios', icon: 'audio' },
  imagen: { name: 'Imagen', plural: 'Imágenes', icon: 'image' },
  vector: { name: 'Vector', plural: 'Vectores', icon: 'vector' },
  documento: { name: 'Documento', plural: 'Documentos', icon: 'doc' },
  pdf: { name: 'PDF', plural: 'PDF', icon: 'pdf' },
  hoja: { name: 'Hoja de cálculo', plural: 'Hojas de cálculo', icon: 'sheet' },
  presentacion: { name: 'Presentación', plural: 'Presentaciones', icon: 'slides' },
  correo: { name: 'Correo', plural: 'Correos', icon: 'mail' },
  calendario: { name: 'Calendario', plural: 'Calendarios', icon: 'cal' },
  contactos: { name: 'Contactos', plural: 'Contactos', icon: 'contact' },
  datos: { name: 'Datos', plural: 'Datos', icon: 'data' },
  subtitulos: { name: 'Subtítulos', plural: 'Subtítulos', icon: 'subs' },
  fuente: { name: 'Fuente', plural: 'Fuentes', icon: 'font' },
  comprimido: { name: 'Comprimido', plural: 'Comprimidos', icon: 'zip' },
  libro: { name: 'Libro electrónico', plural: 'Libros electrónicos', icon: 'book' },
};

// id: [familia, nombre, extensiones…]
const F = {
  // video
  mp4: ['video', 'MP4', 'mp4', 'm4v'], mov: ['video', 'QuickTime MOV', 'mov', 'qt'], mkv: ['video', 'Matroska MKV', 'mkv'],
  webm: ['video', 'WebM', 'webm'], avi: ['video', 'AVI', 'avi', 'divx'], wmv: ['video', 'Windows Media (WMV)', 'wmv', 'asf'],
  flv: ['video', 'Flash Video', 'flv', 'f4v'], mpg: ['video', 'MPEG', 'mpg', 'mpeg', 'm2v', 'vob'], ts: ['video', 'MPEG-TS', 'ts', 'mts', 'm2ts'],
  '3gp': ['video', '3GP (celulares)', '3gp', '3g2'], ogv: ['video', 'Ogg Video', 'ogv'], mxf: ['video', 'MXF', 'mxf'],
  gif: ['imagen', 'GIF', 'gif'],
  // audio
  mp3: ['audio', 'MP3', 'mp3'], wav: ['audio', 'WAV', 'wav', 'wave'], flac: ['audio', 'FLAC', 'flac'], m4a: ['audio', 'AAC / M4A', 'm4a', 'aac', 'm4b', 'm4r'],
  ogg: ['audio', 'Ogg Vorbis', 'ogg', 'oga'], opus: ['audio', 'Opus', 'opus'], wma: ['audio', 'Windows Media Audio', 'wma'], aiff: ['audio', 'AIFF', 'aiff', 'aif', 'aifc'],
  alac: ['audio', 'Apple Lossless (ALAC)'], amr: ['audio', 'AMR (notas de voz)', 'amr'], ac3: ['audio', 'Dolby AC-3', 'ac3', 'eac3'], mka: ['audio', 'Matroska Audio', 'mka'],
  caf: ['audio', 'Core Audio (CAF)', 'caf'], au: ['audio', 'Sun AU', 'au', 'snd'], mod: ['audio', 'Música de módulos (MOD/XM/IT)', 'mod', 'xm', 'it', 's3m'],
  // imagen
  jpg: ['imagen', 'JPG', 'jpg', 'jpeg', 'jpe', 'jfif'], png: ['imagen', 'PNG', 'png', 'apng'], webp: ['imagen', 'WebP', 'webp'], bmp: ['imagen', 'BMP', 'bmp', 'dib'],
  tiff: ['imagen', 'TIFF', 'tif', 'tiff'], ico: ['imagen', 'Ícono de Windows (ICO)', 'ico', 'cur'], avif: ['imagen', 'AVIF', 'avif'], heic: ['imagen', 'HEIC / HEIF (iPhone)', 'heic', 'heif', 'hif'],
  jxl: ['imagen', 'JPEG XL', 'jxl'], tga: ['imagen', 'TGA', 'tga'], psd: ['imagen', 'Photoshop (PSD)', 'psd'], jp2: ['imagen', 'JPEG 2000', 'jp2', 'j2k'],
  ppm: ['imagen', 'PPM / PGM / PBM', 'ppm', 'pgm', 'pbm', 'pnm', 'pam'], dds: ['imagen', 'DDS (texturas)', 'dds'], pcx: ['imagen', 'PCX', 'pcx'], exr: ['imagen', 'OpenEXR', 'exr'],
  hdr: ['imagen', 'Radiance HDR', 'hdr'], qoi: ['imagen', 'QOI', 'qoi'], sgi: ['imagen', 'SGI', 'sgi', 'rgb'],
  raw: ['imagen', 'RAW de cámara', 'cr2', 'cr3', 'nef', 'nrw', 'arw', 'srf', 'sr2', 'dng', 'orf', 'rw2', 'raf', 'pef', 'srw', 'erf', 'kdc', '3fr', 'mrw', 'x3f'],
  // vector
  svg: ['vector', 'SVG', 'svg'], svgz: ['vector', 'SVG comprimido', 'svgz'], ai: ['vector', 'Illustrator (compatible con PDF)', 'ai'], eps: ['vector', 'EPS', 'eps', 'ps'],
  // documentos
  docx: ['documento', 'Word (DOCX)', 'docx', 'docm', 'dotx'], doc: ['documento', 'Word 97–2003 (DOC)', 'doc', 'dot'], odt: ['documento', 'OpenDocument Texto (ODT)', 'odt', 'ott'],
  rtf: ['documento', 'Texto enriquecido (RTF)', 'rtf'], txt: ['documento', 'Texto plano (TXT)', 'txt', 'text', 'log'], md: ['documento', 'Markdown', 'md', 'markdown', 'mdown'],
  html: ['documento', 'Página web (HTML)', 'html', 'htm', 'xhtml'], mht: ['documento', 'Página web archivada (MHT)', 'mht', 'mhtml'], pages: ['documento', 'Apple Pages', 'pages'],
  wps: ['documento', 'WPS / Works', 'wps', 'wpd'], tex: ['documento', 'LaTeX', 'tex'],
  pdf: ['pdf', 'PDF', 'pdf'], xps: ['pdf', 'XPS', 'xps', 'oxps'],
  // hojas
  xlsx: ['hoja', 'Excel (XLSX)', 'xlsx', 'xlsm', 'xltx'], xls: ['hoja', 'Excel 97–2003 (XLS)', 'xls', 'xlt'], xlsb: ['hoja', 'Excel binario (XLSB)', 'xlsb'], ods: ['hoja', 'OpenDocument Hoja (ODS)', 'ods', 'ots'],
  csv: ['hoja', 'CSV', 'csv'], tsv: ['hoja', 'TSV (tabulado)', 'tsv', 'tab'], numbers: ['hoja', 'Apple Numbers', 'numbers'], dbf: ['hoja', 'dBASE (DBF)', 'dbf'],
  // presentaciones
  pptx: ['presentacion', 'PowerPoint (PPTX)', 'pptx', 'pptm', 'ppsx', 'potx'], ppt: ['presentacion', 'PowerPoint 97–2003 (PPT)', 'ppt', 'pps', 'pot'],
  odp: ['presentacion', 'OpenDocument Presentación (ODP)', 'odp', 'otp'], key: ['presentacion', 'Apple Keynote', 'key'],
  // correo
  eml: ['correo', 'Correo (EML)', 'eml'], msg: ['correo', 'Correo de Outlook (MSG)', 'msg', 'oft'], mbox: ['correo', 'Buzón MBOX', 'mbox', 'mbx'], emlx: ['correo', 'Apple Mail (EMLX)', 'emlx'],
  // calendario
  ics: ['calendario', 'iCalendar (ICS)', 'ics', 'ical', 'icalendar', 'ifb'], vcs: ['calendario', 'vCalendar 1.0 (VCS)', 'vcs'],
  // contactos
  vcf: ['contactos', 'vCard (VCF)', 'vcf', 'vcard'], ldif: ['contactos', 'LDIF (libreta de direcciones)', 'ldif', 'ldi'],
  // datos
  json: ['datos', 'JSON', 'json', 'jsonc', 'geojson'], yaml: ['datos', 'YAML', 'yaml', 'yml'], xml: ['datos', 'XML', 'xml'], toml: ['datos', 'TOML', 'toml'],
  ini: ['datos', 'INI / configuración', 'ini', 'cfg', 'conf'], plist: ['datos', 'Lista de propiedades (PLIST)', 'plist'], env: ['datos', 'Variables (.env / .properties)', 'env', 'properties'],
  ndjson: ['datos', 'JSON por líneas (NDJSON)', 'ndjson', 'jsonl'],
  // subtítulos
  srt: ['subtitulos', 'SubRip (SRT)', 'srt'], vtt: ['subtitulos', 'WebVTT', 'vtt'], ass: ['subtitulos', 'Advanced SubStation (ASS/SSA)', 'ass', 'ssa'],
  sbv: ['subtitulos', 'YouTube (SBV)', 'sbv'], lrc: ['subtitulos', 'Letras sincronizadas (LRC)', 'lrc'], sub: ['subtitulos', 'MicroDVD (SUB)', 'sub'],
  // fuentes
  ttf: ['fuente', 'TrueType (TTF)', 'ttf'], otf: ['fuente', 'OpenType (OTF)', 'otf'], woff: ['fuente', 'WOFF', 'woff'], woff2: ['fuente', 'WOFF2', 'woff2'],
  // comprimidos
  zip: ['comprimido', 'ZIP', 'zip'], tar: ['comprimido', 'TAR', 'tar'], tgz: ['comprimido', 'TAR.GZ', 'tgz', 'tar.gz'], gz: ['comprimido', 'GZIP', 'gz'],
  '7z': ['comprimido', '7-Zip', '7z'], rar: ['comprimido', 'RAR', 'rar'], bz2: ['comprimido', 'BZIP2', 'bz2', 'tbz2', 'tar.bz2'], xz: ['comprimido', 'XZ', 'xz', 'txz', 'tar.xz'],
  cab: ['comprimido', 'Gabinete de Windows (CAB)', 'cab'], iso: ['comprimido', 'Imagen de disco (ISO)', 'iso'],
  // libros
  epub: ['libro', 'EPUB', 'epub'], fb2: ['libro', 'FictionBook (FB2)', 'fb2'],
};

const BY_EXT = {};
for (const [id, [fam, name, ...exts]] of Object.entries(F)) for (const e of exts) if (!BY_EXT[e]) BY_EXT[e] = id;

const info = id => { const f = F[id]; return f ? { id, fam: f[0], name: f[1], ext: f[2] || id, exts: f.slice(2) } : null; };

function extOf(p) {
  const b = String(p).toLowerCase().split(/[\\/]/).pop();
  for (const dbl of ['tar.gz', 'tar.bz2', 'tar.xz']) if (b.endsWith('.' + dbl)) return dbl;
  const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i + 1) : '';
}

// Reconocer por el contenido cuando la extensión falta o miente.
function sniff(buf, ext) {
  const s = (a, b) => buf.slice(a, b).toString('latin1');
  const head = buf.slice(0, 4096).toString('utf8');
  const h4 = buf.readUInt32BE ? (buf.length >= 4 ? buf.readUInt32BE(0) : 0) : 0;
  if (s(0, 5) === '%PDF-') return ext === 'ai' ? 'ai' : 'pdf';
  if (h4 === 0x89504e47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (s(0, 6) === 'GIF87a' || s(0, 6) === 'GIF89a') return 'gif';
  if (s(0, 2) === 'BM') return 'bmp';
  if (s(0, 4) === 'II*\0' || s(0, 4) === 'MM\0*') return BY_EXT[ext] === 'raw' ? 'raw' : 'tiff';
  if (s(0, 4) === '8BPS') return 'psd';
  if (s(0, 4) === 'RIFF') { const t = s(8, 12); if (t === 'WAVE') return 'wav'; if (t === 'WEBP') return 'webp'; if (t === 'AVI ') return 'avi'; }
  if (s(4, 8) === 'ftyp') {
    const b = s(8, 12).toLowerCase();
    if (/heic|heix|hevc|mif1|msf1|heis/.test(b)) return 'heic'; if (/avif|avis/.test(b)) return 'avif';
    if (/m4a |m4b |m4p /.test(b)) return 'm4a'; if (/qt  /.test(b)) return 'mov'; if (/3gp|3g2/.test(b)) return '3gp';
    if (/crx /.test(b)) return 'raw'; if (/jxl /.test(b)) return 'jxl'; return 'mp4';
  }
  if (s(0, 4) === 'OggS') return ext === 'opus' ? 'opus' : (buf.includes('theora') ? 'ogv' : (buf.slice(0, 200).includes('OpusHead') ? 'opus' : 'ogg'));
  if (s(0, 4) === 'fLaC') return 'flac';
  if (s(0, 3) === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && ext !== 'jpg')) return 'mp3';
  if (h4 === 0x1a45dfa3) return head.includes('webm') ? 'webm' : (ext === 'mka' ? 'mka' : 'mkv');
  if (s(0, 4) === 'FORM' && /AIF/.test(s(8, 12))) return 'aiff';
  if (s(0, 6) === '#!AMR\n') return 'amr';
  if (s(0, 3) === 'FLV') return 'flv';
  if (buf[0] === 0x30 && buf[1] === 0x26 && buf[2] === 0xb2) return ext === 'wma' ? 'wma' : 'wmv';
  if (s(0, 4) === 'wOFF') return 'woff'; if (s(0, 4) === 'wOF2') return 'woff2'; if (s(0, 4) === 'OTTO') return 'otf';
  if (h4 === 0x00010000 && ['ttf', 'otf', ''].includes(ext)) return 'ttf';
  if (s(0, 2) === '\x1f\x8b') return ext === 'svgz' ? 'svgz' : (ext === 'tgz' || ext === 'tar.gz' ? 'tgz' : 'gz');
  if (s(0, 6) === '7z\xbc\xaf\x27\x1c') return '7z';
  if (s(0, 4) === 'Rar!') return 'rar';
  if (s(0, 3) === 'BZh') return 'bz2';
  if (s(0, 6) === '\xfd7zXZ\0') return 'xz';
  if (s(0, 4) === 'MSCF') return 'cab';
  if (s(257, 262) === 'ustar') return 'tar';
  if (h4 === 0xd0cf11e0) { // contenedor OLE de Office: decide la extensión o el contenido
    if (['doc', 'xls', 'ppt', 'msg'].includes(BY_EXT[ext])) return BY_EXT[ext];
    const t = buf.toString('utf16le');
    if (t.includes('__substg1.0_') || buf.includes('__substg1.0_')) return 'msg';
    if (t.includes('WordDocument')) return 'doc'; if (t.includes('Workbook') || t.includes('Book')) return 'xls'; if (t.includes('PowerPoint')) return 'ppt';
    return BY_EXT[ext] || 'doc';
  }
  if (s(0, 2) === 'PK') { // contenedor ZIP: Office, OpenDocument, EPUB, Apple…
    const z = buf.slice(0, Math.min(buf.length, 65536)).toString('latin1');
    const mt = /mimetypeapplication\/([a-z0-9.+-]+)/.exec(z);
    if (mt) { const m = mt[1]; if (m === 'epub+zip') return 'epub'; if (m.includes('text')) return 'odt'; if (m.includes('spreadsheet')) return 'ods'; if (m.includes('presentation')) return 'odp'; }
    if (z.includes('word/')) return 'docx'; if (z.includes('xl/')) return ext === 'xlsb' ? 'xlsb' : 'xlsx'; if (z.includes('ppt/')) return 'pptx';
    if (['pages', 'numbers', 'key', 'xps', 'docx', 'xlsx', 'pptx', 'epub', 'odt', 'ods', 'odp', 'apk'].includes(BY_EXT[ext] || ext)) return BY_EXT[ext] || 'zip';
    return 'zip';
  }
  const t = head.replace(/^\ufeff/, '').trimStart();
  if (/^BEGIN:VCALENDAR/i.test(t)) return /VERSION:1\.0/i.test(head) ? 'vcs' : 'ics';
  if (/^BEGIN:VCARD/i.test(t)) return 'vcf';
  if (/^From \S+/.test(t) && /\n(From|Date|Subject):/i.test(head)) return 'mbox';
  if (/^\d+\s*\n(Return-Path|Received|From|Date|Message-ID|X-)/i.test(t)) return 'emlx';
  if (/^(Return-Path|Received|Delivered-To|MIME-Version|Message-ID|X-[\w-]+|From|Date|Subject|To):/im.test(t.slice(0, 300)) && /\n(Subject|From):/i.test(head)) return 'eml';
  if (/^\{\\rtf/.test(t)) return 'rtf';
  if (/^<\?xml[^>]*>\s*<!DOCTYPE plist|^<plist/i.test(t)) return 'plist';
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(t) || /<svg[\s>]/i.test(head) && ext === 'svg') return 'svg';
  if (/^<!doctype html|^<html/i.test(t)) return 'html';
  if (/^\[Script Info\]/i.test(t)) return 'ass';
  if (/^WEBVTT/.test(t)) return 'vtt';
  if (/^\d+\r?\n\d\d:\d\d:\d\d[,.]\d{3}\s*-->/.test(t)) return 'srt';
  if (/^%!PS-Adobe/.test(t)) return 'eps';
  if (/^dn:\s/im.test(t.slice(0, 200))) return 'ldif';
  return null;
}

function detect(p, buf) {
  const ext = extOf(p);
  const byExt = BY_EXT[ext] || null;
  let id = buf && buf.length ? sniff(buf, ext) : null;
  // si la extensión es más específica que el contenido, gana la extensión (p. ej. un .xlsm, un .m4v o un .svg dentro de un ZIP raro)
  if (byExt && id) {
    const a = info(byExt), b = info(id);
    const sameFam = a.fam === b.fam || (id === 'zip' && ['comprimido', 'libro', 'documento', 'hoja', 'presentacion'].includes(a.fam)) || (id === 'mp4' && ['video', 'audio'].includes(a.fam)) || (id === 'xml' || id === 'html');
    if (sameFam || ['csv', 'tsv', 'txt', 'md', 'json', 'yaml', 'toml', 'ini', 'env', 'ndjson', 'tex', 'sub', 'lrc', 'sbv'].includes(byExt)) id = byExt;
    if (id === 'zip' && byExt) id = byExt;
  }
  if (!id) id = byExt;
  if (!id && buf) { // texto sin pistas: ¿JSON, CSV o texto?
    const t = buf.slice(0, 4096).toString('utf8').replace(/^\ufeff/, '').trim();
    if (/^[{[]/.test(t)) id = 'json'; else if (/^<\?xml|^</.test(t)) id = 'xml';
    else if (!/[\x00-\x08\x0e-\x1f]/.test(t)) id = t.split('\n').slice(0, 3).every(l => (l.match(/[,;]/g) || []).length >= 1) ? 'csv' : 'txt';
  }
  return id ? info(id) : null;
}

module.exports = { FAM, F, BY_EXT, info, extOf, sniff, detect };
