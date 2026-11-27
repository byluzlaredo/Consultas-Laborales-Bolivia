$ErrorActionPreference = "Stop"

Set-Location $PSScriptRoot

Write-Host "Preparando Consulta Laboral Bolivia..." -ForegroundColor Cyan

function Test-TcpPort {
    param(
        [string]$HostName,
        [int]$Port
    )

    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $task = $client.ConnectAsync($HostName, $Port)
        if (-not $task.Wait(1500)) {
            return $false
        }
        return $client.Connected
    }
    catch {
        return $false
    }
    finally {
        $client.Dispose()
    }
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker no esta instalado o no esta disponible en PATH."
}

docker compose up -d --wait
if ($LASTEXITCODE -ne 0) {
    throw "No se pudieron iniciar las bases de datos con Docker Compose."
}

if (-not (Test-Path ".\node_modules")) {
    Write-Host "Instalando dependencias..." -ForegroundColor Yellow
    npm ci
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudieron instalar las dependencias."
    }
}

$backendReady = Test-TcpPort "127.0.0.1" 3001
$frontendReady = Test-TcpPort "127.0.0.1" 5173

if (-not $backendReady -or -not $frontendReady) {
    $escapedPath = $PSScriptRoot.Replace("'", "''")
    $devCommand = "Set-Location -LiteralPath '$escapedPath'; npm run dev"

    Start-Process -FilePath "powershell.exe" `
        -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $devCommand
}

$deadline = (Get-Date).AddSeconds(60)
do {
    Start-Sleep -Seconds 2
    $frontendReady = Test-TcpPort "127.0.0.1" 5173
}
until ($frontendReady -or (Get-Date) -ge $deadline)

if (-not $frontendReady) {
    throw "El proyecto no respondio en http://localhost:5173 dentro de 60 segundos."
}

Write-Host "Proyecto listo: http://localhost:5173" -ForegroundColor Green
Start-Process "http://localhost:5173/"
