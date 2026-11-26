$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

Write-Host "1/4 Compilando web app..."
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "2/4 Sincronizando Capacitor Android..."
npx cap sync android
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "3/4 Compilando APK release firmado..."
Push-Location "$Root\android"
try {
  .\gradlew.bat assembleRelease
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
  Pop-Location
}

$apkRelease = "$Root\android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apkRelease)) {
  throw "No se encontró el APK generado en $apkRelease"
}

$outApk = "$Root\LaboratorioDeJuegos.apk"
Copy-Item -Force $apkRelease $outApk
Write-Host "4/4 APK listo en: $outApk"
Get-Item $outApk | Select-Object Name, Length
