param(
  [int]$Sols = 60,
  [string]$Seed = 'BALANCE-01',
  [double]$RepeatPercent = 15,
  [double]$DistancePercent = 8,
  [string]$Save
)
$arguments = @((Join-Path $PSScriptRoot 'balance.mjs'), $Sols, $Seed, $RepeatPercent, $DistancePercent)
if ($Save) { $arguments += (Resolve-Path -LiteralPath $Save).Path }
& node @arguments
exit $LASTEXITCODE
