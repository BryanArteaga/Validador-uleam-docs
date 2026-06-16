"""
Views for documents app
"""
import logging
import os

from django.core.files.storage import default_storage
from django.utils import timezone
from django.db import transaction
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Document, DocumentRepository, CATALOGO_ESTANDARES, TIPO_DOCUMENTO_CHOICES
from .serializers import (
    DocumentValidationRequestSerializer,
    DocumentValidationResponseSerializer,
    DocumentSerializer,
    DocumentRepositorySaveSerializer,
    DocumentRepositoryListSerializer,
)
from validators.document_validator import DocumentValidator as SimpleDocumentValidator
from validators.document_validator import DOCUMENT_STATE_REJECTED
from .validators import DocumentValidator


logger = logging.getLogger(__name__)


class DocumentViewSet(viewsets.ModelViewSet):
    """ViewSet for document management"""
    queryset = Document.objects.all()
    serializer_class = DocumentSerializer
    permission_classes = [AllowAny]
    
    @action(detail=False, methods=['delete'], permission_classes=[IsAuthenticated])
    def clear_history(self, request):
        """Delete all documents and repository entries for the current user"""
        try:
            from django.contrib.auth.models import User
            user = None
            if getattr(request, 'user', None) and request.user.is_authenticated:
                user = request.user
            if not user:
                user = User.objects.first()
            if not user:
                user, _ = User.objects.get_or_create(username='mockuser')

            def _delete_media_file(file_field):
                if file_field and getattr(file_field, 'name', ''):
                    try:
                        if default_storage.exists(file_field.name):
                            default_storage.delete(file_field.name)
                    except Exception:
                        logger.exception('No se pudo borrar archivo de media: %s', file_field.name)

            with transaction.atomic():
                documents = list(Document.objects.filter(usuario=user))
                repositories = list(DocumentRepository.objects.filter(usuario=user))

                for document in documents:
                    _delete_media_file(document.archivo)

                deleted_documents, _ = Document.objects.filter(usuario=user).delete()
                deleted_repositories, _ = DocumentRepository.objects.filter(usuario=user).delete()

            return Response(
                {
                    'message': 'Se eliminaron el historial y el repositorio institucional del usuario',
                    'deleted_documents': deleted_documents,
                    'deleted_repositories': deleted_repositories,
                    'deleted_total': deleted_documents + deleted_repositories,
                    'user': user.username,
                },
                status=status.HTTP_200_OK
            )
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    def perform_create(self, serializer):
        """Create document - use mock user if no user provided"""
        from django.contrib.auth.models import User

        user = None
        try:
            if hasattr(self, 'request') and getattr(self.request, 'user', None) and self.request.user.is_authenticated:
                user = self.request.user
        except Exception:
            user = None

        if not user:
            user = User.objects.first()
            if not user:
                user, _ = User.objects.get_or_create(username='mockuser')

        document = serializer.save(usuario=user)
        
        document_type = DocumentValidator.detect_document_type(document.archivo.path)
        document._detected_type = document_type
        
        self._validate_document(document)
    
    def _validate_document(self, document: Document):
        """Validate document using FormatTemplate rules"""
        try:
            from .models import FormatTemplate
            
            file_path = document.archivo.path
            
            if not os.path.exists(file_path):
                document.estado = 'rechazado'
                document.razon_rechazo = 'Archivo no encontrado'
                document.save()
                return
            
            template = None
            if document.plantilla_template:
                template = document.plantilla_template
            elif document.plantilla_nombre:
                try:
                    template = FormatTemplate.objects.get(nombre=document.plantilla_nombre)
                    document.plantilla_template = template
                except FormatTemplate.DoesNotExist:
                    try:
                        template = FormatTemplate.objects.first()
                    except FormatTemplate.DoesNotExist:
                        template = None
            else:
                try:
                    template = FormatTemplate.objects.first()
                except:
                    template = None
            
            if template:
                template_data = {
                    'elementos_requeridos': template.elementos_requeridos,
                    'permitir_sin_ocr': template.permitir_sin_ocr
                }
                if '__elementos_criticos__' in template.elementos_requeridos:
                    template_data['elementos_criticos'] = template.elementos_requeridos['__elementos_criticos__']
                if '__minimo_elementos__' in template.elementos_requeridos:
                    template_data['minimo_elementos'] = template.elementos_requeridos['__minimo_elementos__']
                
                is_valid, missing_elements, element_status = DocumentValidator.validate_with_template(
                    file_path,
                    template_data,
                    tipo_documento=(template.tipo_documento if template else None)
                )
            else:
                file_extension = os.path.splitext(file_path)[1].lower()
                
                if file_extension == '.pdf':
                    is_valid, missing_elements, element_status = DocumentValidator.validate_pdf(file_path, tipo_documento=(template.tipo_documento if template else None))
                elif file_extension in ['.jpg', '.jpeg', '.png', '.gif']:
                    is_valid, missing_elements, element_status = DocumentValidator.validate_image(file_path)
                else:
                    document.estado = 'rechazado'
                    document.razon_rechazo = f'Formato no soportado: {file_extension}'
                    document.save()
                    return
            
            # POST-VALIDACIÓN: verificar conteos contra template
            min_firmas_required = getattr(template, 'min_firmas', 0) if template else 0
            min_sellos_required = getattr(template, 'min_sellos', 0) if template else 0
            requiere_logo = getattr(template, 'requiere_logo', False) if template else False
            requiere_fecha = getattr(template, 'requiere_fecha', False) if template else False
            firmas_detectadas = 0
            sellos_detectados = 0
            logo_detectado = False
            fecha_detectada = False

            if template and isinstance(element_status, dict):
                firmas_detectadas = element_status.get('firmas_detectadas', 0)
                sellos_detectados = element_status.get('sellos_detectados', 0)
                logo_detectado = element_status.get('logo_detectado', False)
                fecha_detectada = element_status.get('fecha_detectada', False)

                if min_firmas_required > 0 and firmas_detectadas < min_firmas_required:
                    is_valid = False
                    m = 'firmas_insuficientes'
                    if m not in missing_elements:
                        missing_elements.append(m)

                if min_sellos_required > 0 and sellos_detectados < min_sellos_required:
                    is_valid = False
                    m = 'sellos_insuficientes'
                    if m not in missing_elements:
                        missing_elements.append(m)

                if requiere_logo and not logo_detectado:
                    is_valid = False
                    if 'logo' not in missing_elements:
                        missing_elements.append('logo')

                if requiere_fecha and not fecha_detectada:
                    is_valid = False
                    if 'fecha' not in missing_elements:
                        missing_elements.append('fecha')

            if is_valid:
                document.estado = 'aprobado'
                document.razon_rechazo = ''
                document.diferencias = []
                document.elemento_status = element_status
            else:
                document.estado = 'rechazado'
                document.razon_rechazo = DocumentValidator.get_validation_message(missing_elements)
                document.elemento_status = element_status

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
                    },
                    'estudiante': {
                        'requerido': 'Nombre completo del estudiante solicitante',
                        'problema': 'No se detectó el nombre del estudiante en el documento'
                    },
                    'cedula': {
                        'requerido': 'Cédula de identidad del estudiante (ej: 1234567890)',
                        'problema': 'No se encontró la cédula del estudiante en el documento'
                    },
                    'periodo': {
                        'requerido': 'Período académico (ej: 2026-1)',
                        'problema': 'No se encontró el período académico especificado'
                    },
                    'firmas_insuficientes': {
                        'requerido': f'Mínimo {min_firmas_required} firma(s) requerida(s)',
                        'problema': f'Se detectaron {firmas_detectadas} firma(s), se requieren {min_firmas_required}'
                    },
                    'sellos_insuficientes': {
                        'requerido': f'Mínimo {min_sellos_required} sello(s) requerido(s)',
                        'problema': f'Se detectaron {sellos_detectados} sello(s), se requieren {min_sellos_required}'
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
            
            try:
                if document.estado == 'aprobado':
                    existing = DocumentRepository.objects.filter(usuario=document.usuario, nombre_documento=document.archivo.name).first()
                    if not existing:
                        from pathlib import Path
                        from .models import TIPO_DOCUMENTO_CHOICES

                        allowed = set(dict(TIPO_DOCUMENTO_CHOICES).keys())
                        tipo_doc = document.tipo_documento if document.tipo_documento in allowed else 'curriculo_perfil_egreso'

                        elem = document.elemento_status or {}
                        firmas = int(elem.get('firmas_detectadas', elem.get('firmas', 0) or 0)) if isinstance(elem, dict) else 0
                        sellos = int(elem.get('sellos_detectados', elem.get('sellos', 0) or 0)) if isinstance(elem, dict) else 0
                        logo = bool(elem.get('logo_detectado', elem.get('logo', False))) if isinstance(elem, dict) else False
                        fecha = bool(elem.get('fecha_detectada', elem.get('fecha', False))) if isinstance(elem, dict) else False

                        DocumentRepository.objects.create(
                            usuario=document.usuario,
                            nombre_documento=Path(document.archivo.name).name,
                            tipo_documento=tipo_doc,
                            estado_validacion='aprobado',
                            errores_validacion=[],
                            fecha_validacion=document.fecha_validacion,
                            firmas_detectadas=firmas,
                            sellos_detectados=sellos,
                            logo_detectado=logo,
                            fecha_detectada=fecha,
                            archivo_url=document.archivo.name,
                        )
            except Exception:
                logger.exception('Error guardando en DocumentRepository tras validacion')
            
        except Exception as e:
            document.estado = 'rechazado'
            document.razon_rechazo = f'Error al validar: {str(e)}'
            document.save()


class ValidateDocumentView(APIView):
    """Endpoint simple para validar datos documentales extraídos (sin OCR)."""

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = DocumentValidationRequestSerializer(data=request.data)

        if not serializer.is_valid():
            logger.warning('Payload inválido para validate-document: %s', serializer.errors)
            return Response(
                {
                    'estado': DOCUMENT_STATE_REJECTED,
                    'errores': ['Payload inválido'],
                    'detalle': serializer.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            logger.debug('validate-document payload: %s', serializer.validated_data)
            validator = SimpleDocumentValidator()
            result = validator.validate_document(serializer.validated_data)

            response_serializer = DocumentValidationResponseSerializer(data=result)
            response_serializer.is_valid(raise_exception=True)

            return Response(response_serializer.data, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.exception('Error interno en validate-document: %s', str(exc))
            return Response(
                {
                    'estado': DOCUMENT_STATE_REJECTED,
                    'errores': ['Error interno de validación'],
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class RepositorySaveDocumentView(APIView):
    """Guardar metadata de documento validado en el repositorio institucional (simulado)."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = DocumentRepositorySaveSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'success': False, 'message': 'Payload inválido', 'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data

        try:
            repo = DocumentRepository.objects.create(
                usuario=request.user,
                nombre_documento=data.get('nombre_documento'),
                tipo_documento=data.get('tipo_documento'),
                estado_validacion=data.get('estado_validacion', 'pendiente'),
                firmas_detectadas=data.get('firmas_detectadas', 0),
                sellos_detectados=data.get('sellos_detectados', 0),
                logo_detectado=data.get('logo_detectado', False),
                fecha_detectada=data.get('fecha_detectada', False),
                errores_validacion=data.get('errores_validacion', []),
                fecha_validacion=timezone.now() if data.get('estado_validacion') and data.get('estado_validacion') != 'pendiente' else None,
            )

            return Response({'success': True, 'message': 'Documento guardado correctamente', 'ruta': repo.ruta_repositorio}, status=status.HTTP_201_CREATED)
        except Exception as exc:
            logger.exception('Error guardando documento en repositorio: %s', str(exc))
            return Response({'success': False, 'message': 'Error al guardar documento', 'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class RepositoryListDocumentsView(APIView):
    """Listar documentos del repositorio para el usuario autenticado."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            queryset = DocumentRepository.objects.filter(usuario=request.user).order_by('-fecha_subida')
            serializer = DocumentRepositoryListSerializer(queryset, many=True)
            return Response({'success': True, 'total': queryset.count(), 'documentos': serializer.data}, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.exception('Error listando documentos en repositorio: %s', str(exc))
            return Response({'success': False, 'message': 'Error listando documentos', 'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StandardsListView(APIView):
    """Retorna el catálogo de ejes y estándares del checklist CAC."""

    permission_classes = [AllowAny]

    def get(self, request):
        data = []
        for eje_id, eje_nombre, estandares in CATALOGO_ESTANDARES:
            data.append({
                'eje_id': eje_id,
                'eje_nombre': eje_nombre,
                'estandares': [
                    {'id': est_id, 'nombre': est_nombre}
                    for est_id, est_nombre in estandares
                ],
            })
        return Response({'ejes': data})
