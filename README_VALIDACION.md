# Validador de Documentos ULEAM

Sistema de validación automática de documentos académicos de la Universidad ULEAM.

## 🎯 Características

El sistema valida automáticamente que los documentos cumplan con los siguientes requisitos:

- **Fecha del documento**: Debe contener una fecha válida
- **Código del documento**: Debe tener el formato requerido (ej: PAA-01-F-002)
- **Logo de la Universidad**: Logo de ULEAM debe estar visible
- **Sellos Oficiales**: Debe contener los sellos de la universidad
- **Firma**: Firma digital o manuscrita autorizada
- **Contenido Válido**: El documento debe tener contenido legible

## 📋 Requisitos del Sistema

### Backend (Django)

**Dependencias Python** (especificadas en `requirements.txt`):
- Django 4.2.7
- Django REST Framework 3.14.0
- django-cors-headers 4.3.1
- pdf2image 1.16.3
- pytesseract 0.3.10
- pillow 10.1.0
- numpy 1.24.3
- psycopg2-binary (PostgreSQL)
- python-dotenv

**Herramientas del Sistema**:

#### En Windows:
1. **Tesseract OCR**
   - Descargar: https://github.com/UB-Mannheim/tesseract/wiki
   - Instalar en `C:\Program Files\Tesseract-OCR`
   - Agregar a PATH o configurar en código

2. **Poppler**
   - Descargar: https://github.com/oschwartz10612/poppler-windows/releases/
   - Agregar a PATH

#### En macOS:
```bash
brew install tesseract poppler
```

#### En Linux (Ubuntu/Debian):
```bash
sudo apt-get install tesseract-ocr poppler-utils
```

### Frontend (Next.js)

**Dependencias Node** (ya incluidas en `package.json`):
- Next.js
- React
- TypeScript
- Tailwind CSS

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
git clone <repository-url>
cd Validador-uleam-docs
```

### 2. Configurar el Backend

```bash
# Navegar al directorio backend
cd backend

# Instalar dependencias Python
pip install -r requirements.txt

# Instalar herramientas del sistema (ver requisitos arriba)

# Configurar variables de entorno
# Crear archivo .env con:
DATABASE_URL=postgresql://user:password@localhost:5432/uleam
DJANGO_SECRET_KEY=tu-clave-secreta
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1,localhost:3000,127.0.0.1:3000

# Ejecutar migraciones
python manage.py migrate

# Crear superusuario (opcional)
python manage.py createsuperuser

# Iniciar servidor
python manage.py runserver
```

### 3. Configurar el Frontend

```bash
# En una nueva terminal, navegar al directorio frontend
cd frontend

# Instalar dependencias
npm install

# Crear archivo .env.local con:
NEXT_PUBLIC_API_URL=http://localhost:8000/api

# Iniciar servidor de desarrollo
npm run dev
```

## 📝 Uso

### Cargar un Documento

1. Abrir la aplicación en `http://localhost:3000`
2. Hacer clic en la zona de carga de documentos
3. Seleccionar un archivo (PDF o imagen)
4. El documento se validará automáticamente

### Interpretación de Resultados

- **✅ APROBADO**: El documento cumple con todos los requisitos
- **❌ RECHAZADO**: Falta uno o más elementos requeridos
- **⏳ PENDIENTE**: El documento está siendo validado

### Mensajes de Error

Si el documento es rechazado, aparecerá un mensaje indicando qué elementos faltan:

```
Faltan: Fecha del documento, Código del documento y Sello oficial de la Universidad
```

Al hacer clic en "Ver comparación", se mostrarán los detalles específicos de qué falta.

## 🔧 Configuración Avanzada

### Pytesseract (OCR)

Si Tesseract no está en el PATH, puedes configurarlo manualmente en `backend/documents/validators.py`:

```python
import pytesseract
pytesseract.pytesseract.pytesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
```

### Validación Sin Dependencias Externas

El sistema incluye un modo fallback que funciona sin pytesseract y pdf2image:

- Valida el tamaño del archivo
- Valida las dimensiones de la imagen
- Detecta documentos vacíos o corruptos

## 📁 Estructura del Proyecto

```
frontend/
├── app/                    # Aplicación Next.js
├── components/             # Componentes React
├── lib/                    # Utilidades (API, tipos)
└── .env.local             # Variables de entorno

backend/
├── documents/             # Aplicación de documentos
│   ├── models.py         # Modelo de documento
│   ├── serializers.py    # Serializadores
│   ├── views.py          # Vistas de API
│   ├── validators.py     # Lógica de validación ⭐
│   └── urls.py           # URLs de API
├── config/               # Configuración Django
├── requirements.txt      # Dependencias Python
└── manage.py
```

## 🐛 Solución de Problemas

### Error: "Failed to fetch documents"

**Solución**: Verificar que:
- El servidor backend está ejecutándose en `http://localhost:8000`
- La variable `NEXT_PUBLIC_API_URL` está configurada en `.env.local`
- CORS está habilitado en el backend

### Error: OCR no disponible

**Solución**: 
```bash
# Instalar pytesseract
pip install pytesseract

# Instalar Tesseract OCR (ver requisitos del sistema)
```

### Error: PDF2Image no disponible

**Solución**:
```bash
# Instalar pdf2image
pip install pdf2image

# Instalar Poppler (ver requisitos del sistema)
```

### Los documentos se rechazan correctamente pero OCR no funciona

**Solución**: El sistema está usando el modo fallback. Instalar Tesseract OCR para mejor precisión.

## 📊 Base de Datos

Los documentos se almacenan en una base de datos PostgreSQL con los siguientes campos:

- `id`: Identificador único
- `usuario`: Usuario que cargó el documento
- `archivo`: Ruta del archivo almacenado
- `estado`: aprobado | rechazado | pendiente
- `plantilla`: Nombre del formato/plantilla
- `tiempo_validacion`: Tiempo de validación en milisegundos
- `razon_rechazo`: Descripción de por qué fue rechazado
- `diferencias`: JSON con detalles de qué elementos faltan
- `fecha_carga`: Cuándo se cargó el documento
- `fecha_validacion`: Cuándo se validó el documento

## 🔐 Seguridad

- CORS está configurado para localhost en desarrollo
- En producción, actualizar `ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS`
- Los archivos se almacenan en `backend/media/`
- Las credenciales de base de datos deben estar en variables de entorno

## 📝 Notas de Desarrollo

- El OCR está configurado para español (`lang='spa'`)
- El sistema detecta tanto documentos en PDF como en imagen
- Los patrones de búsqueda se pueden personalizar en `backend/documents/validators.py`
- Los elementos requeridos se pueden modificar en la clase `DocumentValidator`

## 📄 Licencia

[Especificar licencia]

## 📞 Soporte

Para reportar problemas o sugerencias, crear un issue en el repositorio.
