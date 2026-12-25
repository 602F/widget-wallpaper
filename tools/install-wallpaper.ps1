# 壁紙本体を Wallpaper Engine の myprojects へコピーする。変更したら、もう一度実行して更新する。
# 書き込み先は myprojects\widget-wallpaper だけで、他のプロジェクトには触れない。
param([string]$WallpaperEnginePath)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'find-wallpaper-engine.ps1')

$target = Join-Path (Find-WallpaperEngine $WallpaperEnginePath) 'projects\myprojects\widget-wallpaper'
New-Item -ItemType Directory -Force -Path $target | Out-Null
foreach ($item in 'index.html', 'project.json', 'preview.jpg', 'src') {
    Copy-Item -LiteralPath (Join-Path $root $item) -Destination $target -Recurse -Force
}
Write-Host "コピーしました: $target"
