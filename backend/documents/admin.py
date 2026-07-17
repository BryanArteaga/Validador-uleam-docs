"""
Django admin para documentos y perfiles
"""
from django.contrib import admin
from django.utils.html import format_html
from .models import Document, UserProfile, DocumentRepository, FormatTemplate, SiteConfig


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
    
    list_display = ('nombre_completo', 'rol_institucional', 'permisos_badge', 'must_change_password')
    list_filter = ('rol_institucional', 'puede_validar', 'puede_repositorio', 'puede_dashboard_visual', 'puede_gestionar_usuarios', 'must_change_password', 'fecha_creacion')
    search_fields = ('nombre_completo', 'cedula')
    readonly_fields = ('usuario', 'fecha_creacion', 'fecha_actualizacion')
    
    fieldsets = (
        ('Usuario', {
            'fields': ('usuario',)
        }),
        ('Información Personal', {
            'fields': ('nombre_completo', 'cedula', 'rol_institucional')
        }),
        ('Académica', {
            'fields': ('facultad',)
        }),
        ('Contacto', {
            'fields': ('correo_personal',)
        }),
        ('Permisos', {
            'fields': ('puede_validar', 'puede_repositorio', 'puede_dashboard_visual', 'puede_gestionar_usuarios'),
            'description': 'Permisos individuales del usuario. Se configuran automáticamente al asignar un rol.'
        }),
        ('Seguridad', {
            'fields': ('must_change_password', 'temp_password_expires_at')
        }),
        ('Timestamps', {
            'fields': ('fecha_creacion', 'fecha_actualizacion'),
            'classes': ('collapse',)
        }),
    )
    
    def permisos_badge(self, obj):
        """Mostrar resumen de permisos activos"""
        activos = []
        if obj.puede_validar:
            activos.append('Validar')
        if obj.puede_repositorio:
            activos.append('Repositorio')
        if obj.puede_dashboard_visual:
            activos.append('Dashboard')
        if obj.puede_gestionar_usuarios:
            activos.append('Gestión')
        if not activos:
            return format_html('<span style="color: gray;">Sin permisos</span>')
        return format_html('<span style="color: green;">{}</span>', ', '.join(activos))
    permisos_badge.short_description = 'Permisos'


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


@admin.register(SiteConfig)
class SiteConfigAdmin(admin.ModelAdmin):
    list_display = ('storage_path', 'updated_by', 'updated_at')
    readonly_fields = ('updated_at',)

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
