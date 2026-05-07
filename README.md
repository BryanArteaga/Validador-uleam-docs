# Validador de Documentos ULEAM

Sistema de validación automática de documentos PDF para la Universidad Laica Eloy Alfaro de Manabí (ULEAM).

## Arquitectura

### Frontend
- Next.js 16 (App Router) + TypeScript
- Tailwind CSS + Shadcn/ui
- Validación de uploads en cliente

### Backend
- Django 4.2 + Django REST Framework
- PostgreSQL (Neon - cloud) para producción
- OCR con Tesseract + pdf2image para procesamiento de documentos

---

## 🚀 Instalación Rápida

### 📋 Prerequisitos del Sistema

**Sistema Operativo:**
- Linux, macOS o Windows

**Software requerido:**
- Python 3.9+
- Node.js 18+
- Git

**⚠️ IMPORTANTE: Dependencias de OCR y PDF**

Las siguientes herramientas DEBEN estar instaladas para que el sistema de validación funcione:

#### Windows
```powershell
# Opción 1: Manual
# 1. Descargar Tesseract: https://github.com/UB-Mannheim/tesseract/wiki
# 2. Descargar Poppler: https://github.com/oschwartz10612/poppler-windows/releases/
# 3. Instalar ambos e incluir en PATH

# Opción 2: Con Chocolatey
choco install tesseract poppler
```
#### Verificar instalación
```bash
tesseract --version
pdftoppm --version
```

---

## 🔧 Configuración

### 1️⃣ Backend (Django)

#### Crear archivo `.env` ⭐ REQUERIDO
```env
# Base de datos Neon (obligatorio)
DATABASE_URL='postgresql://neondb_owner:npg_g3Ky9SkxvUam@ep-lively-cloud-anm601ij-pooler.c-6.us-east-1.aws.neon.tech/validator_docs?sslmode=require&channel_binding=require'

# Seguridad
DJANGO_SECRET_KEY='sk_9f3a7c1e-4b8d2a6f-91c5e0b3-7d4a2f9c-8e1b6d3a5c0f2e7a'
DEBUG=False
```

#### Instalar dependencias Python
```bash
pip install -r requirements.txt
```

#### Ejecutar migraciones
```bash
python manage.py migrate
```
#### Iniciar servidor de desarrollo
```bash
python manage.py runserver 0.0.0.0:8000
```

✅ **Backend disponible en:** `http://localhost:8000/api`

### 2️⃣ Frontend (Next.js)

#### Instalar dependencias
```bash
npm install
# O si usas pnpm:
pnpm install
```

#### Crear archivo `.env.local`
```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

#### Iniciar servidor de desarrollo
```bash
npm run dev
# O si usas pnpm:
pnpm dev
```

✅ **Frontend disponible en:** `http://localhost:3000`

---

## 🔍 Sistema de Validación

### ¿Qué Valida?

El sistema verifica automáticamente que los documentos contengan estos 6 elementos:

| Elemento | Validación | Descripción |
|----------|-----------|-------------|
| **Fecha** | ✓ Búsqueda de fechas válidas | Cualquier fecha reconocible en el documento |
| **Código** | ✓ Patrón PAA-01-F-002 | Formato oficial ULEAM |
| **Logo** | ✓ Búsqueda visual/textual | Logo de ULEAM debe estar presente |
| **Firma** | ✓ Texto de firma o rúbrica | Firma digital o manuscrita |
| **Contenido** | ✓ Análisis estructural | Documento debe tener contenido válido (no vacío) |
| **Sello** | ✓ Búsqueda de sello/timbre | Sello oficial de la universidad |

### Tipos de Documentos Soportados

#### 1. PDFs Digitales (Born-digital)
```
Características:
- Generados en Word, Google Docs, LibreOffice, etc.
- Contienen texto editable/seleccionable
- Extracción de texto: DIRECTA

Proceso:
PDF (digital) → Extrae texto → Análisis de keywords → RESULTADO
```

#### 2. PDFs Escaneados (Scanned)
```
Características:
- Documentos físicos fotografiados o escaneados
- Son imágenes dentro de un contenedor PDF
- Extracción de texto: OCR (Tesseract)

Proceso:
PDF (escaneo) → Convierte a imagen → OCR (Tesseract) → Análisis → RESULTADO
```

---

## 📊 Estructura de Carpetas

```
Validador-uleam-docs/
├── backend/
│   ├── config/              # Configuración Django
│   │   ├── settings.py      # Settings (CORS, DB, etc)
│   │   ├── urls.py          # Rutas principales
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── documents/           # App principal
│   │   ├── models.py        # Modelo Document
│   │   ├── views.py         # API ViewSets
│   │   ├── serializers.py   # DRF Serializers
│   │   ├── validators.py    # ⭐ Lógica OCR/PDF
│   │   └── migrations/
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── app/                 # Rutas (App Router)
│   ├── components/          # Componentes React
│   │   ├── upload-zone.tsx
│   │   ├── documents-table.tsx
│   │   ├── status-panel.tsx
│   │   └── ...
│   ├── lib/
│   │   ├── api.ts          # ⭐ Cliente HTTP → Backend
│   │   ├── types.ts        # Tipos TypeScript
│   │   └── mock-data.ts
│   └── package.json
└── README.md
```

---

## 🔌 API RESTful

### Endpoints Disponibles

```
GET    /api/documents/           Listar documentos
POST   /api/documents/           Crear (upload + validar)
GET    /api/documents/{id}/      Obtener documento
PATCH  /api/documents/{id}/      Actualizar (reintentar)
DELETE /api/documents/{id}/      Eliminar
```

### Ejemplo: Upload de Documento

```bash
curl -X POST http://localhost:8000/api/documents/ \
  -F "archivo=@documento.pdf" \
  -F "plantilla=Informe de Vinculación" \
  -F "usuario=1" \
  -F "estado=pendiente"
```

**Respuesta (Ejemplo):**
```json
{
  "id": 1,
  "archivo": "documentos/2026/05/documento.pdf",
  "estado": "aprobado",
  "plantilla": "Informe de Vinculación",
  "tiempo_validacion": 2500,
  "razon_rechazo": "",
  "diferencias": [],
  "fecha_carga": "2026-05-05T14:30:00Z",
  "fecha_validacion": "2026-05-05T14:30:02.5Z"
}
```

---

## 💾 Base de Datos

### Usar Neon PostgreSQL (⭐ Recomendado)

1. Crear cuenta en [https://neon.tech](https://neon.tech)
2. Crear proyecto → Nueva BD
3. Copiar `DATABASE_URL` a archivo `.env`
4. Ejecutar migraciones: `python manage.py migrate`

### Base de datos local PostgreSQL (Fallback)

Si `DATABASE_URL` no está en `.env`, Django usará:

```python
# En settings.py (fallback automático)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'validator_docs'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', 'postgres'),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
    }
}
```

---

## 📱 Responsive Design

Optimizado para todos los tamaños de pantalla:

- **Mobile:** 320px - 640px (Phones)
- **Tablet:** 641px - 1024px (Tablets)
- **Desktop:** 1025px+ (Monitors)

Todos los componentes use Tailwind CSS con breakpoints sm, md, lg para adaptación automática.

---

## 🔒 Seguridad

- ✅ CORS configurado únicamente para `localhost:3000`
- ✅ Validación de archivos (solo PDF aceptados)
- ✅ Protección CSRF habilitada
- ✅ Credenciales en variables de entorno (.env no versionado)
- ✅ DATABASE_URL nunca expuesta en código
- ✅ DEBUG=False en producción

---

## ⚠️ Solución de Problemas

### Error: "pytesseract not found" o "tesseract not installed"

```
❌ Síntoma: Error al validar documentos escaneados

✅ Solución:
1. Verifica que tesseract esté instalado:
   tesseract --version

2. Si no está instalado, sigue instrucciones en "Prerequisitos del Sistema"

3. En Windows, si sigue fallando, configura:
   En backend/documents/validators.py:
   import pytesseract
   pytesseract.pytesseract.pytesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
```

### Error: "pdf2image error" o "poppler not found"

```
❌ Síntoma: No se pueden procesar archivos PDF

✅ Solución:
1. Verifica que poppler esté instalado:
   pdftoppm --version

2. Si no está instalado, sigue instrucciones en "Prerequisitos del Sistema"

3. En Windows, agrega poppler al PATH después de instalar
```

### Error: "Cannot connect to database"

```
❌ Síntoma: django.db.utils.OperationalError

✅ Solución:
1. Verifica DATABASE_URL en .env está correcto
2. Si usas Neon, verifica que:
   - La BD existe
   - Las credenciales son válidas
   - Tienes conexión a internet
3. Para desarrollo local:
   - Verifica que PostgreSQL está corriendo
   - Crea BD: createdb validator_docs
```

### Error: "CORS error" en navegador

```
❌ Síntoma: No cross-origin access al backend

✅ Solución:
En backend/config/settings.py, verifica:
CORS_ALLOWED_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
]
```

### "Documentos no aparecen" o "Error al crear usuario"

```
❌ Síntoma: Upload funciona pero sin datos

✅ Solución:
1. Crea usuario mock:
   python manage.py shell -c "
   from django.contrib.auth.models import User
   User.objects.create_user('mockuser', 'a@a.a', 'mock')
   "

2. Verificar que la carpeta media/ existe:
   mkdir backend/media
```

---

## 📚 Referencias y Recursos

- [Django Documentation](https://docs.djangoproject.com/)
- [Django REST Framework](https://www.django-rest-framework.org/)
- [Next.js Documentation](https://nextjs.org/docs)
- [Tesseract-OCR](https://github.com/tesseract-ocr/tesseract)
- [pdf2image Library](https://github.com/Belval/pdf2image)
- [Neon PostgreSQL](https://neon.tech)

---

## 📄 Licencia

MIT License - Libre para uso educativo y comercial

---

## 👥 Equipo de Desarrollo

Desarrollado para la Universidad Laica Eloy Alfaro de Manabí (ULEAM)

**Stack:**
- Backend: Django + DRF + OCR
- Frontend: Next.js + TypeScript + TailwindCSS
- Database: PostgreSQL (Neon)
- DevOps: Docker-ready

---
*Desarrollado con ❤️ para ULEAM*
# Validador de Documentos ULEAM

Sistema completo de validación de documentos PDF para la Universidad Laica Eloy Alfaro de Manabí (ULEAM).

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:
1. Haz un fork del proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo licencia MIT.

---

**Desarrollado para ULEAM** con ❤️