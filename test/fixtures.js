// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Genera un archivo de muestra de cada tipo para probar todas las rutas de Emil.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), zlib = require('zlib');
const M = require(path.join(__dirname, '..', 'node_modules', 'jszip'));
const D = process.argv[2] || process.env.FX || path.join(require('os').tmpdir(), 'emil-fx'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a]);
const W = (n, d) => fs.writeFileSync(path.join(D, n), d);
const req = m => require(path.join(__dirname, '..', 'node_modules', m));
(async () => {
  // video y audio
  ff('-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(D, 'video.mp4'));
  ff('-i', path.join(D, 'video.mp4'), '-c', 'copy', path.join(D, 'video.mkv'));
  ff('-i', path.join(D, 'video.mp4'), '-c:v', 'libvpx-vp9', '-b:v', '300k', '-c:a', 'libopus', path.join(D, 'video.webm'));
  ff('-i', path.join(D, 'video.mp4'), '-c:v', 'mpeg4', '-c:a', 'libmp3lame', path.join(D, 'video.avi'));
  ff('-i', path.join(D, 'video.mp4'), '-c', 'copy', path.join(D, 'video.mov'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', '-c:a', 'libmp3lame', path.join(D, 'audio.mp3'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', path.join(D, 'audio.wav'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', path.join(D, 'audio.flac'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', '-c:a', 'libvorbis', path.join(D, 'audio.ogg'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', '-c:a', 'aac', path.join(D, 'audio.m4a'));
  // imágenes
  ff('-f', 'lavfi', '-i', 'testsrc2=size=400x300', '-frames:v', '1', path.join(D, 'foto.jpg'));
  ff('-f', 'lavfi', '-i', 'color=c=red@0.5:s=200x120,format=rgba', '-vf', 'drawbox=x=20:y=20:w=80:h=60:c=blue@1:t=fill', '-frames:v', '1', path.join(D, 'transparente.png'));
  ff('-i', path.join(D, 'foto.jpg'), path.join(D, 'foto.webp')); ff('-i', path.join(D, 'foto.jpg'), path.join(D, 'foto.bmp')); ff('-i', path.join(D, 'foto.jpg'), path.join(D, 'foto.tif'));
  ff('-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=8:duration=1.5', path.join(D, 'anim.gif'));
  ff('-i', path.join(D, 'foto.jpg'), '-vf', 'scale=64:64', path.join(D, 'icono.ico'));
  { const { writePsd } = req('ag-psd'); const w = 64, h = 48, data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) data.set([i % 255, 120, 200, 255], i * 4); W('diseno.psd', Buffer.from(writePsd({ width: w, height: h, imageData: { width: w, height: h, data }, children: [] }, { generateThumbnail: false }))); }
  W('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120"><rect width="200" height="120" fill="#f5efe4"/><circle cx="60" cy="60" r="40" fill="#c8372d"/><text x="110" y="70" font-family="Arial" font-size="28" fill="#1d1a17">Emil</text></svg>');
  // documentos
  W('notas.md', '# Título de prueba\n\nUn párrafo con **negrita**, *cursiva* y ñandú.\n\n- uno\n- dos\n\n| a | b |\n|---|---|\n| 1 | 2 |\n');
  W('texto.txt', 'Hola, esto es texto plano.\n\nSegundo párrafo con tildes: canción, árbol.\n');
  W('pagina.html', '<!doctype html><html><head><title>Página</title></head><body><h1>Encabezado</h1><p>Texto con <b>negrita</b> y <a href="https://theempire.tech">enlace</a>.</p><ul><li>a</li><li>b</li></ul></body></html>');
  W('carta.rtf', '{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Times;}}\\f0\\fs24 Hola {\\b mundo} con caf\\\'e9 y \\u241?and\\u250?.\\par Segunda l\\\'ednea.\\par}');
  W('libro.fb2', '<?xml version="1.0" encoding="utf-8"?><FictionBook><description><title-info><book-title>Cuento</book-title></title-info></description><body><section><title><p>Capítulo uno</p></title><p>Érase una <emphasis>vez</emphasis>.</p></section></body></FictionBook>');
  W('articulo.tex', '\\documentclass{article}\\begin{document}\\section{Intro}Hola \\textbf{mundo}.\\begin{itemize}\\item uno\\item dos\\end{itemize}\\end{document}');
  W('web.mht', 'MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="B1"\r\n\r\n--B1\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Location: http://x/index.html\r\n\r\n<html><body><h1>Archivada</h1><img src="http://x/a.png"></body></html>\r\n--B1\r\nContent-Type: image/png\r\nContent-Transfer-Encoding: base64\r\nContent-Location: http://x/a.png\r\n\r\n' + fs.readFileSync(path.join(D, 'transparente.png')).toString('base64') + '\r\n--B1--\r\n');
  { const docx = req('docx'); const d = new docx.Document({ sections: [{ children: [new docx.Paragraph({ text: 'Informe', heading: docx.HeadingLevel.HEADING_1 }), new docx.Paragraph({ children: [new docx.TextRun('Texto normal y '), new docx.TextRun({ text: 'negrita', bold: true })] })] }] }); W('informe.docx', await docx.Packer.toBuffer(d)); }
  { const H = require(path.join(__dirname, '..', 'app', 'engine') + '/html'); W('documento.odt', await H.toOdt('<h1>ODT</h1><p>Hola <b>ODT</b></p><ul><li>x</li></ul>', 'ODT')); }
  { const Dd = require(path.join(__dirname, '..', 'app', 'engine') + '/docs'); W('libro.epub', await Dd.htmlToEpub('<h1>Uno</h1><p>Primer capítulo.</p><h1>Dos</h1><p>Segundo.</p>', 'Libro de prueba', 'Emil')); }
  { const { PDFDocument, StandardFonts } = req('pdf-lib'); const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.Helvetica); for (let i = 1; i <= 2; i++) { const p = d.addPage([595, 842]); p.drawText('Pagina ' + i + ' del PDF de prueba', { x: 60, y: 760, size: 22, font: f }); p.drawText('Un parrafo de texto normal para extraer.', { x: 60, y: 720, size: 12, font: f }); } W('documento.pdf', await d.save()); fs.copyFileSync(path.join(D, 'documento.pdf'), path.join(D, 'dibujo.ai')); }
  { const z = new M(); z.file('[Content_Types].xml', '<Types/>'); z.file('ppt/presentation.xml', '<p/>'); z.file('ppt/slides/slide1.xml', '<p:sld><a:p><a:r><a:t>Bienvenida</a:t></a:r></a:p><a:p><a:r><a:t>Punto uno</a:t></a:r></a:p></p:sld>'); z.file('ppt/slides/slide2.xml', '<p:sld><a:p><a:r><a:t>Cierre</a:t></a:r></a:p></p:sld>'); z.file('ppt/media/image1.png', fs.readFileSync(path.join(D, 'transparente.png'))); W('charla.pptx', await z.generateAsync({ type: 'nodebuffer' })); }
  // hojas
  { const XL = req('xlsx'); const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Nombre', 'Edad', 'Ciudad'], ['Ana', 31, 'Bogotá'], ['Luis', 45, 'Medellín']]), 'Personas'); XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Producto', 'Precio'], ['Café', 12000]]), 'Ventas'); XL.writeFile(wb, path.join(D, 'libro.xlsx')); XL.writeFile(wb, path.join(D, 'libro.ods')); XL.writeFile(wb, path.join(D, 'libro.xls'), { bookType: 'biff8' }); }
  W('tabla.csv', 'Nombre;Edad;Ciudad\nAna;31;Bogotá\nLuis;45;Medellín\n');
  // correo
  const png64 = fs.readFileSync(path.join(D, 'transparente.png')).toString('base64');
  W('correo.eml', `From: "Miguel Rincón" <mrincon@theempire.tech>\r\nTo: Ana <ana@ejemplo.com>, luis@ejemplo.com\r\nCc: equipo@theempire.tech\r\nSubject: =?UTF-8?B?${Buffer.from('Reunión de diseño ✓').toString('base64')}?=\r\nDate: Tue, 15 Dec 2026 10:30:00 -0500\r\nMessage-ID: <abc123@theempire.tech>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="M"\r\n\r\n--M\r\nContent-Type: multipart/related; boundary="R"\r\n\r\n--R\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Hola equipo, mañana revisamos <b>Emil</b>.</p><img src="cid:logo1">\r\n--R\r\nContent-Type: image/png\r\nContent-ID: <logo1>\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: inline\r\n\r\n${png64}\r\n--R--\r\n--M\r\nContent-Type: text/plain; name="notas.txt"\r\nContent-Disposition: attachment; filename="notas.txt"\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from('nota adjunta').toString('base64')}\r\n--M--\r\n`);
  W('buzon.mbox', 'From mrincon@theempire.tech Tue Dec 15 10:30:00 2026\nFrom: mrincon@theempire.tech\nTo: ana@ejemplo.com\nSubject: Uno\nDate: Tue, 15 Dec 2026 10:30:00 -0500\n\nPrimer correo\n>From aqui no se parte\n\nFrom ana@ejemplo.com Wed Dec 16 09:00:00 2026\nFrom: ana@ejemplo.com\nTo: mrincon@theempire.tech\nSubject: Dos\nDate: Wed, 16 Dec 2026 09:00:00 -0500\n\nSegundo correo\n');
  { const e = fs.readFileSync(path.join(D, 'correo.eml')); W('apple.emlx', `${e.length}\n${e.toString('latin1')}<?xml version="1.0"?><plist/>`); }
  { const Ml = require(path.join(__dirname, '..', 'app', 'engine') + '/mail'); const m = await Ml.parseEml(fs.readFileSync(path.join(D, 'correo.eml'))); W('outlook.msg', Ml.toMsg(m)); }
  // calendario y contactos
  W('agenda.ics', 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//x//y//ES\r\nX-WR-CALNAME:Trabajo\r\nBEGIN:VEVENT\r\nUID:1@x\r\nDTSTART;TZID=America/Bogota:20261216T090000\r\nDTEND;TZID=America/Bogota:20261216T100000\r\nSUMMARY:Comité semanal\r\nLOCATION:Sala 2\r\nDESCRIPTION:Revisar Emil\\, Olivia y la suite\r\nRRULE:FREQ=WEEKLY;BYDAY=WE\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nACTION:DISPLAY\r\nEND:VALARM\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:2@x\r\nDTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225\r\nSUMMARY:Nochebuena\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  W('viejo.vcs', 'BEGIN:VCALENDAR\r\nVERSION:1.0\r\nBEGIN:VEVENT\r\nDTSTART:20261218T150000Z\r\nDTEND:20261218T160000Z\r\nSUMMARY;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:Reuni=C3=B3n\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  W('contactos.vcf', 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rincón;Miguel;Ángel;;\r\nFN:Miguel Ángel Rincón\r\nORG:the empire\r\nTITLE:PMO\r\nEMAIL;TYPE=INTERNET,WORK:mrincon@theempire.tech\r\nTEL;TYPE=CELL:+57 320 000 0000\r\nADR;TYPE=WORK:;;Calle 1;Bogotá;Cundinamarca;110111;Colombia\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:P=C3=A9rez;Ana;;;\r\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Ana P=C3=A9rez\r\nTEL;CELL:3001234567\r\nEMAIL;INTERNET:ana@ejemplo.com\r\nEND:VCARD\r\n');
  W('libreta.ldif', 'dn: cn=Luis Gómez,mail=luis@ejemplo.com\nobjectclass: person\ncn:: ' + Buffer.from('Luis Gómez').toString('base64') + '\ngivenName: Luis\nsn:: ' + Buffer.from('Gómez').toString('base64') + '\nmail: luis@ejemplo.com\ntelephoneNumber: 6011234567\n');
  W('contactos.csv', 'Nombre,Apellido,Correo,Teléfono móvil,Empresa\nAna,Pérez,ana@ejemplo.com,3001234567,Acme\nLuis,Gómez,luis@ejemplo.com,3109876543,\n');
  W('eventos.csv', 'Subject,Start Date,Start Time,End Date,End Time,All Day Event,Location\nLanzamiento,12/20/2026,10:00 AM,12/20/2026,11:30 AM,False,Bogotá\n');
  // datos
  W('datos.json', JSON.stringify({ equipo: 'the empire', miembros: [{ nombre: 'Ana', rol: 'Diseño' }, { nombre: 'Luis', rol: 'Desarrollo' }] }, null, 2));
  W('config.yaml', 'nombre: Emil\nversion: 1\nformatos:\n  - video\n  - audio\n');
  W('catalogo.xml', '<?xml version="1.0"?><catalogo><libro id="1"><titulo>Rayuela</titulo><autor>Cortázar</autor></libro><libro id="2"><titulo>Pedro Páramo</titulo><autor>Rulfo</autor></libro></catalogo>');
  W('ajustes.toml', 'titulo = "Emil"\n[motor]\nhilos = 2\nactivo = true\n');
  W('viejo.ini', '; comentario\n[general]\nidioma=es\ntema=oscuro\n[red]\npuerto=8080\n');
  W('apple.plist', '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Nombre</key><string>Emil</string><key>Version</key><integer>1</integer><key>Activo</key><true/><key>Lista</key><array><string>a</string><string>b</string></array></dict></plist>');
  W('local.env', 'APP_NAME=Emil\nPORT=3000\n# comentario\nDEBUG=true\n');
  W('registros.ndjson', '{"a":1,"b":"x"}\n{"a":2,"b":"y"}\n');
  // subtítulos
  W('peli.srt', '1\n00:00:01,000 --> 00:00:03,500\nHola, <i>mundo</i>\n\n2\n00:00:04,000 --> 00:00:06,000\nSegunda línea\ncon dos renglones\n');
  W('peli.vtt', 'WEBVTT\n\n00:01.000 --> 00:03.500\nHola desde VTT\n');
  W('peli.ass', '[Script Info]\nScriptType: v4.00+\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:01.00,0:00:03.50,Default,,0,0,0,,{\\b1}Hola{\\b0}, con coma\\Nsegunda\n');
  W('youtube.sbv', '0:00:01.000,0:00:03.500\nHola SBV\n');
  W('cancion.lrc', '[ti:Prueba]\n[00:01.00]Primera línea\n[00:04.50]Segunda línea\n');
  W('micro.sub', '{25}{75}Hola MicroDVD|segunda\n');
  // fuentes
  fs.copyFileSync('/usr/share/fonts/truetype/google-fonts/ofl/opensans/OpenSans[wdth,wght].ttf', path.join(D, 'fuente.ttf'));
  fs.copyFileSync('/usr/share/fonts/truetype/adf/GilliusADF-Regular.otf', path.join(D, 'fuente.otf'));
  // comprimidos
  { const z = new M(); z.file('a.txt', 'archivo a'); z.file('carpeta/b.txt', 'archivo b'); W('paquete.zip', await z.generateAsync({ type: 'nodebuffer' })); }
  execFileSync('tar', ['-czf', path.join(D, 'paquete.tar.gz'), '-C', D, 'texto.txt', 'notas.md']);
  execFileSync('tar', ['-cf', path.join(D, 'paquete.tar'), '-C', D, 'texto.txt']);
  W('texto.txt.gz', zlib.gzipSync(fs.readFileSync(path.join(D, 'texto.txt'))));
  console.log('muestras:', fs.readdirSync(D).length);
})().catch(e => { console.error(e); process.exit(1); });
