param([ValidateSet("OpenAI","Claude","Gemini")][string]$Provider="OpenAI")
$ErrorActionPreference = 'Stop'
$names = @{OpenAI='AKASIA_OPENAI_KEY'; Claude='AKASIA_ANTHROPIC_KEY'; Gemini='AKASIA_GEMINI_KEY'}
$exe = Join-Path $PSScriptRoot 'Portable\akasia-desktop.exe'
if (!(Test-Path -LiteralPath $exe)) { throw "Extraire le ZIP complet avant le lancement." }
$secret = Read-Host "Cle API $Provider" -AsSecureString
if (!$secret.Length) { throw "Cle manquante" }
$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $exe
$start.UseShellExecute = $false
$start.WorkingDirectory = Split-Path -Parent $exe
try {
    $start.EnvironmentVariables[$names[$Provider]] = [System.Net.NetworkCredential]::new('', $secret).Password
    [void][System.Diagnostics.Process]::Start($start)
} finally {
    $start.EnvironmentVariables.Remove($names[$Provider])
    $secret.Dispose()
}
