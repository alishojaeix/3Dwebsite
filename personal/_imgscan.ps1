Add-Type -AssemblyName System.Drawing
$out = 'C:\Users\lenovo\Desktop\personal\_imgscan.txt'
$rows = New-Object System.Collections.Generic.List[string]
$dirs = @("$env:USERPROFILE\Downloads", "$env:USERPROFILE\Desktop")
foreach ($d in $dirs) {
    $rows.Add("=== $d ===")
    if (Test-Path $d) {
        Get-ChildItem -Path $d -Recurse -File -ErrorAction SilentlyContinue |
            Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp)$' } |
            Where-Object { $_.FullName -notmatch 'node_modules|\\\.git\\|\\\.audit\\|\\\.playwright-mcp\\|\\shots\\|\\dist\\|\\build\\' } |
            ForEach-Object {
                $w = 0; $h = 0
                try {
                    $img = [System.Drawing.Image]::FromFile($_.FullName)
                    $w = $img.Width; $h = $img.Height
                    $img.Dispose()
                } catch { }
                $dim = if ($w) { "$w x $h" } else { '?' }
                $ratio = if ($w) { [math]::Round($w / $h, 3) } else { 0 }
                $portrait = if ($w -and $h -and $h -gt $w) { 'PORTRAIT' } else { '' }
                [pscustomobject]@{ Dim = $dim; Ratio = $ratio; Dir = $portrait; KB = [math]::Round($_.Length / 1kb, 1); Date = $_.LastWriteTime.ToString('yyyy-MM-dd'); Path = $_.FullName }
            } | Sort-Object Date -Descending | ForEach-Object {
                $rows.Add(('{0,-12} {1,-7} {2,-9} {3,8}KB {4}  {5}' -f $_.Dim, $_.Ratio, $_.Dir, $_.KB, $_.Date, $_.Path))
            }
    } else {
        $rows.Add('MISSING')
    }
}
$rows | Set-Content -Path $out -Encoding UTF8
Write-Output "written $out lines=$($rows.Count)"

