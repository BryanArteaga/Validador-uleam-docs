"""
Serializers for documents app
"""
from rest_framework import serializers
from .models import Document, FormatTemplate, TIPO_DOCUMENTO_CHOICES
from validators.document_validator import (
    DEFAULT_DOCUMENT_RULES,
    DOCUMENT_STATE_APPROVED,
    DOCUMENT_STATE_REJECTED,
)


class FormatTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = FormatTemplate
        fields = ['id', 'nombre', 'descripcion', 'tipo_documento', 'permitir_sin_ocr',
                  'min_firmas', 'min_sellos', 'requiere_logo', 'requiere_fecha',
                  'elementos_requeridos', 'activa']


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
            'tipo_detectado', 'resolucion_dpi'
        ]
        read_only_fields = ['id', 'fecha_carga', 'fecha_validacion', 'plantilla', 'plantilla_template', 'tipo_detectado', 'elemento_status', 'archivo_url']
    
    def get_tipo_detectado(self, obj):
        """Retorna el tipo de documento detectado (digital/escaneado/desconocido)"""
        if hasattr(obj, '_detected_type'):
            return obj._detected_type
        return None
    
    def get_archivo_url(self, obj):
        """Retorna solo la ruta relativa del archivo (sin URL completa)"""
        if obj.archivo:
            return obj.archivo.name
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
    tipo_documento = serializers.ChoiceField(choices=TIPO_DOCUMENTO_CHOICES)
    estado_validacion = serializers.ChoiceField(choices=[('pendiente', 'Pendiente'), ('aprobado', 'Aprobado'), ('rechazado', 'Rechazado')])
    firmas_detectadas = serializers.IntegerField(min_value=0, default=0)
    sellos_detectados = serializers.IntegerField(min_value=0, default=0)
    logo_detectado = serializers.BooleanField(default=False)
    fecha_detectada = serializers.BooleanField(default=False)
    errores_validacion = serializers.ListField(child=serializers.CharField(), default=list)
    archivo_url = serializers.CharField(max_length=500, required=False, allow_blank=True)


class DocumentRepositoryListSerializer(serializers.Serializer):
    """Serializer para listar documentos del repositorio"""

    id = serializers.IntegerField()
    nombre_documento = serializers.CharField(max_length=255)
    tipo_documento = serializers.CharField(max_length=60)
    estado_validacion = serializers.CharField(max_length=20)
    ruta_repositorio = serializers.CharField(max_length=500)
    firmas_detectadas = serializers.IntegerField()
    sellos_detectados = serializers.IntegerField()
    logo_detectado = serializers.BooleanField()
    fecha_detectada = serializers.BooleanField()
    errores_validacion = serializers.ListField(child=serializers.CharField())
    fecha_subida = serializers.DateTimeField()
    fecha_validacion = serializers.DateTimeField(allow_null=True)
    archivo_url = serializers.CharField(max_length=500, required=False, allow_blank=True)


class DocumentRepositoryDetailSerializer(serializers.Serializer):
    """Serializer detallado para DocumentRepository"""

    id = serializers.IntegerField()
    usuario_id = serializers.IntegerField(source='usuario.id')
    usuario_nombre = serializers.CharField(source='usuario.get_full_name', default='')
    nombre_documento = serializers.CharField(max_length=255)
    tipo_documento = serializers.CharField(max_length=60)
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
    archivo_url = serializers.CharField(max_length=500, required=False, allow_blank=True)
