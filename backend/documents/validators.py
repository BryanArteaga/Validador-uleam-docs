"""
Document validators for ULEAM document validation
"""
import re
import os
from typing import Dict, List, Tuple, Optional
from PIL import Image
import io

# Try to import pytesseract for OCR
try:
    import pytesseract
    PYTESSERACT_AVAILABLE = True
except ImportError:
    PYTESSERACT_AVAILABLE = False
    print("WARNING: pytesseract not available. OCR features will be limited.")

# Try to import pdf2image for PDF processing
try:
    from pdf2image import convert_from_bytes
    PDF2IMAGE_AVAILABLE = True
except ImportError:
    PDF2IMAGE_AVAILABLE = False
    print("WARNING: pdf2image not available. PDF validation will be limited.")


class DocumentValidator:
    """Validates ULEAM documents for required elements"""
    
    # Pattern for ULEAM document codes (e.g., PAA-01-F-002)
    CODE_PATTERN = r'[A-Z]{2,4}-\d{2}-[A-Z]-\d{3}'
    
    # Keywords to search for in document
    REQUIRED_ELEMENTS = {
        'fecha': ['fecha', 'date', 'fecha de', 'del', 'al', 'agosto', 'septiembre', 'enero', 'febrero', 'marzo', 'junio', 'julio', 'octubre', 'noviembre', 'diciembre'],
        'codigo': ['codigo', 'code', 'documento', 'doc', 'PAA', 'PGA', 'OCS', 'PAA-'],
        'logo': ['uleam', 'logo', 'universidad', 'escuela', 'universidad técnica', 'técnica del estado'],
        'firma': ['firma', 'signature', 'signed', 'firmado', 'rúbrica', 'licenciado', 'abogado', 'rector', 'vicerrector'],
        'contenido': ['contenido', 'content', 'actividades', 'académico', 'asignatura', 'docente', 'estudiante', 'carrera'],
        'sello': ['sello', 'seal', 'stamp', 'timbre', 'oficial', 'autenticidad']
    }
    
    @staticmethod
    def validate_with_template(file_path: str, template_data: Optional[Dict] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
        """
        Validar PDF con una plantilla específica
        
        Args:
            file_path: Ruta del archivo PDF
            template_data: Dict con {"elementos_requeridos": {...}, "permitir_sin_ocr": bool}
        
        Returns:
            Tuple de (is_valid, missing_elements, element_status)
        """
        # Usar plantilla si se proporciona, si no usar elementos por defecto
        elementos_requeridos = template_data.get('elementos_requeridos', DocumentValidator.REQUIRED_ELEMENTS) if template_data else DocumentValidator.REQUIRED_ELEMENTS
        permitir_sin_ocr = template_data.get('permitir_sin_ocr', True) if template_data else True
        
        # Obtener elementos críticos y mínimo requerido (nuevos parámetros)
        elementos_criticos = template_data.get('elementos_criticos', []) if template_data else []
        minimo_elementos = template_data.get('minimo_elementos', max(2, len(elementos_requeridos) // 2)) if template_data else max(2, len(elementos_requeridos) // 2)
        
        try:
            if not PDF2IMAGE_AVAILABLE:
                # Sin PDF2IMAGE no podemos hacer mucho - rechazar
                return False, list(elementos_requeridos.keys()), {}
            
            missing_elements = []
            element_status = {elem: False for elem in elementos_requeridos.keys() if not elem.startswith('__')}
            
            # Leer PDF y convertir a imágenes
            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()
            
            # Validar tamaño mínimo del archivo
            if len(pdf_bytes) < 1000:  # Menos de 1KB es sospechoso
                return False, ['Archivo PDF muy pequeño o corrupto'], element_status
            
            images = convert_from_bytes(pdf_bytes, first_page=1, last_page=1)
            
            if not images:
                return False, ['No se pudo procesar el PDF'], element_status
            
            image = images[0]
            
            # Intentar extraer texto con OCR
            text = DocumentValidator._extract_text_from_image(image)
            text_lower = text.lower() if text else ""
            
            # VALIDACIÓN INTELIGENTE:
            # Primero, validar estructura del documento
            has_content = DocumentValidator._validate_document_structure(image)
            
            # Contar elementos encontrados
            elements_found = 0
            elementos_requeridos_clean = {k: v for k, v in elementos_requeridos.items() if not k.startswith('__')}
            
            for element, keywords in elementos_requeridos_clean.items():
                if any(keyword in text_lower for keyword in keywords):
                    element_status[element] = True
                    elements_found += 1
                else:
                    missing_elements.append(element)
            
            # === LÓGICA DE DECISIÓN MÁS ESTRICTA ===
            
            # Verificar si faltan elementos CRÍTICOS
            missing_critical = [elem for elem in elementos_criticos if elem not in element_status or not element_status[elem]]
            
            # Si falta algún elemento crítico → SIEMPRE RECHAZA
            if missing_critical:
                return False, missing_elements, element_status
            
            # Si extrae MUCHO texto (>200 chars) → VALIDACIÓN ESTRICTA
            if len(text_lower) > 200:
                # Requiere el mínimo especificado o 70% del total
                threshold = max(minimo_elementos, int(len(elementos_requeridos_clean) * 0.7))
                if elements_found >= threshold:
                    return True, [], element_status
                else:
                    return False, missing_elements, element_status
            
            # Si extrae POCO texto (50-200 chars) → MODERADO
            if len(text_lower) > 50:
                # Requiere el mínimo especificado
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                else:
                    return False, missing_elements, element_status
            
            # Si extrae MUY POCO texto (<50 chars) → FLEXIBLE
            if has_content:
                # Pero requiere al menos elementos críticos + mínimo
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                else:
                    return False, missing_elements, element_status
            
            # Si no tiene contenido visual ni texto → RECHAZAR
            return False, ['No se detectó contenido en el documento'], element_status
            
        except Exception as e:
            print(f"Error en validación con plantilla: {e}")
            return False, [f'Error al validar: {str(e)}'], {}
    
    @staticmethod
    def validate_pdf(file_path: str) -> Tuple[bool, List[str], Dict[str, bool]]:
        """
        Validate a PDF document for ULEAM requirements
        Handles both:
        - Digital PDFs (with searchable text)
        - Scanned PDFs (images converted to PDF)
        
        Returns:
            Tuple of (is_valid, missing_elements, element_status)
        """
        try:
            if not PDF2IMAGE_AVAILABLE:
                # Fallback: check file size and existence
                return DocumentValidator._validate_pdf_fallback(file_path)
            
            missing_elements = []
            element_status = {
                'fecha': False,
                'codigo': False,
                'logo': False,
                'firma': False,
                'contenido': False,
                'sello': False
            }
            
            # Read PDF and convert to images
            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()
            
            # Try to extract images from first page (for scanned PDFs)
            images = convert_from_bytes(pdf_bytes, first_page=1, last_page=1)
            
            if not images:
                return False, ['No se pudo procesar el PDF'], element_status
            
            # Get text from image using OCR
            image = images[0]
            text = DocumentValidator._extract_text_from_image(image)
            text_lower = text.lower()
            
            # Validate each required element
            for element, keywords in DocumentValidator.REQUIRED_ELEMENTS.items():
                if any(keyword in text_lower for keyword in keywords):
                    element_status[element] = True
                else:
                    missing_elements.append(element)
            
            # Additional structural validations for scanned PDFs
            if not text:
                # If no text extracted, validate structure for scanned documents
                DocumentValidator._validate_structure(image, element_status)
                missing_elements = [k for k, v in element_status.items() if not v]
                return len(missing_elements) == 0, missing_elements, element_status
            else:
                # Text was extracted (digital PDF or good quality scan)
                # Do structural validation anyway
                DocumentValidator._validate_structure(image, element_status)
            
            # Check for document code pattern
            if not re.search(DocumentValidator.CODE_PATTERN, text):
                if 'codigo' not in missing_elements:
                    missing_elements.append('codigo')
                element_status['codigo'] = False
            
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
            
        except Exception as e:
            print(f"PDF validation error: {e}")
            return DocumentValidator._validate_pdf_fallback(file_path)
    
    @staticmethod
    def _validate_pdf_fallback(file_path: str) -> Tuple[bool, List[str], Dict[str, bool]]:
        """Fallback validation for PDF when libraries are not available"""
        element_status = {
            'fecha': False,
            'codigo': False,
            'logo': False,
            'firma': False,
            'contenido': True,  # Assume content exists if file is present
            'sello': False
        }
        
        try:
            file_size = os.path.getsize(file_path)
            # If file size is too small, likely corrupt or empty
            if file_size < 5000:  # Less than 5KB
                element_status['contenido'] = False
            
            missing_elements = [k for k, v in element_status.items() if not v]
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
        except Exception as e:
            return False, ['Error al validar PDF'], element_status
    
    @staticmethod
    def validate_image(file_path: str) -> Tuple[bool, List[str], Dict[str, bool]]:
        """
        Validate an image document for ULEAM requirements
        """
        try:
            if not os.path.exists(file_path):
                return False, ['Archivo no encontrado'], {}
            
            missing_elements = []
            element_status = {
                'fecha': False,
                'codigo': False,
                'logo': False,
                'firma': False,
                'contenido': False,
                'sello': False
            }
            
            # Load image
            image = Image.open(file_path)
            
            # Extract text using OCR
            text = DocumentValidator._extract_text_from_image(image)
            text_lower = text.lower()
            
            # If no text extracted, validate structure at least
            if not text:
                DocumentValidator._validate_structure(image, element_status)
                missing_elements = [k for k, v in element_status.items() if not v]
                return len(missing_elements) == 0, missing_elements, element_status
            
            # Validate each required element
            for element, keywords in DocumentValidator.REQUIRED_ELEMENTS.items():
                if any(keyword in text_lower for keyword in keywords):
                    element_status[element] = True
                else:
                    missing_elements.append(element)
            
            # Validate image structure
            DocumentValidator._validate_structure(image, element_status)
            
            # Check for document code
            if not re.search(DocumentValidator.CODE_PATTERN, text):
                if 'codigo' in missing_elements:
                    pass
                element_status['codigo'] = False
            
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
            
        except Exception as e:
            return False, [f'Error al procesar imagen: {str(e)}'], {}
    
    @staticmethod
    def _extract_text_from_image(image: Image.Image) -> str:
        """Extract text from image using OCR"""
        if not PYTESSERACT_AVAILABLE:
            # Fallback: return empty string if pytesseract not available
            return ""
        
        try:
            # Enhance image for better OCR
            image = image.convert('RGB')
            
            # Use pytesseract to extract text
            text = pytesseract.image_to_string(image, lang='spa')
            return text
        except Exception as e:
            print(f"OCR error: {e}")
            return ""
    
    @staticmethod
    def _validate_structure(image: Image.Image, element_status: Dict[str, bool]) -> None:
        """Validate document structure using image analysis"""
        try:
            width, height = image.size
            
            # Check if image has reasonable dimensions (not too small)
            if width < 400 or height < 400:
                element_status['contenido'] = False
                return
            
            # Check image brightness/contrast (basic content validation)
            try:
                import numpy as np
                img_array = np.array(image.convert('L'))
                brightness = np.mean(img_array)
                
                # If brightness is very high (close to 255) or very low, likely blank or corrupted
                if brightness > 240 or brightness < 20:
                    element_status['contenido'] = False
                elif brightness > 200:
                    # Possibly low content
                    element_status['contenido'] = False
                else:
                    element_status['contenido'] = True
            except ImportError:
                # If numpy not available, assume content is present if dimensions are good
                element_status['contenido'] = True
                
        except Exception as e:
            # If any error, skip structure validation
            pass
    
    @staticmethod
    def _validate_document_structure(image: Image.Image) -> bool:
        """
        Validar si la imagen tiene contenido visual
        Retorna True si parece ser un documento real con contenido
        """
        try:
            import numpy as np
            width, height = image.size
            
            # Documento muy pequeño = sospechoso
            if width < 300 or height < 300:
                return False
            
            # Convertir a escala de grises
            img_array = np.array(image.convert('L'))
            
            # Calcular brillo promedio
            brightness = np.mean(img_array)
            
            # Calcular contraste (desviación estándar)
            contrast = np.std(img_array)
            
            # Si es muy brillante (casi blanco) → documento vacío/blanco
            if brightness > 240:
                return False
            
            # Si es muy oscuro → documento corrupto/negro
            if brightness < 15:
                return False
            
            # Si tiene muy poco contraste (todo gris) → sin contenido
            if contrast < 10:
                return False
            
            # Si tiene buen brillo (100-200) y buen contraste (>20) → parece documento real
            if 60 < brightness < 230 and contrast > 15:
                return True
            
            # Fallback: si está dentro de rango razonable → asumir que tiene contenido
            return True
            
        except ImportError:
            # Si numpy no disponible, asumir que tiene contenido
            return True
        except Exception as e:
            print(f"Error validando estructura: {e}")
            # Por seguridad, asumir que tiene contenido
            return True
    
    @staticmethod
    def get_validation_message(missing_elements: List[str]) -> str:
        """Generate user-friendly validation message"""
        element_names = {
            'fecha': 'Fecha del documento',
            'codigo': 'Código del documento (ej: PAA-01-F-002)',
            'logo': 'Logo de la Universidad ULEAM',
            'firma': 'Firma (digital o escrita)',
            'contenido': 'Contenido válido del documento',
            'sello': 'Sello oficial de la Universidad'
        }
        
        if not missing_elements:
            return "Documento válido"
        
        missing_names = [element_names.get(elem, elem) for elem in missing_elements]
        
        if len(missing_names) == 1:
            return f"Falta: {missing_names[0]}"
        else:
            items = ", ".join(missing_names[:-1])
            return f"Faltan: {items} y {missing_names[-1]}"
    
    @staticmethod
    def detect_document_type(file_path: str) -> str:
        """
        Detectar automáticamente si un PDF es digital o escaneado
        
        Returns:
            "digital" si tiene texto extraíble
            "escaneado" si es principalmente imagen
            "desconocido" si no se puede determinar
        """
        if not PDF2IMAGE_AVAILABLE:
            return "desconocido"
        
        try:
            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()
            
            images = convert_from_bytes(pdf_bytes, first_page=1, last_page=1)
            if not images:
                return "desconocido"
            
            image = images[0]
            
            # Intentar extraer texto
            text = DocumentValidator._extract_text_from_image(image)
            text = text.strip() if text else ""
            
            # Si se extrae suficiente texto → digital
            # Umbral: al menos 50 caracteres de texto válido
            if len(text) > 50:
                # Verificar que no sea principalmente ruido OCR
                word_count = len(text.split())
                if word_count > 10:
                    return "digital"
            
            # Si no hay texto suficiente → escaneado
            return "escaneado"
            
        except Exception as e:
            print(f"Error detectando tipo de documento: {e}")
            return "desconocido"
