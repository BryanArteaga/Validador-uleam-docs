"""
Document models
"""
from django.db import models
from django.contrib.auth.models import User


class FormatTemplate(models.Model):
    """Template que define qué elementos validar según el tipo de documento"""
    
    nombre = models.CharField(max_length=255, unique=True)  # Ej: "Calendario de Labores", "Horario del Docente"
    descripcion = models.TextField(blank=True)
    
    # Elementos a validar (JSON)
    elementos_requeridos = models.JSONField(
        default=dict,
        help_text="Keywords a buscar por elemento. Ej: {'fecha': ['fecha', 'date'], 'firma': ['firma', 'signed']}"
    )
    
    # Configuración de validación
    permitir_sin_ocr = models.BooleanField(
        default=True,
        help_text="Permitir validación sin OCR (para documentos digitales puros)"
    )
    tipo_documento = models.CharField(
        max_length=20,
        choices=[('digital', 'PDF Digital'), ('escaneado', 'PDF Escaneado'), ('ambos', 'Ambos')],
        default='ambos'
    )
    
    activa = models.BooleanField(default=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_modificacion = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Format Template'
        verbose_name_plural = 'Format Templates'
        ordering = ['-activa', 'nombre']
    
    def __str__(self):
        return f"{self.nombre} ({'Activo' if self.activa else 'Inactivo'})"


class Document(models.Model):
    """Document model for tracking uploads and validations."""
    
    ESTADO_CHOICES = [
        ('pendiente', 'Pendiente'),
        ('aprobado', 'Aprobado'),
        ('rechazado', 'Rechazado'),
    ]
    
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documentos')
    archivo = models.FileField(upload_to='documentos/%Y/%m/%d/')
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='pendiente')
    plantilla_nombre = models.CharField(max_length=255)  # Nombre del formato referido
    plantilla_template = models.ForeignKey(FormatTemplate, on_delete=models.SET_NULL, null=True, blank=True)
    tiempo_validacion = models.IntegerField(null=True, blank=True)  # en milisegundos
    razon_rechazo = models.TextField(blank=True)  # Razón del rechazo
    diferencias = models.JSONField(default=list, blank=True)  # Lista de diferencias encontradas
    elemento_status = models.JSONField(default=dict, blank=True)  # Detalle de qué elementos se encontraron
    
    fecha_carga = models.DateTimeField(auto_now_add=True)
    fecha_validacion = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        verbose_name = 'Document'
        verbose_name_plural = 'Documents'
        ordering = ['-fecha_carga']
    
    def __str__(self):
        return f"{self.usuario.username} - {self.archivo.name}"
