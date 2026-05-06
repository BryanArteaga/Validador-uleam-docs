# Script para configurar PostgreSQL y ejecutar migraciones
# Ejecutar como: powershell -ExecutionPolicy Bypass -File setup.ps1

Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Validador ULEAM - Script de Configuración                 ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Verificar si PostgreSQL está instalado
Write-Host "🔍 Verificando PostgreSQL..." -ForegroundColor Yellow
$psqlPath = try { (Get-Command psql -ErrorAction Stop).Source } catch { $null }

if (-not $psqlPath) {
    Write-Host "❌ PostgreSQL no encontrado en el PATH" -ForegroundColor Red
    Write-Host "Pasos para instalar:" -ForegroundColor Yellow
    Write-Host "1. Descargar desde: https://www.postgresql.org/download/windows/" -ForegroundColor Gray
    Write-Host "2. Ejecutar el instalador y seguir los pasos" -ForegroundColor Gray
    Write-Host "3. Agregar a PATH: C:\Program Files\PostgreSQL\[VERSION]\bin" -ForegroundColor Gray
    exit 1
}

Write-Host "✅ PostgreSQL encontrado: $psqlPath" -ForegroundColor Green
Write-Host ""

# Crear la base de datos
Write-Host "📦 Creando base de datos 'validator_docs'..." -ForegroundColor Yellow
try {
    # Crear la base de datos si no existe
    $createDbScript = @"
CREATE DATABASE IF NOT EXISTS validator_docs;
"@
    
    # Nota: Esto asume que postgres es accesible sin contraseña o con contraseña 'postgres'
    # Si PostgreSQL está configurado con contraseña diferente, modificar según sea necesario
    
    Write-Host "Por favor, ingresa la contraseña de PostgreSQL cuando se solicite:" -ForegroundColor Cyan
    $createDbScript | psql -U postgres -h localhost 2>&1 | Out-Null
    
    Write-Host "✅ Base de datos creada/verificada" -ForegroundColor Green
} catch {
    Write-Host "❌ Error al crear base de datos: $_" -ForegroundColor Red
}

Write-Host ""

# Navegar al directorio backend
Write-Host "📁 Navegando a directorio backend..." -ForegroundColor Yellow
$backendPath = Join-Path $PSScriptRoot "backend"
if (-not (Test-Path $backendPath)) {
    Write-Host "❌ Directorio backend no encontrado en: $backendPath" -ForegroundColor Red
    exit 1
}
Set-Location $backendPath
Write-Host "✅ En directorio: $(Get-Location)" -ForegroundColor Green
Write-Host ""

# Instalar dependencias Python
Write-Host "📚 Instalando dependencias Python..." -ForegroundColor Yellow
try {
    python -m pip install -r requirements.txt --quiet
    Write-Host "✅ Dependencias instaladas" -ForegroundColor Green
} catch {
    Write-Host "❌ Error al instalar dependencias: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Ejecutar migraciones
Write-Host "🔄 Ejecutando migraciones Django..." -ForegroundColor Yellow
try {
    python manage.py migrate
    Write-Host "✅ Migraciones completadas" -ForegroundColor Green
} catch {
    Write-Host "❌ Error al ejecutar migraciones: $_" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "╔════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  ✅ Configuración Completada                             ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""

Write-Host "📋 Próximos pasos:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1️⃣  Iniciar el servidor backend:" -ForegroundColor White
Write-Host "   cd backend" -ForegroundColor Gray
Write-Host "   python manage.py runserver" -ForegroundColor Gray
Write-Host ""

Write-Host "2️⃣  En otra terminal, iniciar el frontend:" -ForegroundColor White
Write-Host "   cd frontend" -ForegroundColor Gray
Write-Host "   npm run dev" -ForegroundColor Gray
Write-Host ""

Write-Host "3️⃣  Abrir en el navegador:" -ForegroundColor White
Write-Host "   http://localhost:3000" -ForegroundColor Gray
Write-Host ""

Write-Host "📚 Documentación:" -ForegroundColor Cyan
Write-Host "   - Configuración detallada: CONFIGURACION_POSTGRESQL.md" -ForegroundColor Gray
Write-Host "   - Validación de documentos: README_VALIDACION.md" -ForegroundColor Gray
Write-Host ""

Pause
