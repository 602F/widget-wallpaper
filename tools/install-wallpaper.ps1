# 壁紙本体を Wallpaper Engine の myprojects へコピーする。変更したら、もう一度実行して更新する。
# 書き込み先は myprojects\widget-wallpaper だけで、他のプロジェクトには触れない。
#
# ワークショップに公開すると、エディターがコピー先の project.json に作品の番号などを書き込む。
# 番号が消えると、次の公開が別の新しい作品になるため、公開済みならその情報を残す。
# 番号が消えてしまったときは、-WorkshopId で作品の番号を指定すると書き戻す。
#
# iCal URL を入れ直さずに済むよう、Wallpaper Engine に保存されている URL を、コピーの後に壁紙へ送り直す。
# URL は秘密情報のため、画面にもファイルにも書き出さない。
param([string]$WallpaperEnginePath, [string]$WorkshopId)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'find-wallpaper-engine.ps1')

function Read-Project([string]$Path) {
    if (Test-Path -LiteralPath $Path) { Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json }
}

# この壁紙を表示しているモニターと、そこに保存されている iCal URL を返す
function Get-SavedIcalUrl([string]$EnginePath, [string]$IndexPath) {
    $config = Read-Project (Join-Path $EnginePath 'config.json')
    if (-not $config) { return }
    $key = [IO.Path]::GetFullPath($IndexPath) -replace '\\', '/'
    $user = $config.($env:USERNAME)
    foreach ($monitor in $user.wproperties.$key.PSObject.Properties) {
        # ほかの壁紙に URL を渡さないよう、表示中の壁紙を確かめる
        if ($user.general.wallpaperconfig.selectedwallpapers.($monitor.Name).file -ne $key) { continue }
        $url = "$($monitor.Value.icalUrl)".Trim()
        if (-not $url) { continue }
        if ($url -notmatch '^https://[^\s"\\()]+$') {
            Write-Warning "$($monitor.Name) の iCal URL の欄に、URLではない文字が入っています。壁紙の設定を確認してください。"
            continue
        }
        [pscustomobject]@{ Monitor = $monitor.Name; Url = $url }
    }
}

# 起動中の Wallpaper Engine に設定を送る。起動していないときは、次の起動時に保存済みの設定が使われる
function Send-IcalUrl($Saved) {
    $engine = Get-Process -Name 'wallpaper32', 'wallpaper64' -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $engine -or -not $engine.Path) { return }
    foreach ($item in $Saved) {
        $json = @{ icalUrl = $item.Url } | ConvertTo-Json -Compress
        $sender = Start-Process -FilePath $engine.Path -PassThru -ArgumentList "-control applyProperties -properties RAW~($json)~END -location `"$($item.Monitor)`""
        if ($sender.WaitForExit(5000)) { Write-Host "iCal URL を送り直しました: $($item.Monitor)" }
        else { Write-Warning "iCal URL を送り直せませんでした: $($item.Monitor)" }
    }
}

if ($WorkshopId -and $WorkshopId -notmatch '^\d+$') { throw '-WorkshopId には、作品のURLの id= の後ろにある数字を指定してください。' }

$enginePath = Find-WallpaperEngine $WallpaperEnginePath
$target = Join-Path $enginePath 'projects\myprojects\widget-wallpaper'
$targetProject = Join-Path $target 'project.json'

# コピーで設定が変わる前に読み取る。読み取れなくても、コピーは続ける
$savedUrls = @()
try { $savedUrls = @(Get-SavedIcalUrl $enginePath (Join-Path $target 'index.html')) }
catch { Write-Warning 'Wallpaper Engine の設定を読み取れないため、iCal URL は送り直しません。' }

# 公開済みの情報（番号、タイトル、説明文、タグなど）の読み取り元
$published = Read-Project $targetProject
if (-not $WorkshopId -and $published) { $WorkshopId = $published.workshopid }
if ($WorkshopId -and -not ($published -and $published.workshopid -eq $WorkshopId)) {
    # コピー先に番号がないときは、サブスクライブした作品から読み取る
    $subscribed = Join-Path $enginePath "..\..\workshop\content\431960\$WorkshopId"
    $published = Read-Project (Join-Path $subscribed 'project.json')
    if (-not $published) { Write-Warning 'サブスクライブした作品が見つからないため、番号だけを書き戻します。タイトルなどはエディターで入力してください。' }
}

New-Item -ItemType Directory -Force -Path $target | Out-Null
$items = @('index.html', 'preview.jpg', 'src')
if (-not $WorkshopId) { $items += 'project.json' }
foreach ($item in $items) {
    Copy-Item -LiteralPath (Join-Path $root $item) -Destination $target -Recurse -Force
}

if ($WorkshopId) {
    $project = Read-Project (Join-Path $root 'project.json')
    if ($published) {
        # 壁紙の動作に関わる項目は、常にこのリポジトリの内容を使う
        $published.PSObject.Properties | Where-Object { $_.Name -notin 'general', 'type', 'file', 'preview' } | ForEach-Object {
            $project | Add-Member -NotePropertyName $_.Name -NotePropertyValue $_.Value -Force
        }
    }
    $project | Add-Member -NotePropertyName 'workshopid' -NotePropertyValue $WorkshopId -Force
    $project | Add-Member -NotePropertyName 'workshopurl' -NotePropertyValue "steam://url/CommunityFilePage/$WorkshopId" -Force
    [IO.File]::WriteAllText($targetProject, ($project | ConvertTo-Json -Depth 20))
    Write-Host "ワークショップの作品番号を残しました: $WorkshopId"
}
Write-Host "コピーしました: $target"

if ($savedUrls.Count) {
    Start-Sleep -Seconds 2 # Wallpaper Engine がファイルの変更を処理するのを待つ
    Send-IcalUrl $savedUrls
}
