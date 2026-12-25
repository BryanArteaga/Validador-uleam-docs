# Sistema de Validacion de Documentos - ULEAM

Sistema institucional de validacion de calidad documental para la Universidad Laica Eloy Alfaro de Manabi (ULEAM). Valida documentos PDF contra estandares del Consejo de Aseguramiento de la Calidad (CAC) mediante analisis de OCR, procesamiento de imagenes y evaluacion heuristica de PDFs.

## Arquitectura

El sistema opera bajo un modelo desacoplado frontend-backend comunicado via REST API:

```
[Usuario] --> [Frontend Next.js] --POST /api/documents/--> [Backend Django REST]
                                                                  |
                                                           [DocumentValidator]
                                                                  |
                                                    +-------------+-------------+
                                                    |             |             |
                                              [RapidOCR]   [OpenCV]      [PyMuPDF]
                                            Extraccion     Deteccion    Extraccion
                                            de texto       visual       de texto
                                            (escaneado)    (firmas,     (digital)
                                                          sellos,
                                                          logos)
                                                                  |
                                                     [resultado: aprobado/rechazado]
                                                                  |
                                                   [Frontend] <-- JSON con detalles
```

**Backend:** API REST con Django 5+ y Django REST Framework. Motor de validacion basado en OCR (RapidOCR), deteccion visual (OpenCV) y analisis de PDF (PyMuPDF).

**Frontend:** Aplicacion SPA construida con Next.js 16 (App Router), TypeScript, Tailwind CSS 4 y componentes shadcn/ui.

## Requisitos Previos

- Python 3.10+
- Node.js 22+ y npm
- PostgreSQL 14+ (o un servicio compatible)
- Sistema operativo: Linux, macOS o Windows

## Instalacion del Backend

```bash
cd backend

# Crear y activar entorno virtual
python -m venv venv
source venv/bin/activate

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno (crea antes la base de datos validator_docs)
cp .env.example .env

# Aplicar migraciones
python manage.py migrate

# Ejecutar servidor de desarrollo
python manage.py runserver
```

El backend estara disponible en `http://localhost:8000`. El archivo `.env` permite configurar `DATABASE_URL` o las variables individuales `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` y `DB_PORT`; si no defines `DATABASE_URL`, se usa la conexion local por defecto.

### Dependencias del Backend

| Paquete | Proposito |
|---|---|
| Django | Framework web |
| djangorestframework | API REST |
| django-cors-headers | Habilitacion de CORS |
| djangorestframework-simplejwt | Autenticacion JWT |
| pillow | Procesamiento de imagenes |
| numpy | Operaciones numericas |
| rapidocr-onnxruntime | OCR basado en ONNX |
| pdfplumber | Extraccion de texto de PDF |
| PyMuPDF (fitz) | Analisis de PDF, conversion a imagenes, extraccion de texto digital |
| opencv-python (cv2) | Deteccion visual (firmas, sellos, logos) |

## Instalacion del Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Configurar la URL de la API
cp .env.example .env.local

# Ejecutar servidor de desarrollo
npm run dev
```

El frontend estara disponible en `http://localhost:3000`.

### Comandos del Frontend

| Comando | Descripcion |
|---|---|
| `npm run dev` | Servidor de desarrollo con hot-reload |
| `npm run build` | Build de produccion |
| `npm start` | Servidor de produccion |

### Configuracion del Frontend

Copia `frontend/.env.example` a `frontend/.env.local`. El archivo define la URL base de la API:

```
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

Next.js proxea automaticamente las rutas `/api/*` hacia `http://localhost:8000/api/*` via rewrites configurados en `next.config.mjs`.

## Como Funciona el Sistema

### Flujo de Validacion

1. El usuario selecciona un estandar CAC (eje + estandar) desde el catalogo.
2. Sube uno o mas archivos PDF (hasta 6 simultaneos).
3. El backend recibe cada PDF y ejecuta el motor de validacion:
   - Detecta si el PDF es digital o escaneado.
   - Extrae texto: RapidOCR para escaneados, PyMuPDF para digitales.
   - Convierte todas las paginas a imagenes con PyMuPDF.
   - Ejecuta deteccion visual con OpenCV:
     - **Firmas:** Analisis CLAHE + componentes conectados.
     - **Sellos:** Transformada de Hough + analisis de color HSV.
     - **Logo:** Template matching contra la imagen de referencia del logo ULEAM.
     - **Fechas:** Expresiones regulares con patrones en espanol.
   - Para PDFs digitales: verifica formato APA (margenes 72pt, tamano de fuente 12pt).
   - Carga las reglas de validacion desde `cac_standards.json` para el estandar seleccionado.
   - Verifica palabras clave con matching difuso (`difflib`).
   - Detecta firmas digitales FirmaEC via marcadores de texto.
4. Retorna un veredicto (`aprobado` o `rechazado`) con el estado de cada elemento verificado y los elementos faltantes.
5. Si el documento es aprobado, se copia al repositorio institucional.

### Autenticacion y Roles

El sistema utiliza autenticacion JWT con tres roles y cuatro permisos granulares:

**Roles:**

| Rol | Descripcion |
|---|---|
| `administrador` | Acceso total, gestion de usuarios y configuracion |
| `asistente_calidad` | Asistente de calidad, puede gestionar usuarios no administradores |
| `personal` | Usuario basico, sin acceso al panel visual |

**Permisos:**

| Permiso | Funcionalidad |
|---|---|
| `puede_validar` | Modulo de validacion de documentos |
| `puede_repositorio` | Repositorio institucional de documentos |
| `puede_dashboard_visual` | Dashboard visual con graficos de calidad |
| `puede_gestionar_usuarios` | Panel de gestion de usuarios |

### Estandares CAC

El sistema valida documentos contra 33+ tipos de documento organizados en 5 ejes:

1. **Curriculo:** Perfil de Egreso, Proyecto Curricular, Malla Curricular, Syllabus, Plan Formativo, Programa Analitico, Guia Practica.
2. **Docencia:** Afinidad Docente, Evaluacion, Tutorias, Investigacion, Vinculacion, Prácticas, Funciones, etc.
3. **Investigacion:** Proyectos de investigacion.
4. **Vinculacion con la Sociedad:** Proyectos de vinculacion.
5. **Funciones:** Documentos administrativos.

Cada estandar define: palabras clave requeridas, requisitos visuales (firmas minimas, sellos minimos, logo obligatorio, fecha obligatoria), umbral minimo de elementos y elementos criticos.

### Estructura del Repositorio

```
Validador-uleam-docs/
|-- backend/                    API REST Django
|   |-- config/                 Configuracion del proyecto Django
|   |-- documents/              Aplicacion principal (modelos, vistas, serializadores)
|   |-- validators/             Motor de validacion desacoplado
|   |-- static/logos/           Logo ULEAM de referencia para template matching
|   |-- media/documentos/       Archivos PDF subidos y validados
|
|-- frontend/                   Aplicacion Next.js
|   |-- app/                    Paginas (App Router)
|   |   |-- page.tsx            Login
|   |   |-- main/page.tsx       Panel principal de validacion
|   |   |-- dashboard/page.tsx  Explorador del repositorio institucional
|   |   |-- dashboard-gestion/  Gestion de usuarios
|   |   |-- institucional/      Validacion institucional manual
|   |-- components/             Componentes React reutilizables
|   |-- lib/                    Cliente API, tipos TypeScript, utilidades
|   |-- hooks/                  Custom hooks de React
|
|-- silabos prueba/             Archivos PDF de prueba para validacion
```

## Prueba con Archivos de Silabos

La carpeta `silabos prueba/` contiene 10 documentos PDF de prueba (silabos) que permiten evaluar el motor de validacion. Los archivos incluyen variantes con y sin firma, con y sin logo, y documentos escaneados vs digitales.

### Archivos de Prueba

| Archivo | Tipo |
|---|---|
| `PAA-03-F-003 -AGRICULTURA_PRECISION_2026-1-signed.pdf` | Firmado |
| `PAA-03-F-003 -AGRICULTURA_PRECISION_2026-1.pdf` | Sin firma |
| `PAA-03-F-003 - SIGS_2026-1-signed.pdf` | Firmado |
| `PAA-03-F-003 - SIGS_2026-1.pdf` | Sin firma |
| `PAA-03-F-003 - MATEMATICA_AGRON_2026-1-signed.pdf` | Firmado |
| `PAA-03-F-003 - MATEMATICA_AGRON_2026-1.pdf` | Sin firma |
| `PAA-03-F-003 - ECONOMIA_AGROP_2026-1-sinlogo.pdf` | Sin logo |
| `PAA-03-F-003 - ECONOMIA_AGROP_2026-1-signed-sinlogo.pdf` | Firmado, sin logo |
| `PAA-03-F-003 - ECONOMIA_AGROP_2026-1-signed.pdf` | Firmado |
| `PAA-03-F-003 - ECONOMIA_AGROP_2026-1.pdf` | Sin firma |

### Pasos para Probar el Validador

1. Iniciar el backend:
   ```bash
   cd backend
   source venv/bin/activate
   python manage.py runserver
   ```

2. En otra terminal, iniciar el frontend:
   ```bash
   cd frontend
   npm run dev
   ```

3. Abrir `http://localhost:3000` en el navegador.

4. Iniciar sesion con las credenciales configuradas.

5. En el panel principal (`/main`), seleccionar el estandar **Syllabus** dentro del eje **Curriculo**.

6. Arrastrar y soltar uno o mas archivos PDF de la carpeta `silabos prueba/` en la zona de carga, o usar el selector de archivos.

7. Observar el progreso de validacion en tiempo real. Cada archivo mostrara su estado: pendiente, validando, aprobado o rechazado.

8. Al finalizar, revisar los detalles de cada documento:
   - Firmas detectadas vs. minimas requeridas.
   - Sellos detectados vs. minimos requeridos.
   - Presencia del logo institucional.
   - Fecha detectada.
   - Palabras clave encontradas vs. requeridas.
   - Formato APA (para PDFs digitales).

9. Los documentos aprobados pueden guardarse en el repositorio institucional desde la pestana de repositorio.

### Estrategia de Prueba Sugerida

- **Comparar firmados vs. sin firma:** Subir un par (ej. `SIGS_2026-1-signed.pdf` y `SIGS_2026-1.pdf`) y verificar que el firmado sea aprobado y el sin firma sea rechazado.
- **Comparar con logo vs. sin logo:** Subir `ECONOMIA_AGROP_2026-1-signed.pdf` y `ECONOMIA_AGROP_2026-1-signed-sinlogo.pdf` para verificar la deteccion del logo.
- **Validar multiples archivos simultaneamente:** Subir todos los archivos de un mismo par para probar la validacion en lote.

## Endpoints de la API

| Metodo | Ruta | Descripcion |
|---|---|---|
| POST | `/api/auth/register/` | Registrar usuario |
| POST | `/api/auth/login/` | Iniciar sesion (retorna JWT) |
| POST | `/api/auth/refresh/` | Refrescar token JWT |
| POST | `/api/auth/change-password/` | Cambiar contrasena |
| POST | `/api/auth/resend-password/` | Reenviar contrasena temporal por email |
| GET/POST | `/api/users/` | Listar / crear usuarios (admin) |
| GET/PATCH/DELETE | `/api/users/<id>/` | Obtener / actualizar / desactivar usuario |
| POST | `/api/users/<id>/activate/` | Reactivar usuario |
| GET/POST/DELETE | `/api/documents/` | Listar / subir+validar / eliminar documentos |
| DELETE | `/api/documents/clear_history/` | Limpiar historial de documentos |
| POST | `/api/validate-document/` | Validacion desacoplada (sin OCR) |
| GET | `/api/templates/<nombre>/` | Servir plantillas HTML |
| POST | `/api/repository/save/` | Guardar documento en repositorio |
| GET | `/api/repository/list/` | Listar documentos del repositorio |
| DELETE | `/api/repository/delete/<id>/` | Eliminar del repositorio |
| GET | `/api/repository/file/<id>/` | Descargar archivo del repositorio |
| GET | `/api/standards/` | Catalogo de estandares CAC |
| GET/PUT | `/api/config/storage/` | Configuracion de ruta de almacenamiento |

## Base de Datos

El sistema utiliza PostgreSQL via Neon (en produccion) con fallback a SQLite en desarrollo. La conexion se configura mediante la variable de entorno `DATABASE_URL` en `backend/.env`.