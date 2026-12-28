# Política de firma de código de Emil

ᓚᘏᗢ huella de MIGUEL CODE · Emil

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

La firma de código gratuita la provee SignPath.io y el certificado lo emite SignPath Foundation.

## Qué se firma

Solo los programas de Windows que se publican en [Releases](../../releases) de este repositorio:

- `Instalar-Emil-Windows.exe` (instalador)
- `Instalar Emil <versión>.exe`, dentro de `Emil <versión> - instalador.zip`

Los componentes de terceros que vienen dentro (FFmpeg, 7-Zip, Electron y los demás de [TERCEROS.md](TERCEROS.md))
conservan la firma o la ausencia de firma de sus autores. No se presentan como código de Emil.

## Cómo se arman

Todo lo firmado se compila con GitHub Actions desde el código público de este repositorio
(`.github/workflows/compilar.yml`). Nada se compila ni se firma a mano en un equipo personal.

## Personas y funciones

| Función | Quién |
|---|---|
| Autor y responsable del proyecto | Miguel Ángel Rincón León ([@mianrile84](https://github.com/mianrile84)) |
| Revisa los cambios | Miguel Ángel Rincón León ([@mianrile84](https://github.com/mianrile84)) |
| Aprueba cada firma | Miguel Ángel Rincón León ([@mianrile84](https://github.com/mianrile84)) |

Todas las cuentas usan verificación en dos pasos en GitHub y en SignPath.

## Privacidad

Emil no envía información a ninguna parte. No se conecta a internet para convertir ni para transcribir,
no tiene cuentas y no recoge datos de uso. Todo pasa en el equipo de quien lo usa.

## Mientras la firma queda activa

Hasta que SignPath Foundation apruebe el proyecto, el instalador se publica sin firmar y con su huella SHA-256
en `SHA256.txt`, para que cualquiera pueda comprobar que es el original.
