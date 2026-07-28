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

from .models import Document, DocumentRepository, CATALOGO_ESTANDARES, SiteConfig, FormatTemplate, Eje, obtener_eje_estandar
from .serializers import (
    DocumentValidationRequestSerializer,
    DocumentValidationResponseSerializer,
    DocumentSerializer,
    DocumentRepositorySaveSerializer,
    DocumentRepositoryListSerializer,
    FormatTemplateSerializer,
    EjeSerializer,
)
from validators.document_validator import DocumentValidator as SimpleDocumentValidator
from validators.document_validator import DOCUMENT_STATE_REJECTED
from .validators import DocumentValidator
from .validators import get_cac_standards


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
                        document.plantilla_template = template
                    except FormatTemplate.DoesNotExist:
                        template = None
            else:
                try:
                    template = FormatTemplate.objects.first()
                except:
                    template = None
            
            if template:
                standard_id = document.plantilla_nombre or template.nombre
                template_data = {
                    'elementos_requeridos': template.elementos_requeridos,
                    'permitir_sin_ocr': template.permitir_sin_ocr,
                    'tipo_documento': template.tipo_documento,
                    'min_firmas': template.min_firmas,
                    'min_sellos': template.min_sellos,
                    'requiere_logo': template.requiere_logo,
                    'requiere_fecha': template.requiere_fecha,
                }
                if '__elementos_criticos__' in template.elementos_requeridos:
                    template_data['elementos_criticos'] = template.elementos_requeridos['__elementos_criticos__']
                if '__minimo_elementos__' in template.elementos_requeridos:
                    template_data['minimo_elementos'] = template.elementos_requeridos['__minimo_elementos__']
                
                is_valid, missing_elements, element_status = DocumentValidator.validate_with_template(
                    file_path,
                    template_data,
                    tipo_documento=standard_id
                )
            else:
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

            # Extract visual counts from element_status for diffs
            firmas_detectadas = element_status.get('firmas_detectadas', 0) if isinstance(element_status, dict) else 0
            sellos_detectados = element_status.get('sellos_detectados', 0) if isinstance(element_status, dict) else 0

            if is_valid:
                document.estado = 'aprobado'
                document.razon_rechazo = ''
                document.diferencias = []
                document.elemento_status = element_status
            else:
                document.estado = 'rechazado'
                document.razon_rechazo = DocumentValidator.get_validation_message(missing_elements)
                document.elemento_status = element_status

                std_id = standard_id or ''
                std_rules = {}
                try:
                    from documents.validators import get_cac_standards
                    std_rules = get_cac_standards().get(std_id, {})
                except Exception:
                    pass
                std_visual = std_rules.get('visual', {})
                min_firmas_required = std_visual.get('min_firmas', 0)
                min_sellos_required = std_visual.get('min_sellos', 0)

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
                        'problema': 'El logo de la universidad no fue detectado' + (
                            f' en página(s): {", ".join(map(str, element_status.get("paginas_sin_logo", [])))}'
                            if isinstance(element_status, dict) and element_status.get('paginas_sin_logo')
                            else ''
                        )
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
                    'firmas_faltantes': {
                        'requerido': f'Se requieren {min_firmas_required} firma(s)',
                        'problema': f'Solo se detectaron {firmas_detectadas} de {min_firmas_required} firmas requeridas'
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
                        import shutil
                        from pathlib import Path
                        from django.conf import settings

                        # 🔥 SOLUCIÓN: Priorizamos 'plantilla_nombre' porque 'tipo_documento' viene con el valor por defecto del modelo
                        tipo_doc = document.plantilla_nombre or document.tipo_documento or 'curriculo_syllabus'

                        elem = document.elemento_status or {}
                        firmas = int(elem.get('firmas_detectadas', elem.get('firmas', 0) or 0)) if isinstance(elem, dict) else 0
                        sellos = int(elem.get('sellos_detectados', elem.get('sellos', 0) or 0)) if isinstance(elem, dict) else 0
                        logo = bool(elem.get('logo_detectado', elem.get('logo', False))) if isinstance(elem, dict) else False
                        fecha = bool(elem.get('fecha_detectada', elem.get('fecha', False))) if isinstance(elem, dict) else False

                        # --- LÓGICA DE ALMACENAMIENTO configurada ---
                        eje_id, eje_nombre, estandar_nombre = obtener_eje_estandar(tipo_doc)
                        eje_carpeta = eje_nombre or tipo_doc.split('_', 1)[0] or 'general'
                        estandar_carpeta = estandar_nombre or tipo_doc.split('_', 1)[-1] or 'general'

                        # Ruta configurable desde SiteConfig
                        config = SiteConfig.get_config()
                        base_storage = config.storage_path
                        if not os.path.isabs(base_storage):
                            base_storage = os.path.join(settings.BASE_DIR, base_storage)
                        carpeta_destino = os.path.join(base_storage, eje_carpeta, estandar_carpeta)

                        if not os.path.exists(carpeta_destino):
                            os.makedirs(carpeta_destino, exist_ok=True)

                        nombre_limpio_archivo = Path(document.archivo.path).name
                        ruta_final_pc = os.path.join(carpeta_destino, nombre_limpio_archivo)

                        # Copiamos el archivo validado a su carpeta definitiva
                        if os.path.exists(document.archivo.path):
                            shutil.copy(document.archivo.path, ruta_final_pc)

                        # Ruta relativa al storage_path configurado (portable)
                        url_relativa_repositorio = os.path.join(eje_carpeta, estandar_carpeta, nombre_limpio_archivo).replace('\\', '/')
                        # ----------------------------------------------

                        DocumentRepository.objects.create(
                            usuario=document.usuario,
                            nombre_documento=nombre_limpio_archivo,
                            tipo_documento=tipo_doc,
                            estado_validacion='aprobado',
                            errores_validacion=[],
                            fecha_validacion=document.fecha_validacion,
                            firmas_detectadas=firmas,
                            sellos_detectados=sellos,
                            logo_detectado=logo,
                            fecha_detectada=fecha,
                            archivo_url=url_relativa_repositorio,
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
                archivo_url=data.get('archivo_url', ''),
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
            queryset = DocumentRepository.objects.filter(usuario=request.user, estado_validacion='aprobado').order_by('-fecha_subida')
            serializer = DocumentRepositoryListSerializer(queryset, many=True)
            return Response({'success': True, 'total': queryset.count(), 'documentos': serializer.data}, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.exception('Error listando documentos en repositorio: %s', str(exc))
            return Response({'success': False, 'message': 'Error listando documentos', 'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class RepositoryDeleteDocumentView(APIView):
    """Eliminar un documento del repositorio institucional."""

    permission_classes = [IsAuthenticated]

    def delete(self, request, document_id):
        try:
            # Try to parse as integer (database ID); if fails, it's a history-only ID
            try:
                doc_pk = int(document_id)
            except (ValueError, TypeError):
                # History-style ID (not in database) — nothing to delete from backend
                return Response({'success': True, 'message': 'Documento eliminado correctamente'}, status=status.HTTP_200_OK)

            repo_entry = DocumentRepository.objects.filter(id=doc_pk, usuario=request.user).first()
            if not repo_entry:
                return Response({'success': False, 'message': 'Documento no encontrado'}, status=status.HTTP_404_NOT_FOUND)

            # Delete the physical file if it exists
            if repo_entry.archivo_url:
                file_path = repo_entry.archivo_url
                if default_storage.exists(file_path):
                    default_storage.delete(file_path)

            repo_entry.delete()
            return Response({'success': True, 'message': 'Documento eliminado correctamente'}, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.exception('Error eliminando documento del repositorio: %s', str(exc))
            return Response({'success': False, 'message': 'Error al eliminar documento', 'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StandardsListView(APIView):
    """Retorna el catálogo de ejes y estándares, fusionando CAC hardcodeado + BD动态."""

    permission_classes = [AllowAny]

    def get(self, request):
        data = []

        # 1. Ejes del catálogo CAC hardcodeado
        cac_eje_ids = set()
        for eje_id, eje_nombre, estandares in CATALOGO_ESTANDARES:
            cac_eje_ids.add(eje_id)
            data.append({
                'eje_id': eje_id,
                'eje_nombre': eje_nombre,
                'estandares': [
                    {'id': est_id, 'nombre': est_nombre}
                    for est_id, est_nombre in estandares
                ],
            })

        # 2. Ejes de la BD que NO están en el catálogo CAC (custom)
        custom_ejes = Eje.objects.filter(activo=True).exclude(nombre__in=[
            eje_cat_nombre for _, eje_cat_nombre, _ in CATALOGO_ESTANDARES
        ])
        for eje in custom_ejes:
            formatos = FormatTemplate.objects.filter(eje=eje, activa=True, eliminado=False)
            data.append({
                'eje_id': f'custom_{eje.id}',
                'eje_nombre': eje.nombre,
                'estandares': [
                    {'id': fmt.nombre, 'nombre': fmt.nombre}
                    for fmt in formatos
                ],
            })

        return Response({'ejes': data})


GENERIC_FORMAT_DEFAULTS = {
    'fecha': ['fecha', 'date', 'fecha de', 'del', 'al', 'agosto', 'septiembre', 'enero', 'febrero', 'marzo', 'junio', 'julio', 'octubre', 'noviembre', 'diciembre'],
    'codigo': ['codigo', 'code', 'documento', 'doc', 'PAA', 'PGA', 'OCS', 'PAA-'],
    'logo': ['uleam', 'logo', 'universidad', 'escuela', 'universidad técnica', 'técnica del estado'],
    'firma': ['firma', 'signature', 'signed', 'firmado', 'rúbrica', 'licenciado', 'abogado', 'rector', 'vicerrector'],
    'sello': ['sello', 'seal', 'stamp', 'timbre', 'oficial', 'autenticidad'],
}


class FormatDefaultsView(APIView):
    """Retorna los defaults de elementos_requeridos para pre-llenar el formulario de formato."""

    permission_classes = [AllowAny]

    def get(self, request):
        eje_id = request.query_params.get('eje_id', '')
        eje_nombre = request.query_params.get('eje_nombre', '')

        for eje_cat_id, eje_cat_nombre, estandares in CATALOGO_ESTANDARES:
            if eje_cat_id == eje_id or eje_cat_nombre.lower() == eje_nombre.lower():
                merged = {}
                for est_id, _ in estandares:
                    rules = get_cac_standards().get(est_id, {})
                    for key, kws in rules.get('keywords', {}).items():
                        if key not in merged:
                            merged[key] = kws
                if merged:
                    return Response({'elementos_requeridos': merged, 'source': 'cac'})

        return Response({'elementos_requeridos': GENERIC_FORMAT_DEFAULTS, 'source': 'generic'})


class RepositoryFileServeView(APIView):
    """Sirve archivos del repositorio desde la ruta configurada en SiteConfig."""

    permission_classes = [IsAuthenticated]

    def get(self, request, document_id):
        try:
            doc = DocumentRepository.objects.filter(id=document_id, usuario=request.user).first()
            if not doc:
                return Response({'detail': 'Documento no encontrado'}, status=status.HTTP_404_NOT_FOUND)

            if not doc.archivo_url:
                return Response({'detail': 'Archivo no disponible'}, status=status.HTTP_404_NOT_FOUND)

            config = SiteConfig.get_config()
            base_storage = config.storage_path
            if not os.path.isabs(base_storage):
                base_storage = os.path.join(settings.BASE_DIR, base_storage)

            file_path = os.path.join(base_storage, doc.archivo_url)
            if not os.path.exists(file_path):
                return Response({'detail': 'Archivo no encontrado en disco'}, status=status.HTTP_404_NOT_FOUND)

            import mimetypes
            content_type, _ = mimetypes.guess_type(file_path)
            if not content_type:
                content_type = 'application/octet-stream'

            from django.http import FileResponse
            response = FileResponse(open(file_path, 'rb'), content_type=content_type)
            response['Content-Disposition'] = f'inline; filename="{doc.nombre_documento}"'
            return response
        except Exception as exc:
            logger.exception('Error sirviendo archivo del repositorio: %s', str(exc))
            return Response({'detail': 'Error al servir archivo'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class SiteConfigView(APIView):
    """GET/PUT de la configuración de almacenamiento (solo admin)."""

    permission_classes = [IsAuthenticated]

    def _is_admin(self, request):
        perfil = getattr(request.user, 'perfil_uleam', None)
        return perfil and perfil.rol_institucional == 'administrador'

    def get(self, request):
        if not self._is_admin(request):
            return Response({'detail': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)
        config = SiteConfig.get_config()
        return Response({
            'storage_path': config.storage_path,
            'updated_at': config.updated_at,
            'updated_by': config.updated_by.username if config.updated_by else None,
        })

    def put(self, request):
        if not self._is_admin(request):
            return Response({'detail': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)
        storage_path = request.data.get('storage_path', '').strip()
        if not storage_path:
            return Response({'detail': 'storage_path es requerido'}, status=status.HTTP_400_BAD_REQUEST)
        config = SiteConfig.get_config()
        config.storage_path = storage_path
        config.updated_by = request.user
        config.save()
        return Response({
            'storage_path': config.storage_path,
            'updated_at': config.updated_at,
            'updated_by': config.updated_by.username if config.updated_by else None,
        })


class FormatTemplateViewSet(viewsets.ModelViewSet):
    """ViewSet para gestión de plantillas de formato"""
    serializer_class = FormatTemplateSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = FormatTemplate.objects.filter(eliminado=False)
        eje = self.request.query_params.get('eje')
        if eje:
            qs = qs.filter(eje_id=eje)
        return qs

    def destroy(self, request, *args, **kwargs):
        """Soft delete: marcar como eliminado en vez de borrar de la BD"""
        instance = self.get_object()
        instance.eliminado = True
        instance.activa = False
        instance.save(update_fields=['eliminado', 'activa'])
        return Response(status=status.HTTP_204_NO_CONTENT)


class EjeViewSet(viewsets.ModelViewSet):
    """ViewSet para gestión de ejes temáticos"""
    serializer_class = EjeSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Eje.objects.filter(activo=True)

    def destroy(self, request, *args, **kwargs):
        """Soft delete: marcar como inactivo"""
        instance = self.get_object()
        if instance.formatos.filter(eliminado=False).exists():
            return Response(
                {'error': f'No se puede eliminar: {instance.formatos.filter(eliminado=False).count()} formato(s) usan este eje.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        instance.activo = False
        instance.save(update_fields=['activo'])
        return Response(status=status.HTTP_204_NO_CONTENT)