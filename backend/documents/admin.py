"""
Django admin para documentos y perfiles
"""
from django.contrib import admin
from django.utils.html import format_html
from .models import Document, UserProfile, DocumentRepository, FormatTemplate


@admin.register(FormatTemplate)
class FormatTemplateAdmin(admin.ModelAdmin):
    """Admin para plantillas de formato"""

    list_display = ('nombre', 'tipo_documento', 'activa')
    list_filter = ('tipo_documento', 'activa')
    search_fields = ('nombre', 'descripcion')


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    """Admin para documentos cargados para validación"""
    
    list_display = ('usuario', 'plantilla_nombre', 'estado_badge', 'fecha_carga')
    list_filter = ('estado', 'fecha_carga')
    search_fields = ('usuario__username', 'plantilla_nombre')
    readonly_fields = ('usuario', 'fecha_carga', 'fecha_validacion')
    
    def estado_badge(self, obj):
        """Mostrar estado con color"""
        colores = {
            'pendiente': 'orange',
            'aprobado': 'green',
            'rechazado': 'red',
        }
        color = colores.get(obj.estado, 'gray')
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px;">{}</span>',
            color,
            obj.get_estado_display()
        )
    estado_badge.short_description = 'Estado'


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """Admin para perfiles de usuario ULEAM"""
    
    list_display = ('nombre_completo', 'cedula', 'email_institucional', 'rol_institucional', 'carrera', 'must_change_password')
    list_filter = ('rol_institucional', 'carrera', 'facultad', 'must_change_password', 'fecha_creacion')
    search_fields = ('nombre_completo', 'cedula', 'email_institucional')
    readonly_fields = ('usuario', 'fecha_creacion', 'fecha_actualizacion')
    
    fieldsets = (
        ('Usuario', {
            'fields': ('usuario',)
        }),
        ('Información Personal', {
            'fields': ('nombre_completo', 'cedula', 'email_institucional', 'rol_institucional')
        }),
        ('Académica', {
            'fields': ('carrera', 'facultad')
        }),
        ('Contacto', {
            'fields': ('celular', 'correo_personal')
        }),
        ('Seguridad', {
            'fields': ('must_change_password', 'temp_password_expires_at', 'password_changed_at')
        }),
        ('Timestamps', {
            'fields': ('fecha_creacion', 'fecha_actualizacion'),
            'classes': ('collapse',)
        }),
    )


@admin.register(DocumentRepository)
class DocumentRepositoryAdmin(admin.ModelAdmin):
    """Admin para repositorio institucional de documentos"""

    list_display = ('nombre_documento', 'usuario', 'tipo_documento', 'estado_badge', 'ruta_repositorio', 'fecha_subida')
    list_filter = ('estado_validacion', 'tipo_documento', 'fecha_subida')
    search_fields = ('usuario__username', 'nombre_documento', 'ruta_repositorio')
    readonly_fields = ('usuario', 'ruta_repositorio', 'fecha_subida', 'fecha_modificacion')
    
    fieldsets = (
        ('Información General', {
            'fields': ('usuario', 'nombre_documento', 'tipo_documento')
        }),
        ('Validación', {
            'fields': ('estado_validacion', 'errores_validacion', 'fecha_validacion')
        }),
        ('Datos Documentales', {
            'fields': ('firmas_detectadas', 'sellos_detectados', 'logo_detectado', 'fecha_detectada')
        }),
        ('Ubicación', {
            'fields': ('ruta_repositorio',)
        }),
        ('Timestamps', {
            'fields': ('fecha_subida', 'fecha_modificacion'),
            'classes': ('collapse',)
        }),
    )
    
    def estado_badge(self, obj):
        """Mostrar estado con color"""
        colores = {
            'pendiente': 'orange',
            'aprobado': 'green',
            'rechazado': 'red',
        }
        color = colores.get(obj.estado_validacion, 'gray')
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px;">{}</span>',
            color,
            obj.get_estado_validacion_display()
        )
    estado_badge.short_description = 'Estado'
