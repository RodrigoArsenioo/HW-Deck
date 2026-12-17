# CI (release.yml, 12-20): 3.0.0 started HW Deck's history again, so the installer must replace a 2.x install (2.0.0
# to 2.6.7) as a normal update, with that install's choices kept, and a newer version still refuses an older one. On a
# clean Windows, after the install test: a 2.x install (this release's installer built as 2.6.7: the version and the
# upgrade code are what an upgrade reads), with a desktop shortcut and no Start with Windows; the release over it; the
# next patch over the release and the release refused over that; a quiet uninstall and nothing left. Any failure ends the job.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'CI only: it installs and UNINSTALLS HW Deck, never run it on a PC that uses HW Deck' }
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$msi = Get-ChildItem "$root\dist\HWDeck-*.msi" | Select-Object -First 1
if (-not $msi) { throw 'no MSI in dist' }
$ver = $msi.BaseName -replace '^HWDeck-', ''
$v = $ver.Split('.'); $next = "$($v[0]).$($v[1]).$([int]$v[2] + 1)"
$pf = "$env:ProgramFiles\HW Deck"; $fails = 0
$desk = Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'HW Deck.lnk'
function Check($name, $ok) { if ($ok) { "PASS $name" } else { "FAIL $name"; $script:fails++ } }
$t = Join-Path $env:RUNNER_TEMP 'hwdeck-upgrade'; New-Item -ItemType Directory -Force $t | Out-Null
function Build($ver) {
  $o = "$t\HWDeck-$ver.msi"
  Push-Location $root
  try { dotnet wix build installer\HWDeck.wxs -arch x64 -d "Version=$ver" -d "Stage=$root\dist\stage" -ext WixToolset.UI.wixext -ext WixToolset.Util.wixext -o $o | Out-Null; if ($LASTEXITCODE) { throw "the $ver installer didn't build" } }
  finally { Pop-Location }
  $o
}
function Msi($what, $file, [string[]]$props) {
  $n = [IO.Path]::GetFileNameWithoutExtension($file)
  (Start-Process msiexec.exe -ArgumentList (@($what, "`"$file`"", '/qn', '/norestart', '/l*v', "`"$t\$n-$($what.TrimStart('/')).log`"") + $props) -Wait -PassThru).ExitCode
}
# the HW Deck products Windows Installer knows (its upgrade code), as their versions
function Installed { $i = New-Object -ComObject WindowsInstaller.Installer; $l = $i.RelatedProducts('{95A708FA-F654-440F-ABB7-4D6BDE2E37C0}'); @(for ($k = 0; $k -lt $l.Count; $k++) { $i.ProductInfo($l.Item($k), 'VersionString') }) }
function NoApp { Get-Process HWDeck -ErrorAction SilentlyContinue | Stop-Process -Force }

$old = Build '2.6.7'; $newer = Build $next
$c = Msi '/i' $old @('DESKTOPSHORTCUT=1', 'AUTOSTART=0'); NoApp
Check "a 2.x install goes in (2.6.7, exit $c)" ($c -eq 0 -and ((Installed) -join ',') -eq '2.6.7')
$cfg = "$env:APPDATA\HW Deck"; New-Item -ItemType Directory -Force $cfg | Out-Null
[IO.File]::WriteAllText("$cfg\settings.json", '{"ciUpgrade":true}')
$c = Msi '/i' $msi.FullName @(); NoApp
Check "the release replaces it as an update (exit $c, installed: $((Installed) -join ','))" ($c -eq 0 -and ((Installed) -join ',') -eq $ver)
Check "HWDeck.exe is the release's ($ver)" ((Get-Item "$pf\HWDeck.exe").VersionInfo.ProductVersion -eq $ver)
Check 'the 2.x install''s choices are kept: its desktop shortcut' (Test-Path $desk)
Check 'the 2.x install''s choices are kept: no Start with Windows' (-not (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'HW Deck' -ErrorAction SilentlyContinue))
Check 'the settings in %APPDATA% are left alone' ((Get-Content "$cfg\settings.json" -Raw) -eq '{"ciUpgrade":true}')
$c = Msi '/i' $newer @(); NoApp
Check "the next patch replaces the release ($next, exit $c)" ($c -eq 0 -and ((Installed) -join ',') -eq $next)
$c = Msi '/i' $msi.FullName @(); NoApp
Check "the release is refused over the later one (exit $c, installed: $((Installed) -join ','))" ($c -eq 1603 -and ((Installed) -join ',') -eq $next)
$c = Msi '/x' $newer @()
Check "the MSI uninstalls quietly (exit $c)" ($c -eq 0 -and -not (Installed))
Check 'nothing left in Program Files' (-not (Test-Path "$pf\HWDeck.exe"))
Check 'no desktop shortcut left' (-not (Test-Path $desk))
Remove-Item $cfg -Recurse -Force -ErrorAction SilentlyContinue
if ($fails) { throw "$fails upgrade check(s) failed: the release is not published" } else { 'ALL PASS (upgrade test)' }
