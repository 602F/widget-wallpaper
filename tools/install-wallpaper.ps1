# 壁紙本体を Wallpaper Engine の myprojects へコピーする。変更したら、もう一度実行して更新する。
# 書き込み先は myprojects\widget-wallpaper だけで、他のプロジェクトには触れない。
#
# ワークショップに公開すると、エディターがコピー先の project.json に作品の番号などを書き込む。
# 番号が消えると、次の公開が別の新しい作品になるため、公開済みならその情報とプレビュー画像を残す。
# 番号が消えてしまったときは、-WorkshopId で作品の番号を指定すると書き戻す。
param([string]$WallpaperEnginePath, [string]$WorkshopId)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'find-wallpaper-engine.ps1')

function Read-Project([string]$Path) {
    if (Test-Path -LiteralPath $Path) { Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json }
}

if ($WorkshopId -and $WorkshopId -notmatch '^\d+$') { throw '-WorkshopId には、作品のURLの id= の後ろにある数字を指定してください。' }

$enginePath = Find-WallpaperEngine $WallpaperEnginePath
$target = Join-Path $enginePath 'projects\myprojects\widget-wallpaper'
$targetProject = Join-Path $target 'project.json'

# 公開済みの情報（番号、タイトル、説明文、タグなど）の読み取り元
$published = Read-Project $targetProject
$restoredPreview = $null
if (-not $WorkshopId -and $published) { $WorkshopId = $published.workshopid }
if ($WorkshopId -and -not ($published -and $published.workshopid -eq $WorkshopId)) {
    # コピー先に番号がないときは、サブスクライブした作品から読み取る
    $subscribed = Join-Path $enginePath "..\..\workshop\content\431960\$WorkshopId"
    $published = Read-Project (Join-Path $subscribed 'project.json')
    $restoredPreview = Join-Path $subscribed 'preview.jpg'
    if (-not $published) { Write-Warning 'サブスクライブした作品が見つからないため、番号だけを書き戻します。タイトルなどはエディターで入力してください。' }
}

New-Item -ItemType Directory -Force -Path $target | Out-Null
$items = @('index.html', 'src')
if (-not $WorkshopId) { $items += 'project.json', 'preview.jpg' }
elseif (-not (Test-Path -LiteralPath (Join-Path $target 'preview.jpg'))) { $items += 'preview.jpg' }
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
    if ($restoredPreview -and (Test-Path -LiteralPath $restoredPreview)) {
        Copy-Item -LiteralPath $restoredPreview -Destination (Join-Path $target 'preview.jpg') -Force
    }
    Write-Host "ワークショップの作品番号を残しました: $WorkshopId"
}
Write-Host "コピーしました: $target"
