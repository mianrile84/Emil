// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//  ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// Prepara el modelo de voz (Whisper «small», MIT) en app/vendor/voz/whisper-small.
// El modelo no va en el repositorio (pesa 242 MB): llega con el paquete de npm
// «sts-whisper-small» y aquí se comprueba, archivo por archivo, que es idéntico al
// publicado por Xenova en Hugging Face (huellas SHA-256 de modelo-voz.sha256).
// Si un archivo no coincide, la compilación se detiene.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const DEST = path.join(ROOT, 'app', 'vendor', 'voz', 'whisper-small');
const SRC = process.env.EMIL_MODELO || path.join(ROOT, 'node_modules', 'sts-whisper-small', 'models', 'Xenova', 'whisper-small');
const lista = fs.readFileSync(path.join(__dirname, 'modelo-voz.sha256'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => { const [h, f] = l.trim().split(/\s+/); return { h, f: f.replace(/^\.\//, '') }; });
const sha = f => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('error', no).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))); });
(async () => {
  let listo = true;
  for (const { h, f } of lista) { const p = path.join(DEST, f); if (!fs.existsSync(p) || await sha(p) !== h) { listo = false; break; } }
  if (listo) return console.log('Modelo de voz: ya está y coincide con las huellas.');
  if (!fs.existsSync(SRC)) throw new Error('No encuentro el modelo en ' + SRC + '. Corre «npm ci» o indica la carpeta en EMIL_MODELO.');
  for (const { h, f } of lista) {
    const de = path.join(SRC, f), a = path.join(DEST, f);
    const real = await sha(de); if (real !== h) throw new Error('El archivo ' + f + ' del modelo no coincide con el publicado (' + real + ').');
    fs.mkdirSync(path.dirname(a), { recursive: true }); fs.copyFileSync(de, a);
  }
  console.log('Modelo de voz listo y verificado:', lista.length, 'archivos.');
})().catch(e => { console.error(e.message || e); process.exit(1); });
