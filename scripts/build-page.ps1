# builds the page WebView2 loads: joins the scripts in page\js into web\deck.js and the styles in page\css into
# web\deck.css, in the order below (one script and one stylesheet, as the page has always loaded them). scripts\build.ps1
# and scripts\build-demo.ps1 run it; run it alone after a change to the page, then reload.
#   scripts\build-page.ps1 [web folder]
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$web = if ($args.Count -gt 0) { $args[0] } else { "$dir\web" }

# the order matters: each part runs after the ones above it
$js = @(
  'base', 'connector', 'internet', 'dom', 'catalog', 'history', 'format', 'state', 'arrangements', 'speed',
  'colours', 'themes', 'tints', 'undo', 'stream', 'cell-state', 'odometer', 'number-switch', 'popup-grow', 'sheet-pull', 'fan-icons',
  'graphs', 'render', 'setup', 'fit', 'title-bar', 'layout-pass', 'view-switch', 'storage', 'add-remove', 'drag', 'arrange',
  'tile-sizes', 'move-category', 'view-events', 'edit-mode', 'panel', 'reading-picker', 'panel-category', 'drawer-sections', 'select',
  'chart-window', 'popup', 'hover', 'saves', 'starter', 'update-notes', 'warnings', 'bins', 'sessions', 'session-details',
  'sessions-list', 'compare', 'settings', 'customize-motion', 'look', 'own-looks', 'toast-tooltips', 'guide', 'guide-parts', 'qr', 'phone',
  'tasks', 'tasks-pages', 'keys',
  'window-chrome', 'host'
)
$css = @(
  'base', 'title-bar', 'panes', 'views', 'tiles', 'overview', 'grid', 'bottleneck', 'arrangement', 'arranging',
  'cell-settings', 'popups', 'sessions', 'saves', 'settings', 'connector', 'look', 'warnings', 'look-page', 'popup-looks',
  'customize', 'reading-picker', 'guide', 'tasks', 'phone'
)

# a build's own parts (HW Deck has none): page-own\js and page-own\css, each placed by a line of page-own\order.txt,
# "js <name> after <part>" (a part of the list above or an own part placed before it); # starts a note
$own = @()
if (Test-Path "$dir\page-own\order.txt") {
  foreach ($l in Get-Content "$dir\page-own\order.txt") {
    if ($l -match '^\s*(#|$)') { continue }
    if ($l -notmatch '^\s*(js|css)\s+(\S+)\s+after\s+(\S+)\s*$') { throw "page-own\order.txt: can't read '$l'" }
    $own += [pscustomobject]@{ Sub = $Matches[1]; Name = $Matches[2]; After = $Matches[3] }
  }
}
function Join-Parts([string]$sub, [string]$ext, [string[]]$names, [string]$to) {
  $have = @(Get-ChildItem "$dir\page\$sub" -Filter "*.$ext" | ForEach-Object { $_.BaseName })
  $left = @($have | Where-Object { $names -notcontains $_ })
  if ($left) { throw "page\$sub has parts that aren't in scripts\build-page.ps1's list: $($left -join ', ')" }
  $parts = New-Object Collections.Generic.List[string]; foreach ($n in $names) { $parts.Add("$dir\page\$sub\$n.$ext") }
  $mine = @($own | Where-Object { $_.Sub -eq $sub })
  $ownHave = @(if (Test-Path "$dir\page-own\$sub") { Get-ChildItem "$dir\page-own\$sub" -Filter "*.$ext" | ForEach-Object { $_.BaseName } })
  $stray = @($ownHave | Where-Object { ($mine | ForEach-Object { $_.Name }) -notcontains $_ })
  if ($stray) { throw "page-own\$sub has parts that aren't in page-own\order.txt: $($stray -join ', ')" }
  foreach ($o in $mine) {
    $at = -1; for ($i = 0; $i -lt $parts.Count; $i++) { if ([IO.Path]::GetFileNameWithoutExtension($parts[$i]) -eq $o.After) { $at = $i } }
    if ($at -lt 0) { throw "page-own\order.txt: no part '$($o.After)' to put $($o.Name) after" }
    $parts.Insert($at + 1, "$dir\page-own\$sub\$($o.Name).$ext")
  }
  $sb = New-Object Text.StringBuilder
  foreach ($f in $parts) { [void]$sb.Append([IO.File]::ReadAllText($f)) }
  [IO.File]::WriteAllText($to, $sb.ToString(), (New-Object Text.UTF8Encoding $false))
}
New-Item -ItemType Directory -Force $web | Out-Null
Join-Parts 'js' 'js' $js "$web\deck.js"
Join-Parts 'css' 'css' $css "$web\deck.css"
"page built: $web\deck.js, $web\deck.css"
