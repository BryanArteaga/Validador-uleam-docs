"""
Document validators for ULEAM document validation
"""
import re
import os
from typing import Dict, List, Tuple, Optional
from PIL import Image, ImageStat
import io
import difflib
import logging

logger = logging.getLogger(__name__)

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
    def validate_with_template(file_path: str, template_data: Optional[Dict] = None, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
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
            
            # DETECCIÓN VISUAL: firmas, sellos, logo, fecha
            firmas_detectadas = DocumentValidator._detect_signatures(image)
            sellos_detectados = DocumentValidator._detect_stamps(image)
            logo_detectado = DocumentValidator._detect_logo(image)
            fecha_detectada = DocumentValidator._detect_date_in_text(text)
            
            element_status['firmas_detectadas'] = firmas_detectadas
            element_status['sellos_detectados'] = sellos_detectados
            element_status['logo_detectado'] = logo_detectado
            element_status['fecha_detectada'] = fecha_detectada
            
            # VALIDACIÓN INTELIGENTE:
            # Primero, validar estructura del documento
            has_content = DocumentValidator._validate_document_structure(image)

            # Contar elementos encontrados usando fuzzy matching para tolerar OCR
            elements_found = 0
            elementos_requeridos_clean = {k: v for k, v in elementos_requeridos.items() if not k.startswith('__')}

            # fuzzy parameters
            fuzzy_cutoff = 0.5
            detected_keywords_global = []

            for element, keywords in elementos_requeridos_clean.items():
                found = False
                for kw in keywords:
                    if kw in text_lower:
                        found = True
                        detected_keywords_global.append(kw)
                        break
                    # fuzzy match against tokenized words
                    words = re.findall(r"\w+", text_lower)
                    close = difflib.get_close_matches(kw, words, n=1, cutoff=fuzzy_cutoff)
                    if close:
                        found = True
                        detected_keywords_global.append(kw)
                        break
                if found:
                    element_status[element] = True
                    elements_found += 1
                else:
                    missing_elements.append(element)

            # determine primary keywords for tipo_documento
            primary_keywords_map = {
                'memorando': ['memorando', 'asunto'],
                'horario_docente': ['horario', 'docente'],
                'calendario_actividades': ['calendario', 'actividades'],
            }
            primary_keywords = primary_keywords_map.get(tipo_documento or '', [])
            primary_found = False
            for pk in primary_keywords:
                if pk in text_lower or difflib.get_close_matches(pk, re.findall(r"\w+", text_lower), n=1, cutoff=fuzzy_cutoff):
                    primary_found = True
                    break
            
            # === LÓGICA DE DECISIÓN MÁS ESTRICTA ===
            
            # Verificar si faltan elementos CRÍTICOS
            missing_critical = [elem for elem in elementos_criticos if elem not in element_status or not element_status[elem]]

            # Si falta algún elemento crítico → SIEMPRE RECHAZA (excepto codigo para ciertos tipos)
            if missing_critical:
                if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_critical:
                    missing_critical = [m for m in missing_critical if m != 'codigo']
                if missing_critical:
                    return False, missing_elements, element_status
            
            # Si extrae MUCHO texto (>200 chars) → VALIDACIÓN ESTRICTA
            if len(text_lower) > 200:
                # Requiere el mínimo especificado o 70% del total
                threshold = max(minimo_elementos, int(len(elementos_requeridos_clean) * 0.7))
                if elements_found >= threshold:
                    return True, [], element_status
                else:
                    # If codigo missing but type allows skipping, remove it from missing_elements
                    if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_elements:
                        missing_elements = [m for m in missing_elements if m != 'codigo']
                        element_status['codigo'] = True
                    return False, missing_elements, element_status
            
            # Si extrae POCO texto (50-200 chars) → MODERADO
            if len(text_lower) > 50:
                # Requiere el mínimo especificado
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                else:
                    if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_elements:
                        missing_elements = [m for m in missing_elements if m != 'codigo']
                        element_status['codigo'] = True
                    return False, missing_elements, element_status
            
            # Si extrae MUY POCO texto (<50 chars) → FLEXIBLE
            if has_content:
                # Pero requiere al menos elementos críticos + mínimo
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                else:
                    if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_elements:
                        missing_elements = [m for m in missing_elements if m != 'codigo']
                        element_status['codigo'] = True
                    return False, missing_elements, element_status
            
            # Si no tiene contenido visual ni texto → RECHAZAR
            return False, ['No se detectó contenido en el documento'], element_status
            
        except Exception as e:
            print(f"Error en validación con plantilla: {e}")
            return False, [f'Error al validar: {str(e)}'], {}
    
    @staticmethod
    def validate_pdf(file_path: str, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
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
                return DocumentValidator._validate_pdf_fallback(file_path, tipo_documento)
            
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

            # Visual detection: firmas, sellos, logo, fecha
            element_status['firmas_detectadas'] = DocumentValidator._detect_signatures(image)
            element_status['sellos_detectados'] = DocumentValidator._detect_stamps(image)
            element_status['logo_detectado'] = DocumentValidator._detect_logo(image)
            element_status['fecha_detectada'] = DocumentValidator._detect_date_in_text(text)
            
            # Validate each required element using fuzzy matching
            fuzzy_cutoff = 0.5
            for element, keywords in DocumentValidator.REQUIRED_ELEMENTS.items():
                found = False
                for kw in keywords:
                    if kw in text_lower:
                        found = True
                        break
                    close = difflib.get_close_matches(kw, re.findall(r"\w+", text_lower), n=1, cutoff=fuzzy_cutoff)
                    if close:
                        found = True
                        break
                if found:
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
                # Skip codigo requirement for some document types
                if not (tipo_documento and tipo_documento in ('memorando', 'horario_docente')):
                    if 'codigo' not in missing_elements:
                        missing_elements.append('codigo')
                    element_status['codigo'] = False
            
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
            
        except Exception as e:
            print(f"PDF validation error: {e}")
            return DocumentValidator._validate_pdf_fallback(file_path)
    
    @staticmethod
    def _validate_pdf_fallback(file_path: str, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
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
            # If codigo is missing but type allows skipping, remove it
            if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_elements:
                missing_elements = [m for m in missing_elements if m != 'codigo']
                element_status['codigo'] = True
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
        except Exception as e:
            return False, ['Error al validar PDF'], element_status
    
    @staticmethod
    def validate_image(file_path: str, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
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

            # Visual detection: firmas, sellos, logo, fecha
            element_status['firmas_detectadas'] = DocumentValidator._detect_signatures(image)
            element_status['sellos_detectados'] = DocumentValidator._detect_stamps(image)
            element_status['logo_detectado'] = DocumentValidator._detect_logo(image)
            element_status['fecha_detectada'] = DocumentValidator._detect_date_in_text(text)
            
            # Skip codigo requirement for some document types later if needed (handled after fuzzy checks)
            
            # If no text extracted, validate structure at least
            if not text:
                DocumentValidator._validate_structure(image, element_status)
                missing_elements = [k for k, v in element_status.items() if not v]
                return len(missing_elements) == 0, missing_elements, element_status
            
            # Validate each required element using fuzzy matching
            fuzzy_cutoff = 0.5
            for element, keywords in DocumentValidator.REQUIRED_ELEMENTS.items():
                found = False
                for kw in keywords:
                    if kw in text_lower:
                        found = True
                        break
                    close = difflib.get_close_matches(kw, re.findall(r"\w+", text_lower), n=1, cutoff=fuzzy_cutoff)
                    if close:
                        found = True
                        break
                if found:
                    element_status[element] = True
                else:
                    missing_elements.append(element)
            
            # Validate image structure
            DocumentValidator._validate_structure(image, element_status)
            
            # Check for document code
            if not re.search(DocumentValidator.CODE_PATTERN, text):
                # Skip codigo for specified types
                if not (tipo_documento and tipo_documento in ('memorando', 'horario_docente')):
                    if 'codigo' not in missing_elements:
                        missing_elements.append('codigo')
                    element_status['codigo'] = False
            
            is_valid = len(missing_elements) == 0
            
            return is_valid, missing_elements, element_status
            
        except Exception as e:
            return False, [f'Error al procesar imagen: {str(e)}'], {}
    
    @staticmethod
    def _detect_signatures(image: Image.Image) -> int:
        """
        Detect and count handwritten/digital signatures by analyzing
        the lower third of the document for dense dark ink clusters.
        """
        try:
            width, height = image.size
            y_start = int(height * 0.6)
            signature_area = image.crop((0, y_start, width, height))
            grayscale = signature_area.convert('L')

            dark_threshold = 150
            sw, sh = grayscale.size

            band_height = max(1, sh // 20)
            signatures = 0
            in_signature = False

            pixels = list(grayscale.getdata())

            for band_idx in range(0, sh, band_height):
                y1 = band_idx
                y2 = min(band_idx + band_height, sh)
                band_pixels = []
                for y in range(y1, y2):
                    start = y * sw
                    end = start + sw
                    band_pixels.extend(pixels[start:end])
                dark = sum(1 for p in band_pixels if p < dark_threshold)
                dark_ratio = dark / len(band_pixels) if band_pixels else 0

                if dark_ratio > 0.05:
                    if not in_signature:
                        signatures += 1
                        in_signature = True
                else:
                    in_signature = False

            return min(signatures, 5)
        except Exception:
            return 0

    @staticmethod
    def _detect_stamps(image: Image.Image) -> int:
        """
        Detect and count stamps/seals by looking for reddish or colored regions.
        """
        try:
            width, height = image.size
            rgb = image.convert('RGB')
            pixels = list(rgb.getdata())

            stamp_pixels = 0
            for r, g, b in pixels:
                is_red = r > 150 and g < 120 and b < 120
                is_blue = b > 150 and r < 120 and g < 120
                if is_red or is_blue:
                    stamp_pixels += 1

            total = len(pixels)
            stamp_ratio = stamp_pixels / total if total > 0 else 0

            if stamp_ratio > 0.05:
                return 2
            elif stamp_ratio > 0.02:
                return 1
            return 0
        except Exception:
            return 0

    @staticmethod
    def _detect_logo(image: Image.Image) -> bool:
        """
        Detect ULEAM logo in the top portion of the document.
        Looks for greenish pixels (ULEAM institutional green #006838).
        """
        try:
            width, height = image.size
            logo_area = image.crop((0, 0, width, int(height * 0.25)))
            rgb = logo_area.convert('RGB')
            pixels = list(rgb.getdata())

            green_pixels = 0
            for r, g, b in pixels:
                is_green = g > 100 and r < g and b < g
                if is_green:
                    green_pixels += 1

            green_ratio = green_pixels / len(pixels) if pixels else 0
            return green_ratio > 0.02
        except Exception:
            return False

    @staticmethod
    def _detect_date_in_text(text: str) -> bool:
        """
        Check if text contains date patterns (dd de mes de aaaa, dd/mm/aaaa, etc.)
        """
        if not text:
            return False
        text_lower = text.lower()
        date_patterns = [
            r'\d{1,2}\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+\d{4}',
            r'\d{1,2}/\d{1,2}/\d{2,4}',
            r'\d{4}-\d{2}-\d{2}',
            r'\d{1,2}\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+del?\s+\d{4}',
        ]
        for pattern in date_patterns:
            if re.search(pattern, text_lower):
                return True
        months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
        if any(m in text_lower for m in months) and re.search(r'\d{4}', text):
            return True
        return False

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
            grayscale = image.convert('L')
            stats = ImageStat.Stat(grayscale)
            brightness = stats.mean[0]

            # If brightness is very high (close to 255) or very low, likely blank or corrupted
            if brightness > 240 or brightness < 20:
                element_status['contenido'] = False
            elif brightness > 200:
                # Possibly low content
                element_status['contenido'] = False
            else:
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
            width, height = image.size
            
            # Documento muy pequeño = sospechoso
            if width < 300 or height < 300:
                return False
            
            # Convertir a escala de grises y calcular estadísticas
            grayscale = image.convert('L')
            stats = ImageStat.Stat(grayscale)
            brightness = stats.mean[0]
            contrast = stats.stddev[0]
            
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
            # Si falla el análisis de estadísticas, asumir que tiene contenido si las dimensiones son válidas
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
            'sello': 'Sello oficial de la Universidad',
            'firmas_insuficientes': 'Número insuficiente de firmas',
            'sellos_insuficientes': 'Número insuficiente de sellos',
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

    @staticmethod
    def validate_ppp_scanned_document(file_path: str, expected_data: Dict[str, str]) -> Tuple[bool, str, Dict[str, str]]:
        """
        Valida un PDF escaneado de PPP contra los datos esperados del documento generado.

        Returns:
            (is_valid, reason, details)
        """
        details: Dict[str, str] = {}

        if not PDF2IMAGE_AVAILABLE:
            return False, 'No se pudo validar el PDF escaneado en este entorno.', details

        try:
            with open(file_path, 'rb') as pdf_file:
                pdf_bytes = pdf_file.read()

            if len(pdf_bytes) < 5000:
                return False, 'El archivo PDF es muy pequeño o está corrupto.', details

            images = convert_from_bytes(pdf_bytes, first_page=1, last_page=1, dpi=300)
            if not images:
                return False, 'No se pudo procesar la primera página del PDF.', details

            image = images[0].convert('RGB')
            ocr_text = DocumentValidator._extract_text_from_image(image)
            normalized_text = DocumentValidator._normalize_text(ocr_text)

            # Heurística de calidad / resolución mínima
            if PYTESSERACT_AVAILABLE:
                try:
                    data = pytesseract.image_to_data(image, lang='spa', output_type=pytesseract.Output.DICT)
                    confidences = []
                    for value in data.get('conf', []):
                        try:
                            confidence = float(value)
                        except (TypeError, ValueError):
                            continue
                        if confidence >= 0:
                            confidences.append(confidence)
                    average_confidence = sum(confidences) / len(confidences) if confidences else 0.0
                    details['ocr_confidence'] = f'{average_confidence:.2f}'
                    if average_confidence < 55:
                        return False, 'El escaneo no cumple con la calidad mínima aproximada de 300 ppp.', details
                except Exception:
                    pass

            # Validar campos obligatorios contra el texto OCR
            mismatches = []
            fields_to_check = {
                'codigo_documento': expected_data.get('codigo_documento', ''),
                'fecha_texto': expected_data.get('fecha_texto', ''),
                'nombre_estudiante': expected_data.get('nombre_estudiante', ''),
                'cedula_estudiante': expected_data.get('cedula_estudiante', ''),
                'carrera_nombre': expected_data.get('carrera_nombre', ''),
                'semestre_texto': expected_data.get('semestre_texto', ''),
                'tipo_practicas_nombre': expected_data.get('tipo_practicas_nombre', ''),
                'periodo': expected_data.get('periodo', ''),
                'email_institucional': expected_data.get('email_institucional', ''),
                'correo_personal': expected_data.get('correo_personal', ''),
                'celular': expected_data.get('celular', ''),
            }

            for field, expected_value in fields_to_check.items():
                expected_text = str(expected_value or '')
                expected_normalized = DocumentValidator._normalize_text(expected_text)
                if not expected_normalized:
                    continue

                if field in {'celular'}:
                    expected_digits = re.sub(r'\D', '', expected_text)
                    detected_digits = re.sub(r'\D', '', ocr_text)
                    if expected_digits and expected_digits not in detected_digits:
                        mismatches.append(field)
                    continue

                if field in {'email_institucional', 'correo_personal'}:
                    compact_expected = expected_normalized.replace(' ', '')
                    compact_text = normalized_text.replace(' ', '')
                    email_match = compact_expected in compact_text

                    if not email_match:
                        # OCR suele perder el punto o separar el correo en bloques;
                        # validar por partes reduce falsos rechazos sin relajar la firma.
                        email_parts = [part for part in re.split(r'[@._\-\s]+', expected_normalized) if part]
                        email_match = all(part in normalized_text for part in email_parts)

                    if not email_match:
                        mismatches.append(field)
                    continue

                if expected_normalized not in normalized_text:
                    mismatches.append(field)

            if mismatches:
                details['mismatches'] = ','.join(mismatches)
                return False, f"Manipulación detectada en: {', '.join(mismatches)}.", details

            # Validar firma: analizar solo la franja donde va la rúbrica manuscrita
            # y excluir el bloque de nombre/contacto para que no cuente como firma.
            grayscale = image.convert('L')
            width, height = grayscale.size
            y1 = int(height * 0.47)
            y2 = int(height * 0.60)
            x1 = int(width * 0.22)
            x2 = int(width * 0.70)
            signature_zone = grayscale.crop((x1, y1, x2, y2))

            if signature_zone.size[0] == 0 or signature_zone.size[1] == 0:
                return False, 'No se pudo analizar la zona de firma.', details

            # Ignorar el borde inferior donde normalmente aparece la línea de guiones.
            analyze_height = max(1, int(signature_zone.size[1] * 0.82))
            analyzed_zone = signature_zone.crop((0, 0, signature_zone.size[0], analyze_height))

            stats = ImageStat.Stat(analyzed_zone)
            average_brightness = stats.mean[0]
            ink_ratio = max(0.0, min(1.0, (255.0 - average_brightness) / 255.0))
            dark_threshold = 185
            row_width = analyzed_zone.size[0]
            occupied_rows = 0
            pixels = list(analyzed_zone.getdata())
            for row_index in range(analyzed_zone.size[1]):
                start = row_index * row_width
                end = start + row_width
                row_dark_pixels = sum(1 for pixel in pixels[start:end] if pixel < dark_threshold)
                if row_dark_pixels >= max(3, int(row_width * 0.03)):
                    occupied_rows += 1

            details['signature_ink_ratio'] = f'{ink_ratio:.4f}'
            details['signature_rows'] = str(occupied_rows)
            if ink_ratio < 0.012 or occupied_rows < 4:
                return False, 'El documento no tiene firma visible.', details

            return True, 'Documento en revisión', details

        except Exception as e:
            return False, f'Error al validar el PDF escaneado: {str(e)}', details

    @staticmethod
    def _normalize_text(value: str) -> str:
        """Normaliza texto para comparaciones OCR."""
        normalized = (value or '').lower()
        replacements = {
            'á': 'a',
            'é': 'e',
            'í': 'i',
            'ó': 'o',
            'ú': 'u',
            'ñ': 'n',
            'ü': 'u',
        }
        for source, target in replacements.items():
            normalized = normalized.replace(source, target)
        normalized = re.sub(r'[^a-z0-9@._\-\s]', ' ', normalized)
        normalized = re.sub(r'\s+', ' ', normalized).strip()
        return normalized
