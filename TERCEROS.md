# Componentes de terceros

Emil usa estos componentes. Cada uno conserva su licencia, y todas son compatibles con publicar Emil bajo AGPL-3.0.
El instalador copia los textos completos en la carpeta `licencias` y el resumen en `AVISOS-LICENCIAS.txt`.

## Motores (programas aparte, en `engines\`)

| Componente | Para qué | Licencia | De dónde sale |
|---|---|---|---|
| FFmpeg 8.1, compilación LGPL de BtbN (sin x264 ni x265) | Video, audio e imagen; leer el audio para transcribir | GNU LGPL 3.0 | github.com/BtbN/FFmpeg-Builds |
| 7-Zip, versión independiente 7za (sin el código de RAR) | Crear y abrir ZIP y 7z, también con contraseña | GNU LGPL 2.1 o posterior | 7-zip.org, empaquetado por 7zip-bin (MIT) |

Los dos corren como programas separados: se pueden reemplazar por otra compilación sin tocar Emil.
Los RAR se abren con el `tar` que trae Windows (no se incluye código de unRAR).

## Transcripción de voz (desde la 1.2)

| Componente | Para qué | Licencia |
|---|---|---|
| Whisper «small» de OpenAI, versión ONNX cuantizada (q8) de Xenova | Reconocer la voz y sus tiempos | MIT |
| Transformers.js (`@huggingface/transformers` 3.8) | Correr el modelo en el equipo | Apache 2.0 |
| ONNX Runtime (`onnxruntime-node` 1.21) | Motor de cálculo del modelo | MIT |

El modelo no se guarda en el repositorio (242 MB). Llega con el paquete de npm `sts-whisper-small` y
`pack/modelo-voz.js` comprueba, archivo por archivo, que es idéntico al publicado por Xenova
(huellas SHA-256 en `pack/modelo-voz.sha256`). Si algo no coincide, la compilación se detiene.

## Aplicación

| Componente | Para qué | Licencia |
|---|---|---|
| Electron y Chromium | Ventana y motor de la aplicación | MIT y licencias de Chromium |
| PDF.js (Mozilla) | Leer y dibujar PDF | Apache 2.0 |
| pdf-lib | Crear y unir PDF | MIT |
| Mammoth | Leer Word | BSD 2 |
| html-to-docx, docx | Escribir Word | MIT |
| marked / Turndown / domino | Markdown y HTML | MIT / MIT / BSD 2 y MIT |
| SheetJS Community Edition (xlsx), cfb | Hojas de cálculo y archivos de Office | Apache 2.0 |
| JSZip | ZIP sin contraseña | MIT (licencia doble MIT o GPLv3; se elige MIT) |
| postal-mime, @kenjiuno/msgreader | Correos EML y MSG | MIT-0 / Apache 2.0 |
| js-yaml, fast-xml-parser, smol-toml | Datos | MIT / MIT / BSD 3 |
| iconv-lite | Codificaciones de texto antiguas | MIT |
| ag-psd | Archivos de Photoshop | MIT |
| ImageTracer.js | Vectorizar imágenes | Unlicense (dominio público) |
| wawoff2 | Fuentes WOFF2 | MIT |
| tesseract.js y tesseract.js-core | Reconocer texto (OCR) | Apache 2.0 |
| Datos de Tesseract (tessdata_best 4.0.0: spa, eng) | OCR en español e inglés | Apache 2.0 |

## Para compilar (no van dentro del programa)

| Componente | Para qué | Licencia |
|---|---|---|
| resedit, pe-library | Poner el ícono y los datos al .exe | MIT |
| NSIS | Instalador de Windows | zlib/libpng |

## Tipografías (SIL Open Font License 1.1)

Zen Kaku Gothic New (Yoshimichi Ohira), Shippori Mincho B1 (FONTDASU) e Inter (Rasmus Andersson).
