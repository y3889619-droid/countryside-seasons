param(
    [string]$OutputDir = (Join-Path $PSScriptRoot '..\..\work\v21new\windows'),
    [switch]$RebuildPage
)
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
$tools = Join-Path $env:WINDIR 'System32'
$src = $PSScriptRoot
$repo = Split-Path $src -Parent
$page = Join-Path $repo 'Seasons-in-the-Countryside.html'
$icon = Join-Path $repo 'docs\icon.png'
$name = 'Seasons-Setup-0.21.2.exe'
function Assert-Exit([string]$stage) {
    if ($LASTEXITCODE -ne 0) { throw "$stage failed with code $LASTEXITCODE" }
}
function Assert-Identical([string]$one, [string]$two) {
    if ((Get-FileHash -LiteralPath $one).Hash -ne (Get-FileHash -LiteralPath $two).Hash) {
        throw "Files differ: $one $two"
    }
}
if ($RebuildPage -or !(Test-Path -LiteralPath $page -PathType Leaf)) {
    & node (Join-Path $repo 'src\build.cjs')
    Assert-Exit 'Build game page'
}
$dest = (New-Item -ItemType Directory -Force -Path $OutputDir).FullName
$build = (New-Item -ItemType Directory -Force -Path (Join-Path $dest 'build')).FullName
$verify = (New-Item -ItemType Directory -Force -Path (Join-Path $build 'verify')).FullName
$exe = Join-Path $dest $name
Push-Location -LiteralPath $build
try {
    Copy-Item -LiteralPath $page -Destination '.\Seasons-in-the-Countryside.html' -Force
    & $compiler /nologo /target:exe /codepage:65001 /r:System.Drawing.dll /out:GamePackage.exe "$src\GamePackage.cs" "$src\Product.cs"
    Assert-Exit 'Compile package builder'
    & .\GamePackage.exe icon $icon
    Assert-Exit 'Generate icon'
    $options = @('/nologo', '/platform:anycpu', '/codepage:65001', '/optimize+', '/win32icon:Seasons.ico',
                 "/win32manifest:$src\Setup.manifest", '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll')
    & $compiler @options /target:winexe /resource:Header.png,Header.png /out:Seasons.exe "$src\Product.cs" "$src\Window.cs" "$src\Launcher.cs"
    Assert-Exit 'Compile launcher'
    & "$tools\makecab.exe" /F "$src\payload.ddf" | Out-Null
    Assert-Exit 'Create cabinet'
    & .\GamePackage.exe pack $page
    Assert-Exit 'Build and verify MSI'
    Assert-Identical 'payload.cab' 'verify.cab'
    & "$tools\expand.exe" verify.cab '-F:*' $verify | Out-Null
    Assert-Exit 'Extract MSI cabinet'
    Assert-Identical $page (Join-Path $verify 'GamePage')
    Assert-Identical 'Seasons.exe' (Join-Path $verify 'GameLauncher')
    & $compiler @options /target:winexe /resource:Header.png,Header.png /resource:Seasons.msi,Seasons.msi "/out:$name" "$src\Product.cs" "$src\Window.cs" "$src\InstallPlan.cs" "$src\Setup.cs"
    Assert-Exit 'Compile setup wizard'
    & $compiler @options /target:exe /out:Verify.exe "$src\Product.cs" "$src\InstallPlan.cs" "$src\Verify.cs"
    Assert-Exit 'Compile isolated checks'
    & .\Verify.exe $name
    Assert-Exit 'Check embedded resources, paths, shortcuts and windows'
    Copy-Item -LiteralPath $name -Destination $exe -Force
    Assert-Identical $name $exe
    Write-Host "Verified $exe"
    Write-Host "Page SHA256 $((Get-FileHash -LiteralPath $page).Hash)"
    Write-Host "Icon SHA256 $((Get-FileHash -LiteralPath $icon).Hash)"
    Write-Host "Setup SHA256 $((Get-FileHash -LiteralPath $exe).Hash)"
} finally {
    Pop-Location
}
