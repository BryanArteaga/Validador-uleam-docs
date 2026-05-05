"""
Serializers for documents app
"""
from rest_framework import serializers
from .models import Document


class DocumentSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.CharField(source='usuario.username', read_only=True)
    
    class Meta:
        model = Document
        fields = [
            'id', 'usuario', 'usuario_nombre', 'archivo', 'estado', 'plantilla',
            'tiempo_validacion', 'razon_rechazo', 'diferencias',
            'fecha_carga', 'fecha_validacion'
        ]
        read_only_fields = ['id', 'fecha_carga', 'fecha_validacion']
