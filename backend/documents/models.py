"""
Document models
"""
from django.db import models
from django.contrib.auth.models import User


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
    plantilla = models.CharField(max_length=255)  # Nombre del formato (PDF de Grado, etc)
    tiempo_validacion = models.IntegerField(null=True, blank=True)  # en milisegundos
    razon_rechazo = models.TextField(blank=True)  # Razón del rechazo
    diferencias = models.JSONField(default=list, blank=True)  # Lista de diferencias encontradas
    
    fecha_carga = models.DateTimeField(auto_now_add=True)
    fecha_validacion = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        verbose_name = 'Document'
        verbose_name_plural = 'Documents'
        ordering = ['-fecha_carga']
    
    def __str__(self):
        return f"{self.usuario.username} - {self.archivo.name}"
