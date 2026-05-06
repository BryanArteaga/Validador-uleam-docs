"""
Views for documents app
"""
from rest_framework import viewsets
from rest_framework.permissions import AllowAny
from django.utils import timezone
from .models import Document
from .serializers import DocumentSerializer
from .validators import DocumentValidator
import os


class DocumentViewSet(viewsets.ModelViewSet):
    """ViewSet for document management"""
    queryset = Document.objects.all()
    serializer_class = DocumentSerializer
    permission_classes = [AllowAny]
    
    def perform_create(self, serializer):
        """Create document - use mock user if no user provided"""
        from django.contrib.auth.models import User
        
        # Use first user or create mock user
        user = User.objects.first()
        if not user:
            user, _ = User.objects.get_or_create(username='mockuser')
        
        # Save the document first
        document = serializer.save(usuario=user)
        
        # Validate the document
        self._validate_document(document)
    
    def _validate_document(self, document: Document):
        """Validate document and update status"""
        try:
            file_path = document.archivo.path
            
            if not os.path.exists(file_path):
                document.estado = 'rechazado'
                document.razon_rechazo = 'Archivo no encontrado'
                document.save()
                return
            
            # Determine file type and validate accordingly
            file_extension = os.path.splitext(file_path)[1].lower()
            
            if file_extension == '.pdf':
                is_valid, missing_elements, element_status = DocumentValidator.validate_pdf(file_path)
            elif file_extension in ['.jpg', '.jpeg', '.png', '.gif']:
                is_valid, missing_elements, element_status = DocumentValidator.validate_image(file_path)
            else:
                document.estado = 'rechazado'
                document.razon_rechazo = f'Formato no soportado: {file_extension}'
                document.save()
                return
            
            # Update document status
            if is_valid:
                document.estado = 'aprobado'
                document.razon_rechazo = ''
                document.diferencias = []
            else:
                document.estado = 'rechazado'
                document.razon_rechazo = DocumentValidator.get_validation_message(missing_elements)
                # Store detailed information about missing elements
                element_descriptions = {
                    'fecha': {
                        'requerido': 'Fecha del documento (ej: 25 de agosto de 2025)',
                        'problema': 'No se detectó una fecha válida en el documento'
                    },
                    'codigo': {
                        'requerido': 'Código del documento (ej: PAA-01-F-002)',
                        'problema': 'No se encontró el código oficial del documento'
                    },
                    'logo': {
                        'requerido': 'Logo de la Universidad ULEAM visible',
                        'problema': 'El logo de la universidad no fue detectado'
                    },
                    'firma': {
                        'requerido': 'Firma digital o manuscrita autorizada',
                        'problema': 'No se detectó una firma en el documento'
                    },
                    'contenido': {
                        'requerido': 'Contenido académico válido del documento',
                        'problema': 'El documento no tiene contenido válido o está corrompido'
                    },
                    'sello': {
                        'requerido': 'Sello oficial de la Universidad ULEAM',
                        'problema': 'No se detectó el sello oficial de la universidad'
                    }
                }
                
                document.diferencias = [
                    {
                        'elemento': elem,
                        'requerido': element_descriptions.get(elem, {}).get('requerido', f'{elem.capitalize()} es requerido'),
                        'actual': 'No encontrado',
                        'problema': element_descriptions.get(elem, {}).get('problema', f'{elem.capitalize()} no encontrado en el documento')
                    }
                    for elem in missing_elements
                ]
            
            document.fecha_validacion = timezone.now()
            document.save()
            
        except Exception as e:
            document.estado = 'rechazado'
            document.razon_rechazo = f'Error al validar: {str(e)}'
            document.save()
