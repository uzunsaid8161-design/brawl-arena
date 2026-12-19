# ZIP fuer Netlify Drop erstellen - WICHTIG: Eintraege mit Forward-Slashes (css/style.css),
# sonst lehnt Netlify die ZIP ab ("separates folders with backslashes").
# PowerShells Compress-Archive erzeugt Backslashes -> deshalb .NET ZipArchive mit /-Namen.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$src = Join-Path $root 'dist\netlify'
$out = Join-Path $root 'dist\BRAWL-ARENA-netlify.zip'
if (-not (Test-Path $src)) { throw "dist\netlify fehlt - erst 'node build.js --server-url=...' ausfuehren" }
if (Test-Path $out) { Remove-Item $out }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open($out, [IO.Compression.ZipArchiveMode]::Create)
try {
  Get-ChildItem $src -Recurse -File | Sort-Object FullName | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length + 1).Replace('\', '/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null
  }
} finally { $zip.Dispose() }
Copy-Item $out "$env:USERPROFILE\Desktop\BRAWL-ARENA-Netlify-Drop.zip" -Force
Copy-Item $out "$env:USERPROFILE\Downloads\BRAWL-ARENA-Netlify-Drop.zip" -Force
Write-Host "OK: $out (+ Desktop + Downloads)"