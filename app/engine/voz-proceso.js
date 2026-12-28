'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Proceso aparte para reconocer la voz. Lo abre voz.js; recibe un trabajo a la vez y devuelve el avance y el resultado.
process.env.EMIL_VOZ_INPROC = '1';
const path = require('path');
require('./ffmpeg').locate(path.join(__dirname, '..'));
const { transcribe0 } = require('./voz');
let cola = Promise.resolve();
process.on('message', m => {
  cola = cola.then(async () => {
    const ctx = { src: m.src, opts: m.opts || {}, signal: new AbortController().signal, progress: p => process.send({ id: m.id, p }) };
    try { process.send({ id: m.id, ok: true, r: await transcribe0(ctx) }); }
    catch (e) { process.send({ id: m.id, ok: false, error: String(e && e.message || e), code: e && e.code, cancelled: !!(e && e.cancelled) }); }
  });
});
process.on('disconnect', () => process.exit(0));
