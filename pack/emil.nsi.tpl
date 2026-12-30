; ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "WordFunc.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"

!define PRODUCT "Emil"
!define VERSION "@VERSION@"
!define PUBLISHER "the empire"
!define EXE "Emil Transmutador.exe"
; nombre del ejecutable hasta la 1.4.1
!define EXE_OLD "Emil Convertidor.exe"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Emil"
!define CK "Software\the empire\Corto Suite\Complementos\emil"

Name "Emil — transmutador"
OutFile "@DIST@/Instalar Emil @VERSION@.exe"
InstallDir "$PROGRAMFILES64\the empire\Emil"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "Emil · un complemento de Corto Suite · the empire"
VIProductVersion "@VERSION@.0"
VIAddVersionKey /LANG=1034 "ProductName" "Emil"
VIAddVersionKey /LANG=1034 "CompanyName" "${PUBLISHER}"
VIAddVersionKey /LANG=1034 "FileDescription" "Instalador de Emil — transmutador"
VIAddVersionKey /LANG=1034 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1034 "LegalCopyright" "© 2026 Miguel Ángel Rincón León (MIGUEL CODE) y the empire · AGPL-3.0"

Var OliviaExe
Var OliviaIco

!define MUI_ICON "@ROOT@/app/img/emil.ico"
!define MUI_UNICON "@ROOT@/app/img/emil.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Emil, el boticario"
!define MUI_WELCOMEPAGE_TEXT "Este asistente instalará Emil ${VERSION}, el transmutador de the empire.$\r$\n$\r$\nLo que traigas, Emil lo transforma: video, audio, imagen, documentos, PDF, hojas de cálculo, presentaciones, correos (EML, MSG, MBOX), calendarios, contactos, datos, subtítulos, fuentes, comprimidos y libros electrónicos.$\r$\n$\r$\nEs un complemento de Corto Suite: funciona solo y, si tienes la suite, aparece en su barra flotante.$\r$\n$\r$\nQueda en el clic derecho de cualquier archivo: «Convertir con Emil».$\r$\n$\r$\nTodo pasa en tu equipo. Gratis."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Emil"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Elegir a Olivia para abrir los PDF"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION PdfConOlivia
!define MUI_COMPONENTSPAGE_SMALLDESC

!insertmacro MUI_PAGE_WELCOME
!define MUI_LICENSEPAGE_TEXT_TOP "Términos de uso y privacidad de Emil (gratis)."
!define MUI_LICENSEPAGE_BUTTON "Acepto"
!insertmacro MUI_PAGE_LICENSE "@DIST@/terminos-utf16.txt"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinShow
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  nsExec::Exec 'taskkill /F /IM "${EXE_OLD}"'
FunctionEnd

Section "Emil (obligatorio)" SecCore
  SectionIn RO
  SetShellVarContext all
  SetOutPath "$INSTDIR"
  ; 1.4.2 · Emil es el transmutador: se quita el ejecutable con el nombre viejo y su registro de «Abrir con»
  Delete "$INSTDIR\${EXE_OLD}"
  DeleteRegKey HKLM "Software\Classes\Applications\${EXE_OLD}"
  RMDir /r "$INSTDIR\resources\app"
  File /r "@DIST@/Emil/*.*"
  WriteUninstaller "$INSTDIR\Desinstalar Emil.exe"

  ; ---------- Agregar o quitar programas ----------
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayName" "Emil — transmutador"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINST_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Desinstalar Emil.exe"'
  WriteRegStr HKLM "${UNINST_KEY}" "URLInfoAbout" "https://theempire.tech"
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINST_KEY}" "EstimatedSize" "$0"

  ; ---------- Menú Inicio: carpeta «the empire», igual que Olivia ----------
  CreateDirectory "$SMPROGRAMS\the empire"
  CreateShortCut "$SMPROGRAMS\the empire\Emil.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\emil.ico" 0 SW_SHOWNORMAL "" "Emil — transmutador"
  CreateShortCut "$SMPROGRAMS\the empire\Desinstalar Emil.lnk" "$INSTDIR\Desinstalar Emil.exe" "" "$INSTDIR\emil.ico" 0

  ; ---------- Clic derecho: «Convertir con Emil» en cualquier archivo y en carpetas ----------
  WriteRegStr HKLM "Software\Classes\*\shell\EmilConvertir" "" "Transmutar con Emil"
  WriteRegStr HKLM "Software\Classes\*\shell\EmilConvertir" "Icon" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "Software\Classes\*\shell\EmilConvertir" "MultiSelectModel" "Player"
  WriteRegStr HKLM "Software\Classes\*\shell\EmilConvertir\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKLM "Software\Classes\Directory\shell\EmilConvertir" "" "Transmutar con Emil"
  WriteRegStr HKLM "Software\Classes\Directory\shell\EmilConvertir" "Icon" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "Software\Classes\Directory\shell\EmilConvertir\command" "" '"$INSTDIR\${EXE}" "%1"'

  ; ---------- «Abrir con» para cada formato que Emil convierte (no cambia el programa predeterminado) ----------
  WriteRegStr HKLM "Software\Classes\theempire.Emil.Archivo" "" "Archivo para transmutar con Emil"
  WriteRegStr HKLM "Software\Classes\theempire.Emil.Archivo" "FriendlyTypeName" "Archivo para transmutar con Emil"
  WriteRegStr HKLM "Software\Classes\theempire.Emil.Archivo\DefaultIcon" "" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "Software\Classes\theempire.Emil.Archivo\shell\open" "FriendlyAppName" "Emil — transmutador"
  WriteRegStr HKLM "Software\Classes\theempire.Emil.Archivo\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}" "FriendlyAppName" "Emil — transmutador"
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\DefaultIcon" "" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "Software\Classes\Applications\${EXE}\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
@OPENWITH@

  ; ---------- Barra flotante de Corto Suite (mismo contrato que Olivia) ----------
  WriteRegStr HKLM "${CK}" "Id" "emil"
  WriteRegStr HKLM "${CK}" "Nombre" "Emil"
  WriteRegStr HKLM "${CK}" "Tipo" "complemento"
  WriteRegStr HKLM "${CK}" "Descripcion" "Transmutador: video, audio, imagen, documentos, correo, calendario, contactos y más"
  WriteRegStr HKLM "${CK}" "Version" "${VERSION}"
  WriteRegStr HKLM "${CK}" "Ejecutable" "$INSTDIR\${EXE}"
  WriteRegStr HKLM "${CK}" "Proceso" "${EXE}"
  WriteRegStr HKLM "${CK}" "IconoBarra" "$INSTDIR\barra\emil_cabeza.png"
  WriteRegStr HKLM "${CK}" "ImagenPersonaje" "$INSTDIR\barra\emil_cuerpo.png"
  WriteRegStr HKLM "${CK}" "Ico" "$INSTDIR\emil.ico"
  WriteRegStr HKLM "${CK}" "Abre" "*"
  WriteRegStr HKLM "${CK}" "Argumentos" '"%1"'
  WriteRegDWORD HKLM "${CK}" "AceptaSoltar" 1
  WriteRegDWORD HKLM "${CK}" "UnaVentana" 1
  WriteRegDWORD HKLM "${CK}" "Orden" 9
  WriteRegStr HKLM "${CK}" "Manifiesto" "$APPDATA\the empire\Corto Suite\complementos\emil.json"
  CreateDirectory "$APPDATA\the empire\Corto Suite\complementos"
  ${WordReplace} "$INSTDIR" "\" "\\" "+" $R0
  ${WordReplace} "$APPDATA" "\" "\\" "+" $R1
  FileOpen $9 "$APPDATA\the empire\Corto Suite\complementos\emil.json" w
  FileWrite $9 '{$\r$\n  "id": "emil",$\r$\n  "nombre": "Emil",$\r$\n  "tipo": "complemento",$\r$\n  "descripcion": "Transmutador: video, audio, imagen, documentos, correo, calendario, contactos y más",$\r$\n  "version": "${VERSION}",$\r$\n'
  FileWrite $9 '  "ejecutable": "$R0\\${EXE}",$\r$\n  "proceso": "${EXE}",$\r$\n  "icono_barra": "$R0\\barra\\emil_cabeza.png",$\r$\n  "imagen_personaje": "$R0\\barra\\emil_cuerpo.png",$\r$\n  "ico": "$R0\\emil.ico",$\r$\n'
  FileWrite $9 '  "abre": "*",$\r$\n  "argumentos": "\"%1\"",$\r$\n  "acepta_soltar": true,$\r$\n  "una_ventana": true,$\r$\n  "orden": 9$\r$\n}$\r$\n'
  FileClose $9

  ; ---------- PDF con Olivia, si Olivia está instalada ----------
  Call RegistrarPdfOlivia
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

Section /o "Acceso directo en el escritorio" SecDesk
  SetShellVarContext all
  CreateShortCut "$DESKTOP\Emil.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\emil.ico" 0
SectionEnd

Section "En «Enviar a» del clic derecho" SecSend
  SetShellVarContext current
  Delete "$SENDTO\Emil (convertir).lnk"
  Delete "$SENDTO\Emil (transmutar).lnk"
  CreateShortCut "$SENDTO\Emil (transmutar).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\emil.ico" 0
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SecCore} "Emil, su motor de video y audio, y «Transmutar con Emil» en el clic derecho."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecDesk} "Un ícono de Emil en el escritorio."
  !insertmacro MUI_DESCRIPTION_TEXT ${SecSend} "Emil también aparece en Enviar a, en el clic derecho de los archivos."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

; Olivia se registra en la barra de Corto: de ahí sale dónde está y su ícono
Function RegistrarPdfOlivia
  ReadRegStr $OliviaExe HKLM "Software\the empire\Corto Suite\Complementos\olivia" "Ejecutable"
  ${If} $OliviaExe == ""
    ReadRegStr $OliviaExe HKCU "Software\the empire\Corto Suite\Complementos\olivia" "Ejecutable"
  ${EndIf}
  ${If} $OliviaExe == ""
  ${OrIfNot} ${FileExists} "$OliviaExe"
    StrCpy $OliviaExe ""
    Return
  ${EndIf}
  ReadRegStr $OliviaIco HKLM "Software\the empire\Corto Suite\Complementos\olivia" "Ico"
  ${If} $OliviaIco == ""
  ${OrIfNot} ${FileExists} "$OliviaIco"
    StrCpy $OliviaIco "$OliviaExe,0"
  ${EndIf}
  WriteRegStr HKLM "Software\Classes\theempire.Olivia.pdf" "" "Documento PDF"
  WriteRegStr HKLM "Software\Classes\theempire.Olivia.pdf" "FriendlyTypeName" "Documento PDF"
  WriteRegStr HKLM "Software\Classes\theempire.Olivia.pdf\DefaultIcon" "" "$OliviaIco"
  WriteRegStr HKLM "Software\Classes\theempire.Olivia.pdf\shell\open" "FriendlyAppName" "Olivia"
  WriteRegStr HKLM "Software\Classes\theempire.Olivia.pdf\shell\open\command" "" '"$OliviaExe" "%1"'
  WriteRegStr HKLM "Software\Classes\.pdf\OpenWithProgids" "theempire.Olivia.pdf" ""
  WriteRegStr HKLM "Software\the empire\Olivia\Capabilities" "ApplicationName" "Olivia"
  WriteRegStr HKLM "Software\the empire\Olivia\Capabilities" "ApplicationDescription" "Organizador de PDF de the empire"
  WriteRegStr HKLM "Software\the empire\Olivia\Capabilities" "ApplicationIcon" "$OliviaIco"
  WriteRegStr HKLM "Software\the empire\Olivia\Capabilities\FileAssociations" ".pdf" "theempire.Olivia.pdf"
  WriteRegStr HKLM "Software\RegisteredApplications" "Olivia" "Software\the empire\Olivia\Capabilities"
  ; si la persona nunca eligió programa para los PDF, Olivia queda como predeterminada de una vez
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice" "ProgId"
  ${If} $0 == ""
    WriteRegStr HKLM "Software\Classes\.pdf" "" "theempire.Olivia.pdf"
  ${EndIf}
FunctionEnd

Function FinShow
  ${If} $OliviaExe == ""
    ShowWindow $mui.FinishPage.ShowReadme ${SW_HIDE}
  ${Else}
    ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice" "ProgId"
    ${If} $0 == "theempire.Olivia.pdf"
      ShowWindow $mui.FinishPage.ShowReadme ${SW_HIDE}
    ${EndIf}
  ${EndIf}
FunctionEnd

; Windows no deja imponer el predeterminado: abre la pantalla donde se confirma con un clic
Function PdfConOlivia
  ExecShell "open" "ms-settings:defaultapps?registeredAppMachine=Olivia"
FunctionEnd

Function un.onInit
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  nsExec::Exec 'taskkill /F /IM "${EXE_OLD}"'
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\engines"
  RMDir /r "$INSTDIR\locales"
  RMDir /r "$INSTDIR\barra"
  RMDir /r "$INSTDIR\licencias"
  RMDir /r "$INSTDIR"
  RMDir "$PROGRAMFILES64\the empire"
  Delete "$SMPROGRAMS\the empire\Emil.lnk"
  Delete "$SMPROGRAMS\the empire\Desinstalar Emil.lnk"
  RMDir "$SMPROGRAMS\the empire"
  Delete "$DESKTOP\Emil.lnk"
  SetShellVarContext current
  Delete "$SENDTO\Emil (convertir).lnk"
  Delete "$SENDTO\Emil (transmutar).lnk"
  SetShellVarContext all
  DeleteRegKey HKLM "Software\Classes\*\shell\EmilConvertir"
  DeleteRegKey HKLM "Software\Classes\Directory\shell\EmilConvertir"
  DeleteRegKey HKLM "Software\Classes\theempire.Emil.Archivo"
  DeleteRegKey HKLM "Software\Classes\Applications\${EXE}"
  DeleteRegKey HKLM "Software\Classes\Applications\${EXE_OLD}"
@UNOPENWITH@
  DeleteRegKey HKLM "${CK}"
  Delete "$APPDATA\the empire\Corto Suite\complementos\emil.json"
  DeleteRegKey HKLM "${UNINST_KEY}"
  ; la asociación de los PDF con Olivia se deja: es de Olivia y la persona la eligió
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
