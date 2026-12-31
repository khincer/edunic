$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
if ((git -C $root branch --show-current) -ne 'docs/cloudflare-supabase-feasibility') {
  throw 'Run only in the isolated feasibility branch.'
}
$config = Join-Path $root 'apps/edunic-fe/next.config.js'
$tsconfig = Join-Path $root 'apps/edunic-fe/tsconfig.json'
$nextEnv = Join-Path $root 'apps/edunic-fe/next-env.d.ts'
$original = @{}
foreach ($file in @($config, $tsconfig, $nextEnv)) {
  $original[$file] = [IO.File]::ReadAllBytes($file)
}
Push-Location $root
try {
  $env:NEXT_TELEMETRY_DISABLED = '1'
  $env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:18781'
  $source = [IO.File]::ReadAllText($config)
  if (!$source.Contains("output: 'standalone'")) { throw 'Unexpected starting config.' }
  [IO.File]::WriteAllText($config, $source.Replace("output: 'standalone'", "output: 'export'"))
  # Same Next.js build used by the Nx target. Direct invocation avoids the
  # nested graph failure in withNx on this Windows setup.
  node node_modules/next/dist/bin/next build apps/edunic-fe
  if ($LASTEXITCODE -ne 0) { throw "Next export exited with $LASTEXITCODE." }
} finally {
  foreach ($file in $original.Keys) {
    [IO.File]::WriteAllBytes($file, $original[$file])
  }
  Pop-Location
}
