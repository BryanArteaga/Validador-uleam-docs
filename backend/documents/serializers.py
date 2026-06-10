"""
Serializers for documents app
"""
from rest_framework import serializers
from .models import Document, FormatTemplate, GeneratedDocument
from validators.document_validator import (
    DEFAULT_DOCUMENT_RULES,
    DOCUMENT_STATE_APPROVED,
    DOCUMENT_STATE_REJECTED,
)


class FormatGenerationSerializer(serializers.Serializer):
    FORMATO_CHOICES = [
        ('practicas', 'Solicitud de practicas pre profesionales'),
        ('vinculacion', 'Solicitud de vinculacion'),
        ('investigacion', 'Solicitud de investigacion'),
        ('rubrica', 'Rubrica del silabo'),
    ]

    CARRERA_CHOICES = [
        ('TI', 'Ingenieria en Tecnologia de la Informacion'),
        ('SOFT', 'Ingenieria en Software'),
        ('AGRONE', 'Agronegocios'),
        ('AGROPE', 'Ingenieria Agropecuaria'),
    ]

    formato = serializers.ChoiceField(choices=FORMATO_CHOICES)
    carrera = serializers.ChoiceField(choices=CARRERA_CHOICES)
    semestre = serializers.IntegerField(min_value=1, max_value=9)
    tipo_practicas = serializers.ChoiceField(choices=[('PPP1', 'PPP1'), ('PPP2', 'PPP2')], required=False)
    celular = serializers.CharField(max_length=15, required=False, allow_blank=True)
    correo_personal = serializers.EmailField(required=False, allow_blank=True)

    def validate(self, attrs):
        formato = attrs.get('formato')
        tipo_practicas = attrs.get('tipo_practicas')

        if formato == 'practicas' and not tipo_practicas:
            raise serializers.ValidationError({'tipo_practicas': 'Este campo es obligatorio para solicitud de practicas.'})

        if formato != 'practicas':
            attrs['tipo_practicas'] = 'PPP1'

        return attrs


class FormatTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = FormatTemplate
        fields = ['id', 'nombre', 'descripcion', 'tipo_documento', 'permitir_sin_ocr']


class PPPScannedUploadSerializer(serializers.Serializer):
    codigo_documento = serializers.CharField(max_length=50)
    pdf_escaneado = serializers.FileField()


class DocumentSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    plantilla_nombre = serializers.CharField(write_only=True, required=False)
    plantilla = serializers.CharField(source='plantilla_nombre', read_only=True)
    tipo_detectado = serializers.SerializerMethodField(read_only=True)
    archivo_url = serializers.SerializerMethodField(read_only=True)
    
    class Meta:
        model = Document
        fields = [
            'id', 'usuario', 'usuario_nombre', 'archivo', 'archivo_url', 'estado', 'plantilla', 
            'plantilla_nombre', 'plantilla_template', 'tiempo_validacion', 
            'razon_rechazo', 'diferencias', 'elemento_status', 'fecha_carga', 'fecha_validacion',
            'tipo_detectado'
        ]
        read_only_fields = ['id', 'fecha_carga', 'fecha_validacion', 'plantilla', 'plantilla_template', 'tipo_detectado', 'elemento_status', 'archivo_url']
    
    def get_tipo_detectado(self, obj):
        """Retorna el tipo de documento detectado (digital/escaneado/desconocido)"""
        # Si se detectó durante perform_create, está en _detected_type
        if hasattr(obj, '_detected_type'):
            return obj._detected_type
        return None
    
    def get_archivo_url(self, obj):
        """Retorna solo la ruta relativa del archivo (sin URL completa)"""
        if obj.archivo:
            return obj.archivo.name  # Retorna solo: documentos/2026/05/06/archivo.pdf
        return None
    
    def create(self, validated_data):
        plantilla_nombre = validated_data.pop('plantilla_nombre', None)
        if plantilla_nombre:
            try:
                template = FormatTemplate.objects.get(nombre=plantilla_nombre)
                validated_data['plantilla_template'] = template
                validated_data['plantilla_nombre'] = plantilla_nombre
            except FormatTemplate.DoesNotExist:
                validated_data['plantilla_nombre'] = plantilla_nombre
        
        return super().create(validated_data)


class PppReviewDocumentSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.get_full_name', read_only=True)
    usuario_email = serializers.CharField(source='usuario.email', read_only=True)
    email_institucional = serializers.SerializerMethodField()
    pdf_original_url = serializers.SerializerMethodField()
    pdf_escaneado_url = serializers.SerializerMethodField()

    class Meta:
        model = GeneratedDocument
        fields = [
            'id',
            'codigo',
            'usuario_nombre',
            'usuario_email',
            'email_institucional',
            'nombre_estudiante',
            'cedula_estudiante',
            'carrera',
            'semestre',
            'tipo_practicas',
            'periodo',
            'empresa',
            'supervisor',
            'celular',
            'correo_personal',
            'estado',
            'motivo_rechazo',
            'fecha_generacion',
            'fecha_escaneado',
            'fecha_revision',
            'pdf_original_url',
            'pdf_escaneado_url',
        ]

    def get_email_institucional(self, obj):
        perfil = getattr(obj.usuario, 'perfil_uleam', None)
        return getattr(perfil, 'email_institucional', '') or obj.usuario.email

    def get_pdf_original_url(self, obj):
        if obj.pdf_original:
            return obj.pdf_original.url
        return None

    def get_pdf_escaneado_url(self, obj):
        if obj.pdf_escaneado:
            return obj.pdf_escaneado.url
        return None


class PppReviewDecisionSerializer(serializers.Serializer):
    codigo_documento = serializers.CharField(max_length=50)
    accion = serializers.ChoiceField(choices=[('aprobar', 'Aprobar'), ('rechazar', 'Rechazar')])
    motivo_rechazo = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs.get('accion') == 'rechazar' and not attrs.get('motivo_rechazo', '').strip():
            raise serializers.ValidationError({'motivo_rechazo': 'El motivo de rechazo es obligatorio.'})
        return attrs


class DocumentValidationRequestSerializer(serializers.Serializer):
    """Payload de entrada para validación documental desacoplada."""

    tipo_documento = serializers.ChoiceField(choices=tuple((k, k) for k in DEFAULT_DOCUMENT_RULES.keys()))
    firmas_detectadas = serializers.IntegerField(min_value=0)
    sellos_detectados = serializers.IntegerField(min_value=0)
    logo_detectado = serializers.BooleanField(required=False, default=False)
    fecha_detectada = serializers.BooleanField(required=False, default=False)
    archivo_path = serializers.CharField(required=False, allow_blank=True)


class DocumentValidationResponseSerializer(serializers.Serializer):
    """Respuesta estándar del motor de validación documental."""

    estado = serializers.ChoiceField(choices=[DOCUMENT_STATE_APPROVED, DOCUMENT_STATE_REJECTED])
    errores = serializers.ListField(child=serializers.CharField(), default=list)


class DocumentRepositorySaveSerializer(serializers.Serializer):
    """Payload para guardar documento validado en repositorio"""

    nombre_documento = serializers.CharField(max_length=255)
    tipo_documento = serializers.ChoiceField(choices=[('memorando', 'Memorando'), ('horario_docente', 'Horario Docente'), ('calendario_actividades', 'Calendario Actividades')])
    estado_validacion = serializers.ChoiceField(choices=[('pendiente', 'Pendiente'), ('aprobado', 'Aprobado'), ('rechazado', 'Rechazado')])
    firmas_detectadas = serializers.IntegerField(min_value=0, default=0)
    sellos_detectados = serializers.IntegerField(min_value=0, default=0)
    logo_detectado = serializers.BooleanField(default=False)
    fecha_detectada = serializers.BooleanField(default=False)
    errores_validacion = serializers.ListField(child=serializers.CharField(), default=list)


class DocumentRepositoryListSerializer(serializers.Serializer):
    """Serializer para listar documentos del repositorio"""

    id = serializers.IntegerField()
    nombre_documento = serializers.CharField(max_length=255)
    tipo_documento = serializers.CharField(max_length=30)
    estado_validacion = serializers.CharField(max_length=20)
    ruta_repositorio = serializers.CharField(max_length=500)
    firmas_detectadas = serializers.IntegerField()
    sellos_detectados = serializers.IntegerField()
    logo_detectado = serializers.BooleanField()
    fecha_detectada = serializers.BooleanField()
    errores_validacion = serializers.ListField(child=serializers.CharField())
    fecha_subida = serializers.DateTimeField()
    fecha_validacion = serializers.DateTimeField(allow_null=True)


class DocumentRepositoryDetailSerializer(serializers.Serializer):
    """Serializer detallado para DocumentRepository"""

    id = serializers.IntegerField()
    usuario_id = serializers.IntegerField(source='usuario.id')
    usuario_nombre = serializers.CharField(source='usuario.get_full_name', default='')
    nombre_documento = serializers.CharField(max_length=255)
    tipo_documento = serializers.CharField(max_length=30)
    estado_validacion = serializers.CharField(max_length=20)
    ruta_repositorio = serializers.CharField(max_length=500)
    firmas_detectadas = serializers.IntegerField()
    sellos_detectados = serializers.IntegerField()
    logo_detectado = serializers.BooleanField()
    fecha_detectada = serializers.BooleanField()
    errores_validacion = serializers.ListField(child=serializers.CharField())
    fecha_subida = serializers.DateTimeField()
    fecha_validacion = serializers.DateTimeField(allow_null=True)
    fecha_modificacion = serializers.DateTimeField()

#JCVC
from rest_framework import serializers
from .models import Documento

class DocumentoSerializer(serializers.ModelSerializer):
    # Esto añade el nombre del archivo para mostrarlo en tu tabla del Dashboard
    nombre_archivo = serializers.SerializerMethodField()

    class Meta:
        model = Documento
        fields = ['id', 'user', 'tipo_documento', 'archivo', 'estado', 'fecha_subida', 'nombre_archivo']
        read_only_fields = ['user', 'estado', 'fecha_subida'] # Estos los asigna el sistema

    def get_nombre_archivo(self, obj):
        return obj.archivo.name.split('/')[-1]