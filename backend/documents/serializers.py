"""
Serializers for documents app
"""
from rest_framework import serializers
from .models import Document, FormatTemplate


class FormatTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = FormatTemplate
        fields = ['id', 'nombre', 'descripcion', 'tipo_documento', 'permitir_sin_ocr']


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
