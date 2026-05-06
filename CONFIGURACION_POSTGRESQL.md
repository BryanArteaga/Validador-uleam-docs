# Configuración de PostgreSQL para el Validador ULEAM

## 🔧 Configuración en Windows

### 1. Verificar que PostgreSQL está Instalado

```powershell
# Abrir PowerShell como Administrador y ejecutar:
psql --version
```

Si no funciona, agregar PostgreSQL al PATH:
- Ruta típica: `C:\Program Files\PostgreSQL\15\bin` (puede variar según versión)

### 2. Conectarse a PostgreSQL

```powershell
# Conectar como usuario postgres (contraseña será solicitada)
psql -U postgres
```

Si pide contraseña y no la recuerdas, puedes resetearla:
1. Ir a: `C:\Program Files\PostgreSQL\15\data\pg_hba.conf`
2. Cambiar la línea: `host    all             all             127.0.0.1/32            md5`
3. A: `host    all             all             127.0.0.1/32            trust`
4. Reiniciar el servicio PostgreSQL
5. Resetear contraseña:
```powershell
psql -U postgres
ALTER USER postgres WITH PASSWORD 'postgres';
\q
```

### 3. Crear la Base de Datos

Una vez conectado a PostgreSQL (`psql -U postgres`):

```sql
-- Crear base de datos
CREATE DATABASE validator_docs;

-- Conectar a la nueva base de datos
\c validator_docs

-- Ver las tablas (al principio estará vacía)
\dt

-- Salir
\q
```

### 4. Configurar el Archivo .env del Backend

En `backend/.env`, configura:

```dotenv
# Desarrollo Local
DEBUG=True
DJANGO_SECRET_KEY=django-insecure-dev-key-change-in-production

# PostgreSQL Local
DB_NAME=validator_docs
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=localhost
DB_PORT=5432

# API
ALLOWED_HOSTS=localhost,127.0.0.1,localhost:3000,127.0.0.1:3000,localhost:8000,127.0.0.1:8000
```

### 5. Instalar Dependencias del Backend

```powershell
cd backend
pip install -r requirements.txt
```

### 6. Correr las Migraciones

```powershell
# Aún en la carpeta backend
python manage.py migrate
```

Deberías ver algo como:
```
Operations to perform:
  Apply all migrations: admin, auth, contenttypes, documents, sessions
Running migrations:
  Applying contenttypes.0001_initial... OK
  Applying auth.0001_initial... OK
  ...
  Applying documents.0001_initial... OK
```

### 7. Iniciar el Servidor Django

```powershell
python manage.py runserver
```

Deberías ver:
```
Starting development server at http://127.0.0.1:8000/
```

### 8. Verificar Conexión desde el Frontend

El frontend ahora debería poder comunicarse con el backend.

En la consola del navegador (F12) deberías ver:
```
[API Config] API_BASE_URL: http://localhost:8000/api
[API] Fetching documents from: http://localhost:8000/api/documents/
[API] Documents fetched successfully: 0
```

## 🐛 Solución de Problemas

### "psql: command not found"

**Solución:**
1. Agregar PostgreSQL al PATH:
   - Abrir "Variables de entorno"
   - Agregar: `C:\Program Files\PostgreSQL\15\bin` (ajustar versión)
   - Reiniciar PowerShell

2. O usar la ruta completa:
```powershell
& "C:\Program Files\PostgreSQL\15\bin\psql" -U postgres
```

### "FATAL: password authentication failed"

**Solución:**
1. Verifica que la contraseña sea correcta
2. Si no la recuerdas, resetea según las instrucciones arriba
3. Por defecto es `postgres`

### "ERROR: database 'validator_docs' does not exist"

**Solución:**
1. Asegúrate de haber creado la base de datos:
```powershell
psql -U postgres -c "CREATE DATABASE validator_docs;"
```

2. Verifica que la base de datos existe:
```powershell
psql -U postgres -l
# Deberías ver validator_docs en la lista
```

### "Error: Network error. Is the backend running at http://localhost:8000/api?"

**Solución:**
1. Verifica que Django está ejecutándose:
```powershell
# En la carpeta backend
python manage.py runserver
```

2. Abre en el navegador: http://localhost:8000/api/documents/
   - Deberías ver un JSON (aunque sea error)
   - Si no conecta, el servidor no está corriendo

3. Verifica CORS en settings.py:
   - Debe tener `localhost:3000` en `CORS_ALLOWED_ORIGINS`

### "relation 'documents_document' does not exist"

**Solución:**
Las migraciones no se ejecutaron. Ejecuta:
```powershell
python manage.py migrate
```

### El servidor Django no inicia

**Solución:**
1. Verifica Python:
```powershell
python --version
```

2. Verifica que estás en la carpeta correcta:
```powershell
cd C:\Users\Usuario\Documents\GitHub\Validador-uleam-docs\backend
```

3. Instala dependencias:
```powershell
pip install -r requirements.txt
```

4. Intenta migrar:
```powershell
python manage.py migrate
```

## 📊 Verificar que todo está funcionando

### Terminal 1: Backend
```powershell
cd backend
python manage.py runserver
# Deberías ver: "Starting development server at http://127.0.0.1:8000/"
```

### Terminal 2: Frontend (en otra ventana)
```powershell
cd frontend
npm run dev
# Deberías ver: "Ready in X.XXs"
# Abre http://localhost:3000
```

### Verificar en el navegador
1. Abre F12 (Developer Tools)
2. Ve a la pestaña "Console"
3. Deberías ver sin errores de CORS o network

## 🔐 Seguridad para Producción

Si despliegas a producción:

1. Cambia `DJANGO_SECRET_KEY` a algo seguro
2. Cambia la contraseña de PostgreSQL
3. Configura `DEBUG = False`
4. Usa `DATABASE_URL` en lugar de variables individuales
5. Ejemplo de `DATABASE_URL`:
```
postgresql://usuario:password@servidor.com:5432/validator_docs
```
