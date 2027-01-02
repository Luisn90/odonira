Unicode True
!include "MUI2.nsh"
Name "Odonira"
OutFile "Odonira-Setup-0.2-x64.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Odonira"
SetCompressor zlib
!define MUI_FINISHPAGE_RUN "$INSTDIR\Odonira.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
Section
 SetOutPath "$INSTDIR"
 File /r "package\*"
 WriteUninstaller "$INSTDIR\Desinstalar.exe"
 CreateShortcut "$DESKTOP\Odonira.lnk" "$INSTDIR\Odonira.exe"
 CreateShortcut "$SMPROGRAMS\Odonira.lnk" "$INSTDIR\Odonira.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OdoniraLocal" "DisplayName" "Odonira Windows 0.2"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OdoniraLocal" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd
Section "Uninstall"
 Delete "$DESKTOP\Odonira.lnk"
 Delete "$SMPROGRAMS\Odonira.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OdoniraLocal"
 !include "remove.nsh"
 Delete "$INSTDIR\Desinstalar.exe"
 RMDir "$INSTDIR"
SectionEnd
