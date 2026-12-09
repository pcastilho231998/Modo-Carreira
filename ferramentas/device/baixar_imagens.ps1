# Baixa fotos dos jogadores e escudos do Patch FC Mania (app Carreira FC 27). Salva em <pasta deste script>\fc27_imagens
$ErrorActionPreference = 'Continue'
$base = Join-Path $PSScriptRoot 'fc27_imagens'
$src = $PSScriptRoot; if (-not (Test-Path (Join-Path $src 'players.json'))) { $src = 'D:\' }
$root = 'https://patchfcm.fcmania.com.br/imagens/fcm27'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http
Add-Type -AssemblyName System.IO.Compression.FileSystem
Write-Host 'Lendo core.json e players.json...'
$core = Get-Content (Join-Path $src 'core.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$pl = Get-Content (Join-Path $src 'players.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$fi = [array]::IndexOf($pl.cols, 'foto')
New-Item -ItemType Directory -Force "$base\escudos", "$base\jogadores" | Out-Null
$list = New-Object System.Collections.Generic.List[object]
foreach ($t in $core.teams) { if ($t.logo) { $list.Add(@("$root/escudos/$($t.logo)", "$base\escudos\$($t.logo)")) } }
foreach ($r in $pl.rows) { $f = $r[$fi]; if ($f) { $list.Add(@("$root/jogadores/$f", "$base\jogadores\$f")) } }
$todo = @($list | Where-Object { -not (Test-Path $_[1]) })
Write-Host ("{0} arquivos para baixar (de {1})" -f $todo.Count, $list.Count)
$client = New-Object System.Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromSeconds(30)
$ok = 0; $fail = 0
for ($i = 0; $i -lt $todo.Count; $i += 8) {
  $end = [Math]::Min($i + 7, $todo.Count - 1)
  $batch = @($todo[$i..$end])
  $tasks = @()
  foreach ($j in $batch) { $tasks += $client.GetAsync($j[0]) }
  for ($k = 0; $k -lt $tasks.Count; $k++) {
    try {
      $resp = $tasks[$k].GetAwaiter().GetResult()
      if ($resp.IsSuccessStatusCode) {
        $bytes = $resp.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
        [IO.File]::WriteAllBytes($batch[$k][1], $bytes); $ok++
      } else { $fail++ }
    } catch { $fail++ }
  }
  if ((($i / 8) % 50) -eq 0) { Write-Host ("{0}/{1} ..." -f ($end + 1), $todo.Count) }
}
Write-Host ("Baixados: {0}  Falhas: {1}" -f $ok, $fail)
Write-Host 'Compactando...'
foreach ($n in 'escudos', 'jogadores') {
  $z = "$base\$n.zip"; if (Test-Path $z) { Remove-Item $z }
  [IO.Compression.ZipFile]::CreateFromDirectory("$base\$n", $z)
  Write-Host ("{0}: {1:N1} MB" -f $z, ((Get-Item $z).Length / 1MB))
}
Write-Host 'PRONTO! Pode avisar o Claude.'
Read-Host 'Pressione Enter para fechar'
