# コピー用スクリプトの共通処理。Wallpaper Engine のフォルダを返す。
function Find-WallpaperEngine([string]$WallpaperEnginePath) {
    if (-not $WallpaperEnginePath) {
        $steam = (Get-ItemProperty 'HKCU:\Software\Valve\Steam').SteamPath
        $vdf = Get-Content (Join-Path $steam 'steamapps\libraryfolders.vdf') -Raw -Encoding UTF8
        $WallpaperEnginePath = [regex]::Matches($vdf, '"path"\s+"([^"]+)"') |
            ForEach-Object { Join-Path ($_.Groups[1].Value -replace '\\\\', '\') 'steamapps\common\wallpaper_engine' } |
            Where-Object { Test-Path -LiteralPath $_ } |
            Select-Object -First 1
    }
    if (-not $WallpaperEnginePath -or -not (Test-Path -LiteralPath (Join-Path $WallpaperEnginePath 'projects'))) {
        throw 'Wallpaper Engine が見つかりません。-WallpaperEnginePath でフォルダを指定してください。'
    }
    return $WallpaperEnginePath
}
