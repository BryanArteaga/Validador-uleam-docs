# Instalación de Dependencias del Sistema

## Requisitos para validación de documentos

La aplicación requiere las siguientes herramientas instaladas en el sistema:

### 1. Tesseract OCR

**En Windows:**
```powershell
# Descargar el instalador desde:
# https://github.com/UB-Mannheim/tesseract/wiki

# Después de instalar, asegúrate de que la ruta está en el PATH
# O configura la variable PYTESSERACT_TESSDATA_DIR
```

**En macOS:**
```bash
brew install tesseract
```

**En Linux (Ubuntu/Debian):**
```bash
sudo apt-get install tesseract-ocr
```

### 2. Poppler (para convertir PDF a imágenes)

**En Windows:**
```powershell
# Descargar desde: https://github.com/oschwartz10612/poppler-windows/releases/
# Y agregar a PATH
```

**En macOS:**
```bash
brew install poppler
```

**En Linux (Ubuntu/Debian):**
```bash
sudo apt-get install poppler-utils
```

## Instalación de dependencias Python

```bash
# En el directorio del backend
pip install -r requirements.txt
```

## Variables de entorno (Windows)

Si Tesseract no está en el PATH, agrega esto a tu código Python o archivo .env:

```python
import pytesseract
pytesseract.pytesseract.pytesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
```

## Verificar instalación

```python
import pytesseract
from pdf2image import convert_from_bytes

# Si no hay errores, está todo bien instalado
```
