param(
    [Parameter()]
    [ValidatePattern('^\d+$')]
    [string]$Numero = "5516"
)

$ErrorActionPreference = "Stop"

Set-Location -LiteralPath $PSScriptRoot

if (-not (Test-Path -LiteralPath ".\node_modules")) {
    throw "No se encontraron las dependencias del proyecto. Ejecuta npm ci antes de continuar."
}

Write-Host ""
Write-Host "Se buscaran todos los registros de la norma $Numero y se mostraran sus versiones." -ForegroundColor Cyan
Write-Host "Despues de revisar la lista, escribe exactamente: ELIMINAR $Numero" -ForegroundColor Yellow
Write-Host "Si solo quieres revisar lo encontrado, no escribas esa frase." -ForegroundColor Gray
Write-Host ""

npm run normativa:delete -- $Numero
if ($LASTEXITCODE -ne 0) {
    throw "No se pudo completar la eliminación de la normativa $Numero."
}
