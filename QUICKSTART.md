# 🚀 Guía Rápida - Validador ULEAM

## ⚡ Inicio Rápido (5 minutos)

### 1. Configurar PostgreSQL

Asegúrate de tener PostgreSQL instalado. Si no lo tienes, descárgalo de: https://www.postgresql.org/download/windows/

Una vez instalado, crea la base de datos:

```powershell
# Abre PowerShell como Administrador
psql -U postgres -c "CREATE DATABASE validator_docs;"
```

### 2. Configurar el Backend

```powershell
cd backend

# Crear archivo .env con la configuración
Copy-Item .env.example .env

# Instalar dependencias
pip install -r requirements.txt

# Ejecutar migraciones
python manage.py migrate

# Iniciar servidor
python manage.py runserver
```

Deberías ver: `Starting development server at http://127.0.0.1:8000/`

### 3. Configurar el Frontend

En OTRA terminal:

```powershell
cd frontend

# El archivo .env.local ya existe con la configuración correcta

# Instalar dependencias (si no lo hiciste)
npm install

# Iniciar servidor
npm run dev
```

Deberías ver: `Ready in X.XXs`

### 4. Abrir en el Navegador

Abre: http://localhost:3000

## ✅ Validar que funciona

1. En el navegador, abre DevTools (F12)
2. Ve a la pestaña Console
3. Deberías ver:
```
[API Config] API_BASE_URL: http://localhost:8000/api
[API] Fetching documents from: http://localhost:8000/api/documents/
[API] Documents fetched successfully: 0
```

Si ves errores:
- ❌ "Network error" → El backend no está corriendo
- ❌ "CORS error" → Problema de configuración CORS
- ❌ "Database error" → PostgreSQL no está configurado

## 📝 Cargar un Documento

1. Selecciona un formato del dropdown (ej: "Justificación de Falta")
2. Sube un archivo PDF o imagen
3. El sistema validará automáticamente si tiene:
   - ✅ Fecha
   - ✅ Código (PAA-01-F-002)
   - ✅ Logo ULEAM
   - ✅ Firma
   - ✅ Contenido válido
   - ✅ Sello oficial

Si falta alguno, verás "RECHAZADO" con los detalles.

## 🔥 Automatizar Setup (Opcional)

Ejecuta el script de setup:

```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
```

Este script automáticamente:
- ✅ Verifica PostgreSQL
- ✅ Crea la base de datos
- ✅ Instala dependencias Python
- ✅ Ejecuta migraciones

## 📚 Documentación Completa

- [Configuración PostgreSQL](CONFIGURACION_POSTGRESQL.md)
- [Validación de Documentos](README_VALIDACION.md)
- [Instalación de Dependencias](INSTALACION_DEPENDENCIAS.md)

## 🆘 Errores Comunes

### "Failed to fetch" en el navegador

**Solución:**
1. Verifica que Django está corriendo: `http://localhost:8000/api/documents/`
2. Si no conecta, inicia el backend:
   ```powershell
   cd backend
   python manage.py runserver
   ```

### "database does not exist"

**Solución:**
```powershell
psql -U postgres -c "CREATE DATABASE validator_docs;"
```

### "PostgreSQL not found"

**Solución:**
1. Agrega a PATH: `C:\Program Files\PostgreSQL\[VERSION]\bin`
2. Reinicia PowerShell
3. Verifica: `psql --version`

## 🎯 Próximos Pasos

- Personalizar patrones de validación en `backend/documents/validators.py`
- Configurar OCR con Tesseract para mejor reconocimiento
- Agregar más formatos según sea necesario
- Configurar producción con variables de entorno seguras

## 💡 Tips

- Los archivos se guardan en `backend/media/`
- Los logs se ven en la consola de Django
- Si cambias código del backend, Django se recarga automáticamente
- Si cambias código del frontend, Next.js se recarga automáticamente

¡Ya está! 🎉
