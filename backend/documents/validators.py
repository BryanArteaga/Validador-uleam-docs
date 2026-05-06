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
