Unicode True
!include "MUI2.nsh"
Name "Actualizar Odonira"
OutFile "Odonira-Actualizacion-0.2-x64.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Odonira"
SetCompressor zlib
!define MUI_FINISHPAGE_RUN "$INSTDIR\Odonira.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "Spanish"
Section
 IfFileExists "$INSTDIR\Odonira.exe" 0 missing
 IfFileExists "$INSTDIR\voz.bin" 0 missing
 IfFileExists "$INSTDIR\nira.gguf" 0 missing
 IfFileExists "$INSTDIR\es042\am\final.mdl" 0 missing
 SetOutPath "$INSTDIR"
 File "/oname=Odonira-next.exe" "package\Odonira.exe"
 retry:
 ClearErrors
 Rename "$INSTDIR\Odonira.exe" "$INSTDIR\Odonira-prev.exe"
 IfErrors 0 replace
 MessageBox MB_RETRYCANCEL "Cierra Odonira y pulsa Reintentar." IDRETRY retry
 Delete "$INSTDIR\Odonira-next.exe"
 Abort
 replace:
 ClearErrors
 Rename "$INSTDIR\Odonira-next.exe" "$INSTDIR\Odonira.exe"
 IfErrors 0 success
 Rename "$INSTDIR\Odonira-prev.exe" "$INSTDIR\Odonira.exe"
 Abort
 missing:
 MessageBox MB_OK "Esta actualización necesita Odonira Windows 0.1 instalada. Usa el instalador completo."
 Abort
 success:
 Delete "$INSTDIR\Odonira-prev.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OdoniraLocal" "DisplayName" "Odonira Windows 0.2"
SectionEnd
