<p align="center">
  <img src="app/img/emil.webp" alt="Emil" width="220">
</p>

<h1 align="center">EMIL <sub><i>transmutador</i></sub></h1>

<p align="center"><b>Una cosa se vuelve otra.</b><br>
Complemento independiente de Corto Suite · un producto de the empire</p>

> **Código abierto.** El código está bajo AGPL-3.0; el personaje y las ilustraciones, bajo CC BY 4.0
> (libres, mencionando al autor). Ver [LICENCIA.md](LICENCIA.md).
>
> **Descargar para Windows:** [Instalar-Emil-Windows.exe](https://github.com/mianrile84/Emil/releases/latest/download/Instalar-Emil-Windows.exe)
> (siempre la última versión). También están el `.zip` del instalador y la versión portable en [Releases](../../releases).
> macOS y Linux: próximamente.

---

## Qué es

Emil es una aplicación de escritorio para Windows que convierte archivos de un formato a otro.
Todo pasa en el equipo: sin nube, sin cuentas y sin enviar nada a ninguna parte.

Funciona solo o como complemento de **Corto Suite**: si la suite está instalada, Emil aparece en su barra
flotante. Su personaje es Emil, un perro boticario de Edo que carga a la espalda su mueble de cajoncitos.

## Qué hace (versión 1.4)

| Área | Funciones |
|---|---|
| **Quitar el fondo** (nuevo en la 1.4.1) | Imágenes a PNG con transparencia: cuentagotas para el color del fondo, tolerancia, borde suave y pinceles «Borrar» y «Restaurar» |
| **Encuadre y tramos** (nuevo en la 1.4) | Recortar o reencuadrar imágenes a 1:1, 4:5, 9:16, 16:9…; marcar el tramo de un audio sobre su onda para convertir, recortar o transcribir solo esa parte |
| **Varios formatos a la vez** | Marca varios destinos para el mismo archivo (por ejemplo MP3, un GIF y fotogramas de un video); cada uno con sus ajustes, y todo sale junto en una carpeta «nombre - Emil» |
| **Vista previa de video** | Línea de tiempo para elegir de dónde sale el GIF, el recorte, los fotogramas o la portada, con la tira de cuadros que van a salir |
| **Transcribir** | Cualquier audio, o el sonido de un video, a Word con marcas de tiempo, texto, o subtítulos SRT y VTT. Reconoce el idioma solo (español, inglés, portugués, francés y más) |
| **Video** | Entre formatos, GIF y WebP animados, audio, portada, fotogramas, recortar con entrada y salida, quemar subtítulos, unir, peso máximo para WhatsApp o correo |
| **Audio** | Entre formatos, igualar volumen, fundidos, recortar, video con onda de sonido |
| **Imagen y vector** | Entre formatos (también HEIC, JPEG XL, PSD, RAW), PDF, ICO, SVG vectorizado, cambiar tamaño por lote, quitar datos de ubicación y cámara |
| **Documentos y PDF** | Word, ODT, RTF, Markdown, HTML, EPUB ↔ PDF; PDF a Word, texto e imágenes; unir PDF; OCR de escaneados |
| **Hojas y datos** | Excel, CSV, ODS ↔ JSON, XML, YAML, SQL, PDF; filtrar, ordenar y elegir columnas |
| **Correo, calendario y contactos** | EML ↔ MSG, MBOX; ICS ↔ CSV de Google y Outlook; vCard ↔ CSV y LDIF |
| **Comprimidos** | ZIP y 7z, también con contraseña; abrir 7z, RAR, ISO y más |
| **Flujo** | Soltar archivos o carpetas, recetas listas y propias, carpetas vigiladas, historial, varias conversiones a la vez |

## Cómo está organizado

```
app/main.js          La aplicación: ventana, menús, bandeja, «Abrir con» y una sola ventana
app/engine/          Motores de conversión, una familia por archivo (voz.js es la transcripción)
app/ui/              Interfaz: lista, destinos, opciones, recetas y ayuda
app/watch.js         Carpetas vigiladas
app/img/             Ilustraciones de Emil (CC BY 4.0)
app/vendor/          PDF.js, datos del OCR y, al compilar, el modelo de voz
pack/build.js        Arma la carpeta del programa para Windows
pack/modelo-voz.js   Trae y verifica el modelo de voz
pack/emil.nsi.tpl    Instalador de Windows (NSIS)
test/                Pruebas de cada ruta de conversión
```

## Cómo compilar

En Windows 10 u 11 de 64 bits, con Node.js 22 y NSIS 3:

1. Instalar lo necesario: `npm ci` (trae Electron, las librerías y el modelo de voz).
2. Bajar FFmpeg LGPL para Windows (`ffmpeg-n8.1-latest-win64-lgpl-8.1.zip` de BtbN), descomprimirlo e indicar la carpeta:
   `$env:EMIL_FFMPEG_DIR="C:\ruta\ffmpeg-n8.1-latest-win64-lgpl-8.1"`
3. Armar: `npm run compilar` → queda en `..\dist-emil\Emil` con el script del instalador.
4. Instalador: `makensis /INPUTCHARSET UTF8 ..\dist-emil\emil.nsi` → `Instalar Emil <versión>.exe`

Los ejecutables y el modelo de voz no se guardan en el repositorio (pesan mucho). GitHub los arma solo con
cada cambio (ver `.github/workflows/compilar.yml`) y, cuando cambia la versión de `app/package.json`,
publica una Release con el instalador listo para descargar (`Instalar-Emil-Windows.exe`, con su huella
SHA-256 en `SHA256.txt`) y dos `.zip`: el instalador y la versión portable.

## Si Windows muestra un aviso al instalar

Mientras la firma de código queda activa, Windows puede mostrar «Windows protegió su PC». Es normal en programas
nuevos: toca **Más información** y luego **Ejecutar de todas formas**. Para comprobar que el archivo es el original,
compara su huella con la de `SHA256.txt` (en PowerShell: `Get-FileHash .\Instalar-Emil-Windows.exe`).

## Integración con Corto Suite

Al instalarse, Emil se registra en
`HKLM\Software\the empire\Corto Suite\Complementos\emil` y en
`C:\ProgramData\the empire\Corto Suite\complementos\emil.json`, con el ejecutable, el proceso, las imágenes para
la barra, los tipos de archivo que abre y el orden. Al desinstalarlo, ambos se borran.

## Política de firma de código

Los programas de Windows que se publican en Releases se compilan desde este repositorio con GitHub Actions.
La firma de código es gratuita, la provee [SignPath.io](https://about.signpath.io) y el certificado lo emite
[SignPath Foundation](https://signpath.org). Los detalles están en [FIRMA-DE-CODIGO.md](FIRMA-DE-CODIGO.md).

- **Autor y aprobador de las versiones:** Miguel Ángel Rincón León ([@mianrile84](https://github.com/mianrile84)).
- **Privacidad:** Emil no envía información a ninguna parte. No se conecta a internet, no tiene cuentas
  y no recoge datos de uso. Las transcripciones también se hacen en el equipo de quien lo usa.

## Las huellas

En muchos archivos del código hay dibujos de Emil en ASCII y marcas `ᓚᘏᗢ` con la firma del autor.
Son parte de la obra: la licencia pide conservarlas (ver [LICENCIA.md](LICENCIA.md)).

## Palabras que aparecen aquí

- **Repositorio:** la carpeta del proyecto guardada en GitHub, con todo su historial de cambios.
- **Compilar:** convertir el código en el programa que se instala.
- **Transcripción:** pasar a texto lo que se dice en una grabación.
- **Marca de tiempo:** el minuto y segundo en que empieza cada parte de lo dicho, por ejemplo `[00:04:12]`.
- **Modelo de voz:** el archivo que sabe reconocer palabras habladas; aquí es Whisper, y corre en el equipo.
- **OCR:** reconocer el texto de una imagen para poder buscarlo y copiarlo.
- **Firma de código:** un sello sobre el programa: Windows muestra quién lo publicó y que nadie lo alteró.
- **AGPL / CC BY:** licencias abiertas. La primera es para el código; la segunda, para el arte y exige mencionar al autor.
- **Release:** una versión publicada en GitHub, con sus archivos para descargar.

---

<p align="center">ᓚᘏᗢ<br>
Emil · hecho a mano por <b>MIGUEL CODE</b> · Miguel Ángel Rincón León · @mianrile<br>
© 2026 · código AGPL-3.0 · arte CC BY 4.0 · un producto de the empire</p>
