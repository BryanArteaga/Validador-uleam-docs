"""
Django admin configuration
"""
from django.contrib import admin
from documents.models import Document, FormatTemplate


@admin.register(FormatTemplate)
class FormatTemplateAdmin(admin.ModelAdmin):
    list_display = ['nombre', 'tipo_documento', 'activa', 'fecha_modificacion']
    list_filter = ['tipo_documento', 'activa', 'fecha_modificacion']
    search_fields = ['nombre', 'descripcion']
    readonly_fields = ['fecha_creacion', 'fecha_modificacion']
    
    fieldsets = (
        ('Información', {
            'fields': ('nombre', 'descripcion', 'tipo_documento', 'activa')
        }),
        ('Configuración', {
            'fields': ('permitir_sin_ocr', 'elementos_requeridos')
        }),
        ('Timestamps', {
            'fields': ('fecha_creacion', 'fecha_modificacion'),
            'classes': ('collapse',)
        }),
    )


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ['usuario', 'archivo', 'estado', 'plantilla_nombre', 'fecha_carga']
    list_filter = ['estado', 'fecha_carga', 'plantilla_nombre']
    search_fields = ['usuario__username', 'archivo', 'plantilla_nombre']
    readonly_fields = ['fecha_carga', 'fecha_validacion', 'tiempo_validacion']
