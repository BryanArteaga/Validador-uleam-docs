"""
Views for documents app
"""
from datetime import date
from io import BytesIO
import logging
import os

from django.http import HttpResponse
from django.core.mail import send_mail
from django.core.files.storage import default_storage
from django.utils import timezone
from django.db import transaction
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth_utils import obtener_periodo_actual, extraer_cedula_de_email
from .models import Document, GeneratedDocument
from .models import Document, GeneratedDocument, DocumentRepository
from .serializers import (
    DocumentValidationRequestSerializer,
    DocumentValidationResponseSerializer,
    DocumentSerializer,
    FormatGenerationSerializer,
    PPPScannedUploadSerializer,
    PppReviewDecisionSerializer,
    PppReviewDocumentSerializer,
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
            # Get current user or mockuser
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

        # Prefer the authenticated user from the request when available
        user = None
        try:
            if hasattr(self, 'request') and getattr(self.request, 'user', None) and self.request.user.is_authenticated:
                user = self.request.user
        except Exception:
            user = None

        # Fallback to first user or create mock user when unauthenticated
        if not user:
            user = User.objects.first()
            if not user:
                user, _ = User.objects.get_or_create(username='mockuser')

        # Save the document first
        document = serializer.save(usuario=user)
        
        # Detect document type before validation
        document_type = DocumentValidator.detect_document_type(document.archivo.path)
        # Store detection result as a prefix in razon_rechazo temporarily
        document._detected_type = document_type
        
        # Validate the document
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
            
            # Get template for this document
            template = None
            if document.plantilla_template:
                template = document.plantilla_template
            elif document.plantilla_nombre:
                # Try to fetch template by name
                try:
                    template = FormatTemplate.objects.get(nombre=document.plantilla_nombre)
                    document.plantilla_template = template
                except FormatTemplate.DoesNotExist:
                    # Use default template if not found
                    try:
                        template = FormatTemplate.objects.first()
                    except FormatTemplate.DoesNotExist:
                        template = None
            else:
                # Fallback to first available template
                try:
                    template = FormatTemplate.objects.first()
                except:
                    template = None
            
            # If template found, use it; otherwise validate with default rules
            if template:
                template_data = {
                    'elementos_requeridos': template.elementos_requeridos,
                    'permitir_sin_ocr': template.permitir_sin_ocr
                }
                # Extraer elementos críticos y mínimo si existen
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
                # Fallback: use basic validation by file type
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
            
            # Update document status
            if is_valid:
                document.estado = 'aprobado'
                document.razon_rechazo = ''
                document.diferencias = []
                document.elemento_status = element_status  # Guardar qué elementos se encontraron
            else:
                document.estado = 'rechazado'
                document.razon_rechazo = DocumentValidator.get_validation_message(missing_elements)
                document.elemento_status = element_status  # Guardar status de elementos incluso en rechazo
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
                    },
                    'estudiante': {
                        'requerido': 'Nombre completo del estudiante solicitante',
                        'problema': 'No se detectó el nombre del estudiante en el documento'
                    },
                    'cedula': {
                        'requerido': 'Cédula de identidad del estudiante (ej: 1234567890)',
                        'problema': 'No se encontró la cédula del estudiante en el documento'
                    },
                    'firma': {
                        'requerido': 'Firma o rúbrica del estudiante solicitante',
                        'problema': 'No se detectó la firma del estudiante - ELEMENTO CRÍTICO'
                    },
                    'periodo': {
                        'requerido': 'Período académico (ej: 2026-1)',
                        'problema': 'No se encontró el período académico especificado'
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
            # --- Auto-save approved documents into institutional repository ---
            try:
                if document.estado == 'aprobado':
                    # Avoid duplicate entries for same user and filename
                    existing = DocumentRepository.objects.filter(usuario=document.usuario, nombre_documento=document.archivo.name).first()
                    if not existing:
                        # determine tipo_documento: prefer explicit plantilla_nombre (frontend-provided category)
                        detected = (document.plantilla_nombre or '')
                        # if plantilla_nombre not provided, fallback to detected type (digital/escaneado) or template metadata
                        if not detected:
                            detected = getattr(document, '_detected_type', '') or ''
                            if not detected and getattr(document, 'plantilla_template', None):
                                detected = getattr(document.plantilla_template, 'tipo_documento', '') or ''

                        # normalize detected to match choice keys (e.g., 'Calendario de Actividades' -> 'calendario_actividades')
                        detected_norm = str(detected).strip().lower().replace(' ', '_')
                        # remove any non-alphanumeric/underscore characters
                        import re
                        detected_norm = re.sub(r'[^a-z0-9_]', '', detected_norm)

                        allowed = set(dict(DocumentRepository.TIPO_DOCUMENTO_CHOICES).keys())
                        tipo_doc = detected_norm if detected_norm in allowed else 'memorando'

                        # try to extract signature/stamp/logo info from elemento_status
                        elem = document.elemento_status or {}
                        firmas = int(elem.get('firmas_detectadas', elem.get('firmas', 0) or 0)) if isinstance(elem, dict) else 0
                        sellos = int(elem.get('sellos_detectados', elem.get('sellos', 0) or 0)) if isinstance(elem, dict) else 0
                        logo = bool(elem.get('logo_detectado', elem.get('logo', False))) if isinstance(elem, dict) else False
                        fecha = bool(elem.get('fecha_detectada', elem.get('fecha', False))) if isinstance(elem, dict) else False

                        from pathlib import Path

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
                        )
            except Exception:
                # never break validation flow due to repository save issues
                logger.exception('Error guardando en DocumentRepository tras validacion')
            
        except Exception as e:
            document.estado = 'rechazado'
            document.razon_rechazo = f'Error al validar: {str(e)}'
            document.save()


class GenerateFormatPdfView(APIView):
    permission_classes = [IsAuthenticated]

    def _obtener_numero_secuencial(self, carrera: str, formato: str) -> int:
        """
        Obtiene el próximo número secuencial para un documento de una carrera y formato específicos.
        """
        from .generators import GeneradorSolicitudPracticas
        
        formato_codigo = GeneradorSolicitudPracticas.FORMATO_CODIGOS.get(formato, 'PPP')
        carrera_codigo = GeneradorSolicitudPracticas.CARRERA_CODIGOS.get(carrera, 'XX')
        facultad_codigo = GeneradorSolicitudPracticas.FACULTAD_CODIGO
        
        patron = f"{facultad_codigo}-{carrera_codigo}-{formato_codigo}-"
        
        ultimo = GeneratedDocument.objects.filter(
            codigo__startswith=patron
        ).order_by('-codigo').first()
        
        if not ultimo:
            return 1
        
        try:
            numero = int(ultimo.codigo.split('-')[-1])
            return numero + 1
        except (ValueError, IndexError):
            return 1

    def post(self, request):
        serializer = FormatGenerationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        user = request.user
        perfil = getattr(user, 'perfil_uleam', None)
        if not perfil:
            return Response({'detail': 'No se encontro perfil de usuario.'}, status=status.HTTP_400_BAD_REQUEST)

        formato = data.get('formato', 'practicas')
        nombre_completo = perfil.nombre_completo or f"{user.first_name} {user.last_name}".strip()
        email_institucional = getattr(perfil, 'email_institucional', '') or getattr(user, 'email', '')
        cedula = perfil.cedula or extraer_cedula_de_email(email_institucional)
        if not cedula:
            return Response({'detail': 'No se pudo obtener la cédula del perfil o del correo institucional.'}, status=status.HTTP_400_BAD_REQUEST)
        fecha_actual = date.today()

        try:
            from .generators import GeneradorSolicitudPracticas
        except Exception as e:
            return Response(
                {'detail': f'No se pudo cargar el generador PDF: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        if formato != 'practicas':
            return Response(
                {'detail': f'Formato "{formato}" no soportado aún.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        carrera = data['carrera']
        semestre = data['semestre']
        tipo_practicas = data.get('tipo_practicas', 'PPP1')
        formato = data.get('formato', 'practicas')

        # ===== OBTENER NÚMERO SECUENCIAL AUTOMÁTICAMENTE =====
        numero_secuencial = self._obtener_numero_secuencial(carrera, formato)
        # ===== FIN =====

        codigo = GeneradorSolicitudPracticas.generar_codigo_documento(carrera, numero_secuencial, formato)

        datos_pdf = {
            'nombre_estudiante': nombre_completo,
            'cedula_estudiante': cedula,
            'carrera': carrera,
            'semestre': semestre,
            'tipo_practicas': tipo_practicas,
            'periodo': obtener_periodo_actual(),
            'fecha': fecha_actual,
            'empresa': data.get('empresa', ''),
            'supervisor': data.get('supervisor', ''),
            'celular': data.get('celular', ''),
            'correo_personal': data.get('correo_personal', ''),
            'numero_secuencial': numero_secuencial,  # ===== PASAR AQUÍ =====
        }

        try:
            pdf_bytes = GeneradorSolicitudPracticas().generar(datos_pdf)
        except Exception as e:
            return Response(
                {'detail': f'Error generando PDF: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            documento = GeneratedDocument.objects.create(
                usuario=user,
                codigo=codigo,
                nombre_estudiante=nombre_completo,
                cedula_estudiante=cedula,
                carrera=carrera,
                facultad='FCTV',
                semestre=semestre,
                tipo_practicas=tipo_practicas,
                fecha=fecha_actual,
                periodo=obtener_periodo_actual(),
                empresa=data.get('empresa', ''),
                supervisor=data.get('supervisor', ''),
                celular=data.get('celular', ''),
                correo_personal=data.get('correo_personal', ''),
            )
            
            from django.core.files.base import ContentFile
            documento.pdf_original.save(
                f"{codigo}.pdf",
                ContentFile(pdf_bytes),
                save=True
            )
        except Exception as e:
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Error guardando documento generado: {str(e)}")

        filename = f"{codigo}.pdf"
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response['X-Documento-Codigo'] = codigo
        return response


class UploadScannedPppPdfView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = PPPScannedUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        codigo_documento = serializer.validated_data['codigo_documento']
        pdf_escaneado = serializer.validated_data['pdf_escaneado']

        logger.info(
            "Upload PPP recibido: user=%s codigo=%s archivo=%s tamano=%s",
            getattr(request.user, 'username', None),
            codigo_documento,
            getattr(pdf_escaneado, 'name', None),
            getattr(pdf_escaneado, 'size', None),
        )

        try:
            documento = GeneratedDocument.objects.get(codigo=codigo_documento, usuario=request.user)
        except GeneratedDocument.DoesNotExist:
            logger.warning(
                "Upload PPP sin documento generado: user=%s codigo=%s",
                getattr(request.user, 'username', None),
                codigo_documento,
            )
            return Response({'detail': 'No se encontró el documento generado para este código.'}, status=status.HTTP_404_NOT_FOUND)

        from django.core.files.base import ContentFile
        from tempfile import NamedTemporaryFile
        import os

        pdf_bytes = pdf_escaneado.read()
        with NamedTemporaryFile(suffix='.pdf', delete=False) as temp_file:
            temp_file.write(pdf_bytes)
            temp_path = temp_file.name

        try:
            from .generators import GeneradorSolicitudPracticas

            meses = {
                1: 'enero', 2: 'febrero', 3: 'marzo', 4: 'abril',
                5: 'mayo', 6: 'junio', 7: 'julio', 8: 'agosto',
                9: 'septiembre', 10: 'octubre', 11: 'noviembre', 12: 'diciembre'
            }
            fecha_texto = f"Manta, {documento.fecha.day} de {meses[documento.fecha.month]} de {documento.fecha.year}"
            semestre_texto = GeneradorSolicitudPracticas.SEMESTRE_TEXTO.get(documento.semestre, 'OCTAVO')
            carrera_nombre = GeneradorSolicitudPracticas.CARRERA_NOMBRES.get(documento.carrera, 'INGENIERÍA')
            tipo_practicas_nombre = GeneradorSolicitudPracticas.TIPO_PRACTICAS.get(documento.tipo_practicas, 'PRÁCTICAS PRE-PROFESIONALES')
            email_institucional = f"e{documento.cedula_estudiante}@live.uleam.edu.ec"

            expected_data = {
                'codigo_documento': documento.codigo,
                'fecha_texto': fecha_texto,
                'nombre_estudiante': documento.nombre_estudiante,
                'cedula_estudiante': documento.cedula_estudiante,
                'carrera_nombre': carrera_nombre,
                'semestre_texto': semestre_texto,
                'tipo_practicas_nombre': tipo_practicas_nombre,
                'periodo': documento.periodo,
                'email_institucional': email_institucional,
                'correo_personal': documento.correo_personal,
                'celular': documento.celular,
            }

            is_valid, reason, details = DocumentValidator.validate_ppp_scanned_document(temp_path, expected_data)
        finally:
            try:
                os.unlink(temp_path)
            except OSError:
                pass

        documento.pdf_escaneado.save(pdf_escaneado.name, ContentFile(pdf_bytes), save=False)
        documento.fecha_escaneado = timezone.now()
        documento.fecha_revision = timezone.now()

        if is_valid:
            documento.estado = 'en_revision'
            documento.motivo_rechazo = ''
            documento.save(update_fields=['pdf_escaneado', 'fecha_escaneado', 'fecha_revision', 'estado', 'motivo_rechazo'])

            logger.info(
                "Upload PPP validado: codigo=%s estado=%s archivo=%s",
                documento.codigo,
                documento.estado,
                getattr(pdf_escaneado, 'name', None),
            )

            return Response({
                'message': 'PDF recibido correctamente. Queda en revisión.',
                'codigo_documento': documento.codigo,
                'estado': documento.estado,
                'reason': reason,
            }, status=status.HTTP_200_OK)

        if 'Manipulación detectada' in reason:
            documento.estado = 'rechazado_alteracion'
        else:
            documento.estado = 'rechazado_calidad'
        documento.motivo_rechazo = reason
        documento.save(update_fields=['pdf_escaneado', 'fecha_escaneado', 'fecha_revision', 'estado', 'motivo_rechazo'])

        logger.info(
            "Upload PPP rechazado: codigo=%s estado=%s motivo=%s",
            documento.codigo,
            documento.estado,
            reason,
        )

        return Response({
            'message': reason,
            'codigo_documento': documento.codigo,
            'estado': documento.estado,
            'reason': reason,
            'details': details,
        }, status=status.HTTP_400_BAD_REQUEST)


class PppReviewQueueView(APIView):
    permission_classes = [IsAuthenticated]

    def _assert_reviewer(self, request):
        if not request.user.is_staff and not request.user.is_superuser:
            return Response({'detail': 'No tiene permisos para revisar documentos.'}, status=status.HTTP_403_FORBIDDEN)
        return None

    def _build_email_target(self, documento):
        perfil = getattr(documento.usuario, 'perfil_uleam', None)
        return getattr(perfil, 'email_institucional', '') or documento.usuario.email

    def _send_review_email(self, documento, action, reason=''):
        recipient = self._build_email_target(documento)
        if not recipient:
            return False

        if action == 'aprobar':
            subject = f'Formato PPP aprobado - {documento.codigo}'
            message = (
                f'Hola {documento.nombre_estudiante},\n\n'
                f'Tu formato PPP {documento.codigo} fue aprobado.\n\n'
                'Ya puedes continuar con el siguiente paso del proceso.\n\n'
                'Saludos.\n'
            )
        else:
            subject = f'Formato PPP rechazado - {documento.codigo}'
            message = (
                f'Hola {documento.nombre_estudiante},\n\n'
                f'Tu formato PPP {documento.codigo} fue rechazado.\n\n'
                f'Motivo: {reason}\n\n'
                'Debes corregir el documento y volver a presentarlo.\n\n'
                'Saludos.\n'
            )

        send_mail(
            subject,
            message,
            None,
            [recipient],
            fail_silently=False,
        )
        return True

    def get(self, request):
        permission_error = self._assert_reviewer(request)
        if permission_error:
            return permission_error

        documentos = (
            GeneratedDocument.objects
            .select_related('usuario', 'usuario__perfil_uleam')
            .filter(estado='en_revision')
            .order_by('-fecha_revision', '-fecha_generacion')
        )

        serializer = PppReviewDocumentSerializer(documentos, many=True)
        return Response({
            'items': serializer.data,
            'total': documentos.count(),
        }, status=status.HTTP_200_OK)

    def post(self, request):
        permission_error = self._assert_reviewer(request)
        if permission_error:
            return permission_error

        serializer = PppReviewDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        codigo_documento = serializer.validated_data['codigo_documento']
        accion = serializer.validated_data['accion']
        motivo_rechazo = serializer.validated_data.get('motivo_rechazo', '').strip()

        try:
            documento = GeneratedDocument.objects.select_related('usuario', 'usuario__perfil_uleam').get(codigo=codigo_documento)
        except GeneratedDocument.DoesNotExist:
            return Response({'detail': 'No se encontró el documento.'}, status=status.HTTP_404_NOT_FOUND)

        if documento.estado != 'en_revision':
            return Response({'detail': 'El documento ya fue revisado.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if accion == 'aprobar':
                documento.estado = 'aprobado'
                documento.motivo_rechazo = ''
                documento.fecha_revision = timezone.now()
                documento.save(update_fields=['estado', 'motivo_rechazo', 'fecha_revision'])
                self._send_review_email(documento, 'aprobar')
                return Response({
                    'message': 'Documento aprobado y notificación enviada.',
                    'codigo_documento': documento.codigo,
                    'estado': documento.estado,
                }, status=status.HTTP_200_OK)

            estado_rechazo = 'rechazado_alteracion' if any(keyword in motivo_rechazo.lower() for keyword in ['manipul', 'alter', 'firma']) else 'rechazado_calidad'
            documento.estado = estado_rechazo
            documento.motivo_rechazo = motivo_rechazo
            documento.fecha_revision = timezone.now()
            documento.save(update_fields=['estado', 'motivo_rechazo', 'fecha_revision'])
            self._send_review_email(documento, 'rechazar', motivo_rechazo)
            return Response({
                'message': 'Documento rechazado y notificación enviada.',
                'codigo_documento': documento.codigo,
                'estado': documento.estado,
                'motivo_rechazo': documento.motivo_rechazo,
            }, status=status.HTTP_200_OK)
        except Exception as exc:
            return Response({'detail': f'No se pudo completar la revisión: {str(exc)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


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

            # repo.save() generará la ruta_repositorio automáticamente si está vacía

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
        


#JCVC
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Documento

class SubirDocumentoView(APIView):
    def post(self, request):
        archivo_subido = request.FILES.get('file')
        tipo = request.data.get('tipo')
        
        # 1. Aquí se llamaría al validador (Integrante 2 y 3)
        # Por ahora simulamos que todo está bien:
        es_valido = True 
        
        if es_valido:
            # 2. Creamos el registro en la BD y Django lo guarda en la carpeta correcta
            nuevo_doc = Documento.objects.create(
                user=request.user,
                tipo_documento=tipo,
                archivo=archivo_subido,
                estado='Aprobado'
            )
            return Response({"mensaje": "Archivo guardado en el repositorio", "path": nuevo_doc.archivo.url})
        else:
            return Response({"error": "El documento no pasó la validación"}, status=400)
        
#JCVC
from rest_framework.viewsets import ModelViewSet
from .models import Documento
from .serializers import DocumentoSerializer
from rest_framework.permissions import IsAuthenticated
from rest_framework.authentication import TokenAuthentication


class DocumentoViewSet(ModelViewSet):
    queryset = Documento.objects.all()
    serializer_class = DocumentoSerializer
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        # Aquí asignamos automáticamente al usuario logueado (Juan Perez)
        serializer.save(user=self.request.user)

