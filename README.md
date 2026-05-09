# 📄 Validador de Documentos ULEAM

Sistema de validación automática de documentos PDF para la Universidad Laica Eloy Alfaro de Manabí (ULEAM).

**Detecta automáticamente si los documentos son digitales o escaneados, valida elementos requeridos y proporciona retroalimentación clara.**

---

## 🏗️ Arquitectura del Proyecto

### Frontend
- **Next.js 16** (App Router) + TypeScript
- **Tailwind CSS** + Shadcn/ui
- **Validación de uploads** en cliente
- **Iconos Lucide React**

### Backend
- **Django 4.2** + Django REST Framework
- **SQLite/PostgreSQL** para base de datos
- **Tesseract OCR 5.5.2** + pdf2image para procesamiento
- **Python 3.9+**

---

## ⚙️ Prerequisitos del Sistema

### Windows

#### 1. Instalar Tesseract (OCR para escaneos)
```powershell
# Opción A: Con Chocolatey
choco install tesseract

# Opción B: Manual
# 1. Descargar: https://github.com/UB-Mannheim/tesseract/wiki
# 2. Instalar en: C:\Program Files\Tesseract-OCR
# 3. Abrir PowerShell como admin y verificar:
tesseract --version
```

#### 3. Instalar Poppler (para procesar PDFs)
```powershell
# Opción A: Con Chocolatey
choco install poppler

# Opción B: Manual
# 1. Descargar: https://github.com/oschwartz10612/poppler-windows/releases
# 2. Extraer en: C:\Program Files\poppler
# 3. Verificar:
pdftoppm --version
```

#### 4. Verificar instalación
```powershell
# Ejecutar en PowerShell:
tesseract --version
pdftoppm --version
```

---

### Linux (Ubuntu/Debian)

#### 1. Actualizar sistema
```bash
sudo apt update && sudo apt upgrade -y
```

#### 2. Instalar Tesseract (OCR)
```bash
# Instalar Tesseract + idioma español
sudo apt install -y tesseract-ocr tesseract-ocr-spa

# Verificar:
tesseract --version
```

#### 3. Instalar Poppler (PDFs)
```bash
# Instalar Poppler
sudo apt install -y poppler-utils

# Verificar:
pdftoppm --version
```

---

## 📦 Instalación del Proyecto

### 1 Configurar Backend (Django)

#### Windows (PowerShell)

```powershell
# 1. Navegar a backend
cd backend

# 2. Crear entorno virtual
python -m venv venv
.\venv\Scripts\Activate

# 3. Instalar dependencias
pip install -r requirements.txt

# instalar poppler
https://github.com/oschwartz10612/poppler-windows/releases/

# descomprimir en carpeta raiz
C:\poppler

# añadir path a la ubicacion de poppler
C:\poppler\Library\bin

# instalar tessearct orc
https://github.com/UB-Mannheim/tesseract/wiki

# descargar e instalar en ruta por defecto C:\Program Files\Tesseract-OCR
tesseract-ocr-w64-setup-5.5.0.20241111.exe (64 bit)

# añadir al path
C:\Program Files\Tesseract-OCR

# 4. Crear archivo .env (IMPORTANTE)
# Crear archivo: backend\.env
```

**Contenido de `backend\.env`:**
```env
# para PostgreSQL Neon:
# DATABASE_URL='postgresql://neondb_owner:npg_g3Ky9SkxvUam@ep-lively-cloud-anm601ij-pooler.c-6.us-east-1.aws.neon.tech/validator_docs?sslmode=require&channel_binding=require'

# Seguridad
DEBUG=True
DJANGO_SECRET_KEY='sk_9f3a7c1e-4b8d2a6f-91c5e0b3-7d4a2f9c-8e1b6d3a5c0f2e7a'
```

```powershell
# 5. Aplicar migraciones
python manage.py migrate

# 6. Cargar plantillas (IMPORTANTE)
python manage.py shell -c "from documents.fixtures import load_templates; load_templates()"

# 7. Iniciar servidor
python manage.py runserver 0.0.0.0:8000
```

✅ **Backend disponible en:** `http://localhost:8000/api`

---

### 3️⃣ Configurar Frontend (Next.js)

#### Windows (PowerShell)

```powershell
# 1. Abrir nueva ventana de PowerShell
# 2. Navegar a frontend
cd frontend

# 3. Instalar dependencias
npm install
npm install @vercel/analytics
npm install tailwindcss
$DownloadUrl = 'https://github.com/UB-Mannheim/tesseract/wiki'; $TessPath = 'C:\Program Files\Tesseract-OCR\tessdata'; if (!(Test-Path $TessPath)) { mkdir -p $TessPath }; $SpaFile = "$TessPath\spa.traineddata"; if (!(Test-Path $SpaFile)) { Write-Host "Descargando spa.traineddata..."; Invoke-WebRequest -Uri "https://raw.githubusercontent.com/tesseract-ocr/tessdata/main/spa.traineddata" -OutFile $SpaFile -UseBasicParsing; Write-Host "✓ Archivo descargado" } else { Write-Host "✓ spa.traineddata ya existe" }

# 4. Crear archivo .env
"NEXT_PUBLIC_API_URL=http://localhost:8000/api"

# 5. Iniciar servidor de desarrollo
npm run dev
```

✅ **Frontend disponible en:** `http://localhost:3000`

---

## 🎯 Uso del Sistema

### Flujo de trabajo

1. **Usuario sube un PDF** en `http://localhost:3000`
2. **Backend detecta tipo** (digital o escaneado)
3. **Sistema valida elementos** según plantilla
4. **Resultado: APROBADO o RECHAZADO**
5. **Usuario ve detalles** de qué falta (si fue rechazado)
6. **Puede descargar** PDF para revisar

### Plantillas disponibles

1. **Calendario de Labores** (PAA-01-F-001)
2. **Horario del Docente** (PAA-01-F-003)
3. **Solicitud de Prácticas Preprofesionales** (PAP-01-F-006)

---

## 🔍 Troubleshooting

### Error: "tesseract not found"
```powershell
# Windows: Agregar a PATH
# Sistema → Variables de entorno → Path
# Agregar: C:\Program Files\Tesseract-OCR

# Linux: Instalar
sudo apt install tesseract-ocr
```

### Error: "pdf2image - pdftoppm not found"
```powershell
# Windows: Instalar Poppler
choco install poppler

# Linux:
sudo apt install poppler-utils
```

### Error: "Database connection failed"
```bash
# Verificar que el backend esté corriendo
python manage.py migrate
python manage.py runserver
```

### Error: "CORS blocked"
- Verificar que `NEXT_PUBLIC_API_URL=http://localhost:8000/api` está en `.env.local`
- Backend debe estar en puerto 8000

---

## 📝 Comandos Útiles

### Backend
```bash
# Migraciones
python manage.py makemigrations
python manage.py migrate

# Shell interactivo
python manage.py shell

# Cargar datos iniciales
python manage.py shell -c "from documents.fixtures import load_templates; load_templates()"

# Limpiar BD (dev only)
python manage.py flush --noinput
```

### Frontend
```bash
# Build para producción
npm run build

# Iniciar producción
npm start

# Linting
npm run lint
```

---

## 📂 Estructura del Proyecto

```
Validador-uleam-docs/
├── backend/
│   ├── documents/
│   │   ├── models.py         # Modelos: Document, FormatTemplate
│   │   ├── validators.py     # Lógica de validación
│   │   ├── views.py          # Endpoints API
│   │   ├── serializers.py    # JSON serialization
│   │   ├── fixtures.py       # Plantillas iniciales
│   │   └── urls.py
│   ├── config/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── wsgi.py
│   ├── media/documentos/     # PDFs subidos
│   ├── manage.py
│   ├── requirements.txt
│   └── .env                  # Variables de entorno (crear)
│
├── frontend/
│   ├── app/                  # Next.js App Router
│   ├── components/
│   │   ├── documents-table.tsx
│   │   ├── upload-form.tsx
│   │   └── ui/               # Shadcn components
│   ├── lib/
│   │   ├── api.ts            # API client
│   │   └── types.ts          # TypeScript types
│   ├── styles/               # Tailwind
│   ├── package.json
│   ├── next.config.mjs
│   ├── tsconfig.json
│   └── .env.local            # Variables de entorno (crear)
│
└── README.md
```

---

## 🔐 Seguridad (Importante para Producción)

Antes de desplegar:

1. **Cambiar DEBUG a False** en `.env`
2. **Generar SECRET_KEY** aleatorio
3. **Configurar ALLOWED_HOSTS** correctamente
4. **Usar HTTPS** en producción
5. **Configurar CORS** para dominios específicos
6. **Usar PostgreSQL** en producción (no SQLite)

---

## 📞 Soporte

Si encuentras problemas:

1. Verifica que Python 3.9+, Node.js 18+ y Tesseract estén instalados
2. Comprueba que los puertos 8000 y 3000 están disponibles
3. Revisa los logs en ambas terminales
4. Asegúrate de que `.env` y `.env.local` están configurados

---

## 📄 Licencia

Este proyecto es de código cerrado para ULEAM.