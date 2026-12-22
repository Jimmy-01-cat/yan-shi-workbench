# 将 video-pack 中的视频上传到 GitHub Release（video-pack-v1）
# 缺失或大小不一致的资产会被上传；多轮重试直到全部一致。
# 用法: powershell -File scripts/upload_videos.ps1 [-Concurrency 3] [-Rounds 6]
param([int]$Concurrency = 3, [int]$Rounds = 6)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$log = Join-Path $root 'upload_videos.log'
function Log($m){ Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) -Encoding UTF8; Write-Output $m }

function Get-Token {
  $inp = "protocol=https`nhost=github.com`n`n"
  $cred = $inp | & git credential fill 2>$null
  ($cred | Where-Object { $_ -like 'password=*' } | Select-Object -First 1).Substring(9)
}
function Get-Release($tok) {
  $h = @{ Authorization = "Bearer $tok"; 'User-Agent' = 'dsh'; Accept = 'application/vnd.github+json' }
  Invoke-RestMethod -Uri 'https://api.github.com/repos/Jimmy-01-cat/yan-shi-workbench/releases/tags/video-pack-v1' -Headers $h
}

$videoDir = Join-Path $root 'video-pack'
$files = Get-ChildItem $videoDir -Filter *.mp4 | Sort-Object Name
$outdir = Join-Path $root 'upload_tmp'

for ($round = 1; $round -le $Rounds; $round++) {
  $tok = Get-Token
  $rel = Get-Release $tok
  $up = $rel.upload_url.Substring(0, $rel.upload_url.IndexOf('{'))
  $existing = @{}
  $rel.assets | ForEach-Object { $existing[$_.name] = [int64]$_.size }
  $todo = @($files | Where-Object { -not $existing.ContainsKey($_.Name) -or $existing[$_.Name] -ne $_.Length })
  Log "round=$round existing=$($existing.Count) todo=$($todo.Count)"
  if ($todo.Count -eq 0) { Log 'ALL SYNCED'; break }

  if (Test-Path $outdir) { Remove-Item $outdir -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $outdir | Out-Null

  $queue = [System.Collections.Queue]::new()
  foreach ($f in $todo) { $queue.Enqueue($f) }
  $running = @()

  while ($queue.Count -gt 0 -or $running.Count -gt 0) {
    while ($running.Count -lt $Concurrency -and $queue.Count -gt 0) {
      $f = $queue.Dequeue()
      $url = $up + '?name=' + $f.Name
      $outFile = Join-Path $outdir ($f.Name + '.out')
      $errFile = Join-Path $outdir ($f.Name + '.err')
      $argList = @(
        '-sS', '--ssl-no-revoke', '--retry', '3', '--retry-delay', '5', '--max-time', '3600',
        '-X', 'POST',
        '-H', ('"Authorization: Bearer ' + $tok + '"'),
        '-H', '"User-Agent: dsh"',
        '-H', '"Content-Type: application/octet-stream"',
        '--data-binary', ('"@' + $f.FullName + '"'),
        ('"' + $url + '"')
      )
      $p = Start-Process -FilePath 'curl.exe' -ArgumentList $argList -PassThru -WindowStyle Hidden -RedirectStandardOutput $outFile -RedirectStandardError $errFile
      $running += [pscustomobject]@{ P = $p; Name = $f.Name; Start = Get-Date }
      Log "START $($f.Name) size=$([math]::Round($f.Length/1MB,1))MB"
      Start-Sleep -Milliseconds 300
    }
    Start-Sleep -Seconds 5
    foreach ($r in @($running)) {
      if ($r.P.HasExited) {
        $body = Get-Content (Join-Path $outdir ($r.Name + '.out')) -Raw -ErrorAction SilentlyContinue
        if ($body -and ($body -match '"name"')) {
          Log ("UPLOADED {0} in {1}s" -f $r.Name, [math]::Round(((Get-Date) - $r.Start).TotalSeconds))
        } else {
          $e = Get-Content (Join-Path $outdir ($r.Name + '.err')) -Raw -ErrorAction SilentlyContinue
          Log ("FAILED {0}: {1}" -f $r.Name, (($e -replace '\s+', ' ').Trim()))
        }
        $running = @($running | Where-Object { $_.Name -ne $r.Name })
      }
    }
  }
}
Log 'ALL DONE'
