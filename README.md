# Validador de Documentos ULEAM

Sistema completo de validación de documentos PDF para la Universidad Laica Eloy Alfaro de Manabí (ULEAM).

## 🏗️ Arquitectura

### Frontend
- **Framework:** Next.js 16 (App Router)
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS
- **Componentes:** Shadcn/ui
- **Iconos:** Lucide React

### Backend
- **Framework:** Django 4.2
- **API:** Django REST Framework
- **Base de datos:** PostgreSQL (Neon)
- **CORS habilitado:** Para comunicación con frontend

## 🚀 Instalación y Setup

### Prerequisitos
- Node.js 18+ y npm/pnpm
- Python 3.9+
- Git

### 1️⃣ Backend (Django)
#### Crear archivo `.env`
```bash
# .env
DATABASE_URL='postgresql://usuario:password@host/validator_docs?sslmode=require&channel_binding=require'
```

#### Instalar dependencias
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

El backend estará disponible en `http://localhost:8000`

### 2️⃣ Frontend (Next.js)

#### Instalar dependencias
```bash
npm install
# o
pnpm install
```

#### Crear archivo `.env`
```bash
# .env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

#### Iniciar servidor de desarrollo
```bash
npm run dev
# o
pnpm dev
```

La aplicación estará disponible en `http://localhost:3000`

## 📐 Estructura de Carpetas

```
Validador-uleam-docs/
├── backend/
│   ├── config/           # Configuración Django principal
│   ├── documents/        # App para gestión de documentos
│   ├── manage.py
│   ├── db.sqlite3
│   └── requirements.txt
└── frontend/
    ├── app/              # Rutas principales (App Router)
    ├── components/       # Componentes reutilizables
    ├── lib/              # Utilidades y tipos
    ├── public/           # Assets estáticos
    ├── styles/           # Estilos globales
    └── package.json
```

## 🔌 Endpoints API

### Documentos

**Listar documentos**
```http
GET /api/documents/
```

**Crear documento (upload)**
```http
POST /api/documents/
Content-Type: multipart/form-data

{
  "archivo": <FILE>,
  "plantilla": "PDF de Grado",
  "usuario": 1,
  "estado": "pendiente"
}
```

**Obtener documento específico**
```http
GET /api/documents/{id}/
```

**Actualizar documento (reintentar)**
```http
PATCH /api/documents/{id}/
Content-Type: application/json

{
  "estado": "pendiente"
}
```

**Eliminar documento**
```http
DELETE /api/documents/{id}/
```

## 📊 Modelos de Datos

### Documento
```typescript
{
  id: string
  fileName: string
  uploadDate: string           // DD/MM/YYYY
  uploadTime: string           // HH:MM:SS
  status: "aprobado" | "rechazado" | "pendiente"
  format: string              // Nombre de la plantilla
  validationTime?: number     // en segundos
  rejectionReason?: string
  differences?: ValidationDifference[]
}
```

### Diferencia de Validación
```typescript
{
  elemento: string    // "logo", "encabezado", etc
  requerido: string   // Lo que se esperaba
  actual: string      // Lo que se encontró
  problema: string    // Descripción del problema
}
```

## 🎨 Formatos Soportados

- Informe de Vinculación
- Certificado de Tutoría
- Solicitud de Registro
- Justificación de Falta
- Constancia Oficial

## 🧪 Testing

### Backend
```bash
python manage.py test
```

### Frontend
```bash
npm run test
```

## 📱 Responsive Design

La aplicación es completamente responsive:
- **Mobile:** 320px - 640px
- **Tablet:** 641px - 1024px
- **Desktop:** 1025px+

## 🔒 Seguridad

- CORS configurado para localhost
- Validación de archivos (solo PDF)
- Protección contra inyección CSRF
- Variables de entorno para datos sensibles

## 🐛 Solución de Problemas

### El frontend no se conecta al backend
- Verifica que el backend esté corriendo en `http://localhost:8000`
- Revisa que `NEXT_PUBLIC_API_URL` sea correcto en `.env.local`
- Comprueba que CORS esté habilitado en Django

### Error de migración en PostgreSQL
- Verifica que la variable `DATABASE_URL` sea correcta
- Asegúrate de que tienes acceso a la base de datos Neon

### Documentos no se guardan
- Verifica que la carpeta `media/` existe en el backend
- Comprueba permisos de escritura

## 📝 Variables de Entorno

### Backend (`.env`)
```
DATABASE_URL=postgresql://user:pass@host/dbname
DJANGO_SECRET_KEY=your-secret-key
DEBUG=False
ALLOWED_HOSTS=localhost,127.0.0.1
```

### Frontend (`.env.local`)
```
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:
1. Haz un fork del proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request

## 📄 Licencia

Este proyecto está bajo licencia MIT.

## 👥 Soporte

Para reportar bugs o solicitar features, abre un issue en el repositorio.

---

**Desarrollado para ULEAM** con ❤️