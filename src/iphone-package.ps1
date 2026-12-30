param([Parameter(Mandatory=$true)][string]$OutputFile)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$docs = Join-Path $PSScriptRoot '..\docs'
$parts = @(Get-ChildItem -LiteralPath $docs -File -Filter 'game-*.bin' |
    Where-Object { $_.Name -match '^game-\d+\.bin$' } |
    Sort-Object { [int]($_.BaseName.Substring(5)) })
if (!$parts.Count) { throw 'No protected resources. Build the web release before exporting.' }
$file = [IO.File]::Open([IO.Path]::GetFullPath($OutputFile),[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite)
try {
    $zip = [IO.Compression.ZipArchive]::new($file,[IO.Compression.ZipArchiveMode]::Create,$true)
    try {
        # The encrypted bytes are already compressed. Keep them seekable for
        # the browser importer so no unpacker or extra memory copy is needed.
        $entry = $zip.CreateEntry('Seasons.bin',[IO.Compression.CompressionLevel]::NoCompression)
        $stream = $entry.Open()
        try {
            for ($i=0;$i -lt $parts.Count;$i++) {
                if ($parts[$i].Name -ne "game-$i.bin") { throw 'Missing game chunk.' }
                $chunk = [IO.File]::OpenRead($parts[$i].FullName)
                try { $chunk.CopyTo($stream) } finally { $chunk.Dispose() }
            }
        } finally { $stream.Dispose() }
    } finally { $zip.Dispose() }
    $file.Position=8
    if ($file.ReadByte() -ne 0 -or $file.ReadByte() -ne 0) { throw 'ZIP store mode required. Run with PowerShell 7.' }
    Write-Output "Created $OutputFile ($($file.Length) bytes)"
} finally { $file.Dispose() }
