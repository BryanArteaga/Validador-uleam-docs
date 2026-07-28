"""
Document validators for ULEAM document validation
"""
import re
import os
import json
import unicodedata
from typing import Dict, List, Tuple, Optional
from PIL import Image, ImageStat
import difflib
import logging

logger = logging.getLogger(__name__)

try:
    from rapidocr_onnxruntime import RapidOCR
    _rapidocr_engine = RapidOCR()
    PYTESSERACT_AVAILABLE = True
except Exception:
    _rapidocr_engine = None
    PYTESSERACT_AVAILABLE = False
    print("WARNING: rapidocr-onnxruntime not available. OCR features will be limited.")


def _normalize_for_ocr(text: str) -> str:
    """Normalize text for OCR comparison: strip accents, lowercase, collapse spaces."""
    if not text:
        return ""
    text = text.lower()
    text = unicodedata.normalize('NFKD', text)
    text = text.encode('ascii', 'ignore').decode('ascii')
    text = re.sub(r'\s+', ' ', text).strip()
    return text

PDF2IMAGE_AVAILABLE = False

try:
    import fitz
    PYMUPDF_AVAILABLE = True
except ImportError:
    PYMUPDF_AVAILABLE = False
    print("WARNING: PyMuPDF not available. Digital PDF validation will be limited.")

def _pdf_to_images(pdf_bytes: bytes, dpi: int = 200, first_page: int = 0, last_page: int = -1):
    """Convert PDF bytes to a list of PIL Images using PyMuPDF (no external deps)."""
    if not PYMUPDF_AVAILABLE:
        return []
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        pages = []
        start = max(0, first_page - 1) if first_page > 0 else 0
        end = min(doc.page_count, last_page) if last_page > 0 else doc.page_count
        zoom = dpi / 72.0
        matrix = fitz.Matrix(zoom, zoom)
        for i in range(start, end):
            pix = doc[i].get_pixmap(matrix=matrix)
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            pages.append(img)
        doc.close()
        return pages
    except Exception:
        return []


def get_cac_standards() -> Dict:
    """Load CAC standards rules from JSON file (reads from disk each call)."""
    path = os.path.join(os.path.dirname(__file__), 'cac_standards.json')
    if os.path.exists(path):
        try:
            with open(path, 'r') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error loading CAC standards: {e}")
    return {}


CAC_STANDARDS = get_cac_standards()


# Generic keywords required for all document types (institutional format)
GENERIC_KEYWORDS = {
    'fecha': ['fecha', 'date', 'fecha de', 'del', 'al', 'agosto', 'septiembre', 'enero', 'febrero', 'marzo', 'junio', 'julio', 'octubre', 'noviembre', 'diciembre'],
    'codigo': ['codigo', 'code', 'documento', 'doc', 'PAA', 'PGA', 'OCS', 'PAA-'],
    'logo': ['uleam', 'logo', 'universidad', 'escuela', 'universidad técnica', 'técnica del estado'],
    'firma': ['firma', 'signature', 'signed', 'firmado', 'rúbrica', 'licenciado', 'abogado', 'rector', 'vicerrector'],
    'contenido': ['contenido', 'content', 'actividades', 'académico', 'asignatura', 'docente', 'estudiante', 'carrera'],
    'sello': ['sello', 'seal', 'stamp', 'timbre', 'oficial', 'autenticidad'],
}


class DocumentValidator:
    """Validates ULEAM documents for required elements"""

    CODE_PATTERN = r'[A-Z]{2,4}-\d{2}-[A-Z]-\d{3}'
    REQUIRED_ELEMENTS = dict(GENERIC_KEYWORDS)

    @staticmethod
    def validate_with_template(file_path: str, template_data: Optional[Dict] = None, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
        """
        Validar PDF con una plantilla específica.
        Ejecuta detección visual mejorada + reglas CAC + controles digitales.
        """
        elementos_requeridos = template_data.get('elementos_requeridos', DocumentValidator.REQUIRED_ELEMENTS) if template_data else DocumentValidator.REQUIRED_ELEMENTS
        permitir_sin_ocr = template_data.get('permitir_sin_ocr', True) if template_data else True
        elementos_criticos = template_data.get('elementos_criticos', []) if template_data else []
        minimo_elementos = template_data.get('minimo_elementos', max(2, len(elementos_requeridos) // 2)) if template_data else max(2, len(elementos_requeridos) // 2)

        # Load per-standard rules from CAC JSON if available
        standard_id = tipo_documento or ''
        standard_rules = get_cac_standards().get(standard_id, {})
        standard_keywords = standard_rules.get('keywords', {})
        standard_visual = standard_rules.get('visual', {})
        if standard_rules.get('elementos_criticos'):
            elementos_criticos = standard_rules['elementos_criticos']
        if standard_rules.get('minimo_elementos'):
            minimo_elementos = standard_rules['minimo_elementos']

        logger.info('[VALIDATION] INICIO | standard_id=%s | template_keys=%s | elementos_criticos=%s | minimo_elementos=%d | standard_keywords_keys=%s', standard_id, list(elementos_requeridos.keys()) if isinstance(elementos_requeridos, dict) else type(elementos_requeridos).__name__, elementos_criticos, minimo_elementos, list(standard_keywords.keys()))
        print(f'[VALIDATION-debug] INICIO std={standard_id} | template_keys={list(elementos_requeridos.keys()) if isinstance(elementos_requeridos, dict) else "NOT_DICT"} | criticos={elementos_criticos} | minimo={minimo_elementos} | cac_kw={list(standard_keywords.keys())} | visual={standard_visual}')

        # Fallback: usar valores del FormatTemplate cuando cac_standards.json no tiene reglas
        if template_data:
            if 'min_firmas' in template_data and not standard_visual.get('min_firmas'):
                standard_visual['min_firmas'] = template_data['min_firmas']
            if 'min_sellos' in template_data and not standard_visual.get('min_sellos'):
                standard_visual['min_sellos'] = template_data['min_sellos']
            if 'requiere_logo' in template_data and 'requiere_logo' not in standard_visual:
                standard_visual['requiere_logo'] = template_data['requiere_logo']
            if 'requiere_fecha' in template_data and 'requiere_fecha' not in standard_visual:
                standard_visual['requiere_fecha'] = template_data['requiere_fecha']

        try:
            if not PYMUPDF_AVAILABLE:
                return False, list(elementos_requeridos.keys()), {}

            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()

            if len(pdf_bytes) < 1000:
                return False, ['Archivo PDF muy pequeño o corrupto'], {}

            # Convert ALL pages for multi-page visual detection
            all_images = _pdf_to_images(pdf_bytes)
            if not all_images:
                return False, ['No se pudo procesar el PDF'], {}

            image = all_images[0]

            text = DocumentValidator._extract_text_from_image(image)
            text_lower = _normalize_for_ocr(text) if text else ""

            # Determine if PDF is digital (has extractable text via PyMuPDF)
            is_digital = False
            digital_info = {}
            if PYMUPDF_AVAILABLE:
                digital_info = DocumentValidator._extract_digital_pdf_info(file_path)
                is_digital = digital_info.get('has_text', False)

            # ── VISUAL DETECTION ──
            firmas_detectadas = DocumentValidator._detect_signatures(image)
            sellos_detectados = DocumentValidator._detect_stamps(image)
            logo_detectado = DocumentValidator._detect_logo(image)
            fecha_detectada = DocumentValidator._detect_date_in_text(text)
            javacom_detectado = DocumentValidator._detect_javacom_header(text)
            has_content = DocumentValidator._validate_document_structure(image)

            # Multi-page logo validation: check logo on every page when required
            faltantes_logo = 0
            paginas_sin_logo = []
            if standard_visual.get('requiere_logo', False):
                for i, page_img in enumerate(all_images):
                    if not DocumentValidator._detect_logo(page_img):
                        faltantes_logo += 1
                        paginas_sin_logo.append(i + 1)
                if faltantes_logo > 0:
                    logo_detectado = False

            # Detect signature zones via "(f)" markers across all pages
            # and detect digital signatures (typed names) near those zones
            firmas_zones = 0
            firmas_digitales = 0
            if PYMUPDF_AVAILABLE:
                try:
                    import fitz
                    fulldoc = fitz.open(file_path)
                    for p in range(fulldoc.page_count):
                        page = fulldoc[p]
                        page_text = page.get_text("text")
                        page_lower = page_text.lower()
                        f_count = len(re.findall(r'\(f\)', page_lower))
                        firmas_zones += f_count
                        if f_count > 0:
                            lines = page_text.split('\n')
                            for i, line in enumerate(lines):
                                if '(f)' in line.lower():
                                    for j in range(i + 1, min(i + 5, len(lines))):
                                        candidate = lines[j].strip()
                                        if not candidate:
                                            continue
                                        if re.match(r'^[_\-\s]+$', candidate):
                                            continue
                                        if any(label in candidate.lower()
                                               for label in ['docente', 'responsable', 'comisión',
                                                             'académica', 'autoridad', 'académico',
                                                             'cargo', 'firma', 'teléfono', 'correo',
                                                             'fecha', 'lunes', 'martes', 'miércoles',
                                                             'jueves', 'viernes', 'sábado', 'domingo',
                                                             'enero', 'febrero', 'marzo', 'abril',
                                                             'mayo', 'junio', 'julio', 'agosto',
                                                             'septiembre', 'octubre', 'noviembre',
                                                             'diciembre', 'historial', 'generado',
                                                             'pagina', 'página', 'elaborado',
                                                             'cédula', 'dirección', 'periodo',
                                                             'revisado', 'aprobado', 'validado',
                                                             'comité', 'comisión', 'elaboración',
                                                             'firma', 'entregado', 'recibido',
                                                             'sello', 'observacion', 'observación',
                                                             'nota', 'notas', 'sílabo', 'silabo',
                                                             'formato', 'código', 'codigo',
                                                             'control', 'versión', 'version',
                                                             'vigencia', 'registro', 'trayectoria',
                                                             'trayectoria']):
                                            continue
                                        # Any text that looks like a name (not a label, date, or metadata)
                                        if len(candidate) > 5 and candidate.isupper():
                                            firmas_digitales += 1
                                            break
                                        if len(candidate) > 5 and re.match(r'^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]', candidate):
                                            firmas_digitales += 1
                                            break
                                        if len(candidate) > 5 and candidate.count(' ') >= 1 and candidate[0].isupper():
                                            firmas_digitales += 1
                                            break
                    fulldoc.close()
                except Exception:
                    pass

            # Detect FirmaEC digital signature fields
            firmas_firmaec = DocumentValidator._detect_digital_signature_fields(file_path)
            if firmas_firmaec > firmas_detectadas:
                firmas_detectadas = firmas_firmaec

            element_status = {
                'firmas_detectadas': firmas_detectadas,
                'sellos_detectados': sellos_detectados,
                'firmas_zones': firmas_zones,
                'min_firmas': 0,
                'min_sellos': 0,
                'paginas_sin_logo': paginas_sin_logo,
                'logo_detectado': logo_detectado,
                'fecha_detectada': fecha_detectada,
                'javacom_detectado': javacom_detectado,
                'tipo_pdf': 'digital' if is_digital else 'escaneado',
            }

            # ── DIGITAL-SPECIFIC CHECKS ──
            font_issues = []
            margin_issues = []
            if is_digital and not standard_visual.get('ignorar_apa'):
                font_valid, font_issues = DocumentValidator._validate_font_spacing(digital_info)
                margin_valid, margin_issues = DocumentValidator._validate_margins_apa(digital_info.get('margins', {}))
                element_status['fuente_size_12'] = font_valid
                element_status['espaciado_1_5'] = 'espaciado' not in str(font_issues) if font_issues else True
                element_status['margenes_apa'] = margin_valid
            else:
                element_status['fuente_size_12'] = None
                element_status['espaciado_1_5'] = None
                element_status['margenes_apa'] = None

            # ── BUILD ALL ELEMENTS TO CHECK ──
            all_elements = dict(elementos_requeridos)
            # Remove internal keys
            all_elements = {k: v for k, v in all_elements.items() if not k.startswith('__')}
            # Add generic keywords (fecha, codigo, contenido, etc.) as fallback
            for key, kws in GENERIC_KEYWORDS.items():
                if key not in all_elements:
                    all_elements[key] = kws
            # Add standard-specific keywords
            for key, kws in standard_keywords.items():
                if key not in all_elements:
                    all_elements[key] = kws

            missing_elements = []
            for element, keywords in all_elements.items():
                if element in element_status:
                    continue
                found = False
                for kw in keywords:
                    kw_norm = _normalize_for_ocr(kw)
                    if kw_norm in text_lower:
                        found = True
                        break
                    words = re.findall(r"\w+", text_lower)
                    close = difflib.get_close_matches(kw_norm, words, n=1, cutoff=0.5)
                    if close:
                        found = True
                        break
                element_status[element] = found
                if not found:
                    missing_elements.append(element)

            # ── APPLY VISUAL RULES FROM STANDARD ──
            if standard_visual.get('requiere_fecha', False):
                if fecha_detectada:
                    element_status['fecha'] = True
                    missing_elements = [m for m in missing_elements if m != 'fecha']
                else:
                    element_status['fecha'] = False
                    if 'fecha' not in missing_elements:
                        missing_elements.append('fecha')
            else:
                element_status['fecha'] = True
                missing_elements = [m for m in missing_elements if m != 'fecha']

            # Signature requirement: use the standard's min_firmas.
            # (f) zones are only used for detection, not to set the requirement.
            firmas_required = standard_visual.get('min_firmas', 0)
            if firmas_required > 0 and firmas_detectadas < firmas_required:
                m = 'firmas_insuficientes'
                if m not in missing_elements:
                    missing_elements.append(m)
                element_status['firma'] = False
            else:
                element_status['firma'] = True

            min_sellos_required = standard_visual.get('min_sellos', 0)
            if min_sellos_required > 0 and sellos_detectados < min_sellos_required:
                m = 'sellos_insuficientes'
                if m not in missing_elements:
                    missing_elements.append(m)
                element_status['sello'] = False
            else:
                element_status['sello'] = True
                if 'sello' in missing_elements:
                    missing_elements = [m for m in missing_elements if m != 'sello']

            if standard_visual.get('requiere_logo', False):
                if logo_detectado:
                    element_status['logo'] = True
                    missing_elements = [m for m in missing_elements if m != 'logo']
                else:
                    element_status['logo'] = False
                    if 'logo' not in missing_elements:
                        missing_elements.append('logo')
            else:
                element_status['logo'] = True
                missing_elements = [m for m in missing_elements if m != 'logo']

            # Remove keyword-based 'firma' from missing when we already handled it via visual rules
            if 'firma' in missing_elements and element_status.get('firma', False):
                missing_elements = [m for m in missing_elements if m != 'firma']

            element_status['min_firmas'] = firmas_required
            element_status['min_sellos'] = min_sellos_required

            # ── ADD DIGITAL ISSUES ──
            for fi in font_issues:
                if fi not in missing_elements:
                    missing_elements.append(fi)
            for mi in margin_issues:
                if mi not in missing_elements:
                    missing_elements.append(mi)

            # ── BUILT-IN TYPE EXCEPTIONS ──
            if standard_id in ('memorando', 'horario_docente', 'calendario_actividades') and 'codigo' in missing_elements:
                missing_elements = [m for m in missing_elements if m != 'codigo']
                element_status['codigo'] = True

            # ── HARD VISUAL REQUIREMENTS ──
            for hard_fail in ('firmas_insuficientes', 'sellos_insuficientes'):
                if hard_fail in missing_elements:
                    return False, missing_elements, element_status
            if standard_visual.get('requiere_logo', False) and 'logo' in missing_elements:
                return False, missing_elements, element_status
            if standard_visual.get('requiere_fecha', False) and 'fecha' in missing_elements:
                return False, missing_elements, element_status

            # ── DECISION LOGIC ──
            missing_critical = [elem for elem in elementos_criticos if elem not in element_status or not element_status.get(elem)]
            if missing_critical:
                if standard_id in ('memorando', 'horario_docente') and 'codigo' in missing_critical:
                    missing_critical = [m for m in missing_critical if m != 'codigo']
                if missing_critical:
                    _crit_debug = {k: v for k, v in element_status.items() if k in elementos_criticos}
                    print(f'[VALIDATION-debug] RECHAZADO por criticos faltantes: {missing_critical} | critical_status={_crit_debug} | all_elements_keys={list(all_elements.keys())}')
                    return False, missing_elements, element_status

            elements_found = sum(1 for k, v in element_status.items() if v is True and k in all_elements)
            _status_summary = {k: ('T' if v is True else ('F' if v is False else f'??{type(v).__name__}:{v}')) for k, v in element_status.items() if k in all_elements}
            print(f'[VALIDATION-debug] std={standard_id} | text_len={len(text_lower)} | found={elements_found}/{len(all_elements)} | minimo={minimo_elementos} | status={_status_summary} | missing={missing_elements}')

            if len(text_lower) > 200:
                threshold = max(minimo_elementos, int(len(all_elements) * 0.7))
                print(f'[VALIDATION-debug] text>200: threshold={threshold} (minimo={minimo_elementos}, 70pct={int(len(all_elements) * 0.7)}) | found={elements_found}')
                if elements_found >= threshold:
                    return True, [], element_status
                return False, missing_elements, element_status

            if len(text_lower) > 50:
                print(f'[VALIDATION-debug] text>50: found={elements_found} >= minimo={minimo_elementos} ?')
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                return False, missing_elements, element_status

            if has_content:
                print(f'[VALIDATION-debug] has_content: found={elements_found} >= minimo={minimo_elementos} ?')
                if elements_found >= minimo_elementos:
                    return True, [], element_status
                return False, missing_elements, element_status

            print(f'[VALIDATION-debug] RECHAZADO: no content detected')
            return False, ['No se detectó contenido en el documento'], element_status

        except Exception as e:
            print(f"Error en validación con plantilla: {e}")
            return False, [f'Error al validar: {str(e)}'], {}

    @staticmethod
    def validate_pdf(file_path: str, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
        """
        Validate a PDF document for ULEAM requirements.
        Handles both digital PDFs and scanned PDFs.
        """
        try:
            if not PDF2IMAGE_AVAILABLE:
                return DocumentValidator._validate_pdf_fallback(file_path, tipo_documento)

            missing_elements = []
            element_status = {k: False for k in GENERIC_KEYWORDS}

            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()

            images = _pdf_to_images(pdf_bytes, first_page=1, last_page=1)
            if not images:
                return False, ['No se pudo procesar el PDF'], element_status

            image = images[0]
            text = DocumentValidator._extract_text_from_image(image)
            text_lower = _normalize_for_ocr(text)

            element_status['firmas_detectadas'] = DocumentValidator._detect_signatures(image)
            element_status['sellos_detectados'] = DocumentValidator._detect_stamps(image)
            element_status['logo_detectado'] = DocumentValidator._detect_logo(image)
            element_status['fecha_detectada'] = DocumentValidator._detect_date_in_text(text)
            element_status['javacom_detectado'] = DocumentValidator._detect_javacom_header(text)

            # Check if digital
            digital_info = {}
            if PYMUPDF_AVAILABLE:
                digital_info = DocumentValidator._extract_digital_pdf_info(file_path)
                is_digital = digital_info.get('has_text', False)
                element_status['tipo_pdf'] = 'digital' if is_digital else 'escaneado'
                if is_digital:
                    font_valid, font_issues = DocumentValidator._validate_font_spacing(digital_info)
                    margin_valid, margin_issues = DocumentValidator._validate_margins_apa(digital_info.get('margins', {}))
                    element_status['fuente_size_12'] = font_valid
                    element_status['espaciado_1_5'] = 'espaciado' not in str(font_issues) if font_issues else True
                    element_status['margenes_apa'] = margin_valid
                    for fi in font_issues:
                        missing_elements.append(fi)
                    for mi in (margin_issues or []):
                        missing_elements.append(mi)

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
                element_status[element] = found
                if not found:
                    missing_elements.append(element)

            if not text:
                DocumentValidator._validate_structure(image, element_status)
                missing_elements = [k for k, v in element_status.items() if not v]
                return len(missing_elements) == 0, missing_elements, element_status
            else:
                DocumentValidator._validate_structure(image, element_status)

            if not re.search(DocumentValidator.CODE_PATTERN, text):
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
        element_status = {k: False for k in GENERIC_KEYWORDS}
        element_status['contenido'] = True
        try:
            file_size = os.path.getsize(file_path)
            if file_size < 5000:
                element_status['contenido'] = False
            missing_elements = [k for k, v in element_status.items() if not v]
            if tipo_documento and tipo_documento in ('memorando', 'horario_docente') and 'codigo' in missing_elements:
                missing_elements = [m for m in missing_elements if m != 'codigo']
                element_status['codigo'] = True
            is_valid = len(missing_elements) == 0
            return is_valid, missing_elements, element_status
        except Exception:
            return False, ['Error al validar PDF'], element_status

    @staticmethod
    def validate_image(file_path: str, tipo_documento: Optional[str] = None) -> Tuple[bool, List[str], Dict[str, bool]]:
        try:
            if not os.path.exists(file_path):
                return False, ['Archivo no encontrado'], {}
            missing_elements = []
            element_status = {k: False for k in GENERIC_KEYWORDS}
            image = Image.open(file_path)
            text = DocumentValidator._extract_text_from_image(image)
            text_lower = _normalize_for_ocr(text)

            element_status['firmas_detectadas'] = DocumentValidator._detect_signatures(image)
            element_status['sellos_detectados'] = DocumentValidator._detect_stamps(image)
            element_status['logo_detectado'] = DocumentValidator._detect_logo(image)
            element_status['fecha_detectada'] = DocumentValidator._detect_date_in_text(text)
            element_status['javacom_detectado'] = DocumentValidator._detect_javacom_header(text)

            if not text:
                DocumentValidator._validate_structure(image, element_status)
                missing_elements = [k for k, v in element_status.items() if not v]
                return len(missing_elements) == 0, missing_elements, element_status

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
                element_status[element] = found
                if not found:
                    missing_elements.append(element)

            DocumentValidator._validate_structure(image, element_status)

            if not re.search(DocumentValidator.CODE_PATTERN, text):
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
        Detect signatures using CLAHE + connected component analysis.
        Looks for elongated dark ink clusters (aspect 4:1–12:1) in lower third.
        Filters out straight lines via perimeter/complexity check.
        Real handwritten signatures at 200 DPI are typically 30-80 px tall;
        printed text is ~16-20 px, so minimum height filters out body text.
        """
        try:
            import cv2
            import numpy as np

            width, height = image.size
            y_start = int(height * 0.65)
            roi = image.crop((0, y_start, width, height))
            rgb = np.array(roi.convert('RGB'))

            gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)

            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
            enhanced = clahe.apply(gray)

            _, thresh = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

            kernel = np.ones((3, 3), np.uint8)
            cleaned = cv2.morphologyEx(thresh, cv2.MORPH_OPEN, kernel)

            num_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(cleaned, connectivity=8)

            signature_count = 0
            roi_h, roi_w = roi.size[1], roi.size[0]
            for i in range(1, num_labels):
                x, y, w, h, area = stats[i]
                if area < 800:
                    continue
                if area > roi_w * roi_h * 0.3:
                    continue
                # Real signatures are tall (handwritten strokes); printed text is short
                if h < 20:
                    continue
                aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 0
                if aspect < 4.0 or aspect > 12.0:
                    continue

                # Complexity filter: a real signature has twists & turns,
                # so its contour perimeter is much larger than its convex hull.
                # Straight lines and simple shapes have a ratio close to 1.
                component_mask = (labels == i).astype(np.uint8) * 255
                contours, _ = cv2.findContours(component_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                if not contours:
                    continue
                cnt = contours[0]
                perimeter = cv2.arcLength(cnt, closed=True)
                hull = cv2.convexHull(cnt)
                hull_perimeter = cv2.arcLength(hull, closed=True)
                complexity = perimeter / hull_perimeter if hull_perimeter > 0 else 1.0

                # Real signatures have complexity > 1.6; printed text is usually < 1.5
                if complexity < 1.6:
                    continue

                signature_count += 1

            return min(signature_count, 5)
        except Exception:
            return 0

    @staticmethod
    def _detect_digital_signature_fields(file_path: str) -> int:
        """Detect FirmaEC digital signature fields via text markers."""
        if not PYMUPDF_AVAILABLE:
            return 0
        try:
            import fitz
            doc = fitz.open(file_path)
            full_text = ""
            for p in range(doc.page_count):
                full_text += doc[p].get_text("text")
            doc.close()
            text_lower = _normalize_for_ocr(full_text)
            if 'firmado electr' in text_lower or 'firmado electronicamente' in text_lower:
                return 1
            if 'validar' in text_lower and 'firmaec' in text_lower:
                return 1
            return 0
        except Exception:
            return 0

    @staticmethod
    def _detect_stamps(image: Image.Image) -> int:
        """
        Detect stamps/seals using HoughCircles + color analysis.
        Supports black, blue, and red stamps.
        """
        try:
            import cv2
            import numpy as np

            rgb = np.array(image.convert('RGB'))
            bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
            gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
            hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
            height, width = gray.shape

            blue_mask = cv2.inRange(hsv, (100, 50, 50), (130, 255, 255))
            red_mask1 = cv2.inRange(hsv, (0, 50, 50), (10, 255, 255))
            red_mask2 = cv2.inRange(hsv, (170, 50, 50), (180, 255, 255))
            red_mask = cv2.bitwise_or(red_mask1, red_mask2)
            color_mask = cv2.bitwise_or(blue_mask, red_mask)

            # --- Approach 1: Detect colored stamps via HoughCircles + color verification ---
            # Only circles with actual colored ink inside count as stamps
            gray_blur = cv2.medianBlur(gray, 7)
            circles = cv2.HoughCircles(
                gray_blur,
                cv2.HOUGH_GRADIENT,
                dp=1.5,
                minDist=200,
                param1=40,
                param2=70,
                minRadius=50,
                maxRadius=300
            )

            colored_stamps = 0
            if circles is not None:
                circles = np.round(circles[0, :]).astype(int)
                for cx, cy, r in circles:
                    # Stamps typically appear in the bottom 60% of the page
                    if cy < height * 0.4:
                        continue
                    circle_mask = np.zeros((height, width), dtype=np.uint8)
                    cv2.circle(circle_mask, (cx, cy), r, 255, -1)
                    circle_area = np.pi * r * r
                    color_inside = cv2.countNonZero(cv2.bitwise_and(color_mask, color_mask, mask=circle_mask))
                    if circle_area > 0 and color_inside / circle_area > 0.02:
                        colored_stamps += 1
                        if colored_stamps >= 3:
                            break

            if colored_stamps > 0:
                return min(colored_stamps, 3)

            # --- Approach 2: Color blob detection for non-circular colored stamps ---
            color_pixels = cv2.countNonZero(color_mask)
            color_ratio = color_pixels / (height * width) if height * width > 0 else 0
            if color_ratio > 0.005:
                kernel = np.ones((3, 3), np.uint8)
                color_mask_clean = cv2.morphologyEx(color_mask, cv2.MORPH_CLOSE, kernel)
                num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(color_mask_clean, connectivity=8)

                stamp_like = 0
                for i in range(1, num_labels):
                    x, y, w, h, area = stats[i]
                    if area < 500 or area > 50000:
                        continue
                    perimeter = 2 * (w + h)
                    circularity = (4 * np.pi * area) / (perimeter * perimeter) if perimeter > 0 else 0
                    aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 0
                    if circularity > 0.3 or (area > 2000 and aspect < 2.0):
                        stamp_like += 1
                        if stamp_like >= 3:
                            break

                if stamp_like > 0:
                    return min(stamp_like, 3)

            # --- Approach 3: Black stamp detection in bottom 30% via large circular blobs ---
            bottom_roi = gray[int(height * 0.7):, :]
            _, thresh_bottom = cv2.threshold(bottom_roi, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
            kernel = np.ones((3, 3), np.uint8)
            cleaned = cv2.morphologyEx(thresh_bottom, cv2.MORPH_CLOSE, kernel)
            num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(cleaned, connectivity=8)

            black_stamps = 0
            for i in range(1, num_labels):
                x, y, w, h, area = stats[i]
                if area < 2000 or area > 50000:
                    continue
                perimeter = 2 * (w + h)
                circularity = (4 * np.pi * area) / (perimeter * perimeter) if perimeter > 0 else 0
                aspect = max(w, h) / min(w, h) if min(w, h) > 0 else 0
                if circularity > 0.15 and aspect < 3.0:
                    black_stamps += 1
                    if black_stamps >= 3:
                        break

            if black_stamps > 0:
                return min(black_stamps, 3)

            # --- Approach 4: Fallback by color density (strong signals only) ---
            if color_ratio > 0.05:
                return 2
            if color_ratio > 0.02:
                return 1
            return 0
        except Exception:
            return 0

    @staticmethod
    def _detect_logo(image: Image.Image) -> bool:
        """Detect ULEAM logo via multi-scale template matching against the reference logo."""
        try:
            import cv2
            import numpy as np

            logo_path = os.path.join(os.path.dirname(__file__), '../static/logos/LOGO-ULEAM-HORIZONTAL.png')
            logo_path = os.path.normpath(logo_path)

            if os.path.exists(logo_path):
                ref = cv2.imread(logo_path, cv2.IMREAD_GRAYSCALE)
                if ref is not None:
                    width, height = image.size
                    search_h = int(height * 0.40)
                    search_area = image.crop((0, 0, width, search_h))
                    search_cv = cv2.cvtColor(np.array(search_area), cv2.COLOR_RGB2GRAY)

                    ref_h, ref_w = ref.shape
                    for scale in np.linspace(0.08, 0.30, 8):
                        scaled_w = int(ref_w * scale)
                        scaled_h = int(ref_h * scale)
                        if scaled_w < 50 or scaled_h < 20:
                            continue
                        if scaled_h > search_cv.shape[0] or scaled_w > search_cv.shape[1]:
                            continue
                        ref_scaled = cv2.resize(ref, (scaled_w, scaled_h), interpolation=cv2.INTER_AREA)
                        result = cv2.matchTemplate(search_cv, ref_scaled, cv2.TM_CCOEFF_NORMED)
                        _, max_val, _, _ = cv2.minMaxLoc(result)
                        if max_val > 0.45:
                            return True
        except Exception:
            pass
        return False

    @staticmethod
    def _detect_date_in_text(text: str) -> bool:
        if not text:
            return False
        text_lower = _normalize_for_ocr(text)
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
    def _detect_javacom_header(text: str) -> bool:
        """Detect 'javacom' text in document header (encabezado institucional)."""
        if not text:
            return False
        return 'javacom' in text.lower()

    @staticmethod
    def _extract_text_from_image(image: Image.Image) -> str:
        if not PYTESSERACT_AVAILABLE or _rapidocr_engine is None:
            return ""
        try:
            import numpy as np
            image = image.convert('RGB')
            img_array = np.array(image)
            result, _ = _rapidocr_engine(img_array)
            if result:
                return '\n'.join([line[1] for line in result])
            return ""
        except Exception as e:
            print(f"OCR error: {e}")
            return ""

    @staticmethod
    def _validate_structure(image: Image.Image, element_status: Dict[str, bool]) -> None:
        try:
            width, height = image.size
            if width < 400 or height < 400:
                element_status['contenido'] = False
                return
            grayscale = image.convert('L')
            stats = ImageStat.Stat(grayscale)
            brightness = stats.mean[0]
            if brightness > 240 or brightness < 20:
                element_status['contenido'] = False
            elif brightness > 200:
                element_status['contenido'] = False
            else:
                element_status['contenido'] = True
        except Exception:
            pass

    @staticmethod
    def _validate_document_structure(image: Image.Image) -> bool:
        try:
            width, height = image.size
            if width < 300 or height < 300:
                return False
            grayscale = image.convert('L')
            stats = ImageStat.Stat(grayscale)
            brightness = stats.mean[0]
            contrast = stats.stddev[0]
            if brightness > 240:
                return False
            if brightness < 15:
                return False
            if contrast < 10:
                return False
            if 60 < brightness < 230 and contrast > 15:
                return True
            return True
        except Exception:
            return True

    @staticmethod
    def get_validation_message(missing_elements: List[str]) -> str:
        element_names = {
            'fecha': 'Fecha del documento',
            'codigo': 'Código del documento (ej: PAA-01-F-002)',
            'logo': 'Logo de la Universidad ULEAM',
            'firma': 'Firma (digital o escrita)',
            'contenido': 'Contenido válido del documento',
            'sello': 'Sello oficial de la Universidad',
            'firmas_insuficientes': 'Número insuficiente de firmas',
            'sellos_insuficientes': 'Número insuficiente de sellos',
            'javacom': 'Encabezado institucional (javacom)',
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
        Detect whether a PDF is digital or scanned.
        Returns "digital", "escaneado", or "desconocido".
        """
        if PYMUPDF_AVAILABLE:
            info = DocumentValidator._extract_digital_pdf_info(file_path)
            if info.get('has_text'):
                return "digital"
            if info.get('error') and 'No se encontró texto' in info.get('error', ''):
                return "escaneado"

        if not PYMUPDF_AVAILABLE:
            return "desconocido"
        try:
            with open(file_path, 'rb') as f:
                pdf_bytes = f.read()
            images = _pdf_to_images(pdf_bytes, first_page=1, last_page=1)
            if not images:
                return "desconocido"
            image = images[0]
            text = DocumentValidator._extract_text_from_image(image)
            text = text.strip() if text else ""
            if len(text) > 50:
                word_count = len(text.split())
                if word_count > 10:
                    return "digital"
            return "escaneado"
        except Exception:
            return "desconocido"

    @staticmethod
    def _extract_digital_pdf_info(file_path: str) -> Dict:
        """
        Extract typography and layout info from digital PDFs using PyMuPDF.
        Returns font name, size, line spacing, margins, page dimensions.
        Returns {"has_text": False} for scanned PDFs.
        """
        if not PYMUPDF_AVAILABLE:
            return {"has_text": False, "error": "PyMuPDF no disponible"}

        try:
            doc = fitz.open(file_path)
            if not doc:
                return {"has_text": False, "error": "No se pudo abrir el PDF"}

            page = doc[0]
            rect = page.rect
            page_width = rect.width
            page_height = rect.height

            blocks = page.get_text("dict")["blocks"]

            fonts_info = []
            text_sizes = []

            for block in blocks:
                if "lines" not in block:
                    continue
                for line in block["lines"]:
                    for span in line["spans"]:
                        fonts_info.append({
                            "font": span["font"],
                            "size": span["size"],
                            "bbox": span["bbox"],
                            "text": span["text"][:60],
                        })
                        text_sizes.append(span["size"])

            if not text_sizes:
                doc.close()
                return {"has_text": False, "error": "No se encontró texto extraíble (PDF escaneado)"}

            first_block = None
            for block in blocks:
                if "lines" in block and block["lines"]:
                    first_block = block
                    break

            margins = {}
            if first_block:
                bbox = first_block["bbox"]
                margins = {
                    "top": bbox[1],
                    "bottom": page_height - bbox[3],
                    "left": bbox[0],
                    "right": page_width - bbox[2],
                }

            line_spacings = []
            for block in blocks:
                if "lines" not in block:
                    continue
                lines = block["lines"]
                for i in range(1, len(lines)):
                    spacing = lines[i]["bbox"][1] - lines[i-1]["bbox"][3]
                    if 0 < spacing < 50:
                        line_spacings.append(spacing)

            avg_line_spacing = sum(line_spacings) / len(line_spacings) if line_spacings else 0
            avg_font_size = sum(text_sizes) / len(text_sizes) if text_sizes else 0
            unique_fonts = list(set(f["font"] for f in fonts_info))

            doc.close()

            return {
                "fonts": unique_fonts,
                "avg_font_size": round(avg_font_size, 1),
                "line_spacing": round(avg_line_spacing, 1),
                "margins": margins,
                "page_size": {"width": round(page_width, 1), "height": round(page_height, 1)},
                "has_text": True,
            }
        except Exception as e:
            return {"has_text": False, "error": str(e)}

    @staticmethod
    def _validate_margins_apa(margins: Dict) -> Tuple[bool, List[str]]:
        """
        Validate APA 7th edition margins (1 inch = 72 pt on all sides).
        Returns (is_valid, list_of_issues).
        """
        if not margins:
            return False, ["No se pudieron calcular los márgenes"]

        apa = 72
        tolerance = 18

        issues = []
        for side in ('top', 'bottom', 'left', 'right'):
            value = margins.get(side, 0)
            if abs(value - apa) > tolerance:
                expected = f"{apa}pt (1 pulgada)"
                issues.append(f"Margen {side}: {value:.0f}pt (esperado {expected})")

        if issues:
            return False, issues
        return True, []

    @staticmethod
    def _validate_font_spacing(info: Dict) -> Tuple[bool, List[str]]:
        """
        Validate font size (12pt) and line spacing (1.5).
        Returns (is_valid, list_of_issues).
        """
        issues = []

        if not info.get('has_text'):
            return False, ["PDF escaneado — no se puede validar fuente"]

        avg_size = info.get('avg_font_size', 0)
        if avg_size > 0 and abs(avg_size - 12) > 2.5:
            issues.append(f"Tamaño de fuente promedio: {avg_size}pt (esperado: 12pt)")

        line_spacing = info.get('line_spacing', 0)
        expected = 12 * 0.5
        if line_spacing > 0 and abs(line_spacing - expected) > 4:
            issues.append(f"Espaciado entre líneas: {line_spacing:.1f}pt (esperado ~{expected:.1f}pt para interlineado 1.5)")

        if issues:
            return False, issues
        return True, []


