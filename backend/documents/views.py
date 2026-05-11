"""
Views for documents app
"""
from datetime import date
from io import BytesIO
import os

from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth_utils import obtener_periodo_actual, extraer_cedula_de_email
from .models import Document, GeneratedDocument
from .serializers import DocumentSerializer, FormatGenerationSerializer
from .validators import DocumentValidator


class DocumentViewSet(viewsets.ModelViewSet):
    """ViewSet for document management"""
    queryset = Document.objects.all()
    serializer_class = DocumentSerializer
    permission_classes = [AllowAny]
    
    @action(detail=False, methods=['delete'])
    def clear_history(self, request):
        """Delete all documents from history"""
        try:
            # Get current user or mockuser
            from django.contrib.auth.models import User
            user = User.objects.first()
            if not user:
                user, _ = User.objects.get_or_create(username='mockuser')
            
            # Delete all documents for this user
            count, _ = Document.objects.filter(usuario=user).delete()
            
            return Response(
                {'message': f'Se eliminaron {count} documentos del historial', 'deleted_count': count},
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
        
        # Use first user or create mock user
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
                    template_data
                )
            else:
                # Fallback: use basic validation by file type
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
        return response