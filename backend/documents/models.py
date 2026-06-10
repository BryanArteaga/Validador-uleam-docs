"""
Document models
"""
from django.db import models
from django.contrib.auth.models import User

# Tipos de documento utilizados en la aplicación y en el repositorio institucional
TIPO_DOCUMENTO_CHOICES = [
    ('memorando', 'Memorando'),
    ('horario_docente', 'Horario Docente'),
    ('calendario_actividades', 'Calendario Actividades'),
]

ROL_CHOICES = [
    ('estudiante', 'Estudiante'),
    ('docente', 'Docente'),
    ('calidad', 'Aseguramiento de Calidad'),
]

class FormatTemplate(models.Model):
    """Template que define qué elementos validar según el tipo de documento"""
    
    nombre = models.CharField(max_length=255, unique=True)
    descripcion = models.TextField(blank=True)
    
    elementos_requeridos = models.JSONField(
        default=dict,
        help_text="Keywords a buscar por elemento"
    )
    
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
    tipo_documento = models.CharField(
        max_length=30,
        choices=TIPO_DOCUMENTO_CHOICES,
        default='memorando',
        help_text='Categoría del documento (para compatibilidad con el repositorio institucional)'
    )
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='pendiente')
    plantilla_nombre = models.CharField(max_length=255)
    plantilla_template = models.ForeignKey(FormatTemplate, on_delete=models.SET_NULL, null=True, blank=True)
    tiempo_validacion = models.IntegerField(null=True, blank=True)
    razon_rechazo = models.TextField(blank=True)
    diferencias = models.JSONField(default=list, blank=True)
    elemento_status = models.JSONField(default=dict, blank=True)
    
    fecha_carga = models.DateTimeField(auto_now_add=True)
    fecha_validacion = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        verbose_name = 'Document'
        verbose_name_plural = 'Documents'
        ordering = ['-fecha_carga']
    
    def __str__(self):
        return f"{self.usuario.username} - {self.archivo.name}"


# ===== NUEVOS MODELOS PARA PPP =====

class UserProfile(models.Model):
    """Perfil de usuario estudiante con datos ULEAM"""
    
    CARRERA_CHOICES = [
        ('TI', 'Ingeniería en Tecnología de la Información'),
        ('AGRONE', 'Agronegocios'),
        ('AGROPE', 'Ingeniería Agropecuaria'),
    ]
    
    FACULTAD_CHOICES = [
        ('FCVT', 'Facultad Ciencias Vida y Tecnologías'),
    ]
    
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name='perfil_uleam')
    nombre_completo = models.CharField(max_length=255)
    cedula = models.CharField(max_length=20, unique=True, null=True, blank=True)  # Ej: 1351156755
    email_institucional = models.EmailField(unique=True)  # Ej: e1351156755@live.uleam.edu.ec
    rol_institucional = models.CharField(max_length=20, choices=ROL_CHOICES, default='estudiante')
    carrera = models.CharField(max_length=20, choices=CARRERA_CHOICES, blank=True, default='')
    facultad = models.CharField(max_length=20, choices=FACULTAD_CHOICES, default='FCVT')
    
    # Datos de contacto adicionales
    celular = models.CharField(max_length=15, blank=True)
    correo_personal = models.EmailField(blank=True)
    must_change_password = models.BooleanField(default=True)
    temp_password_expires_at = models.DateTimeField(null=True, blank=True)
    password_changed_at = models.DateTimeField(null=True, blank=True)
    last_resend_password_at = models.DateTimeField(null=True, blank=True)
    
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'User Profile ULEAM'
        verbose_name_plural = 'User Profiles ULEAM'
        ordering = ['-fecha_creacion']
    
    def __str__(self):
        return f"{self.nombre_completo} ({self.cedula})"


class GeneratedDocument(models.Model):
    """Documentos generados para firmar (Prácticas Preprofesionales)"""
    
    ESTADO_CHOICES = [
        ('pendiente_firma', 'Pendiente Firma'),
        ('en_revision', 'En Revisión'),
        ('aprobado', 'Aprobado'),
        ('rechazado_alteracion', 'Rechazado - Alteración'),
        ('rechazado_calidad', 'Rechazado - Calidad'),
    ]
    
    TIPO_PRACTICAS_CHOICES = [
        ('PPP1', 'Prácticas Pre-profesionales 1'),
        ('PPP2', 'Prácticas Pre-profesionales 2'),
    ]
    
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documentos_generados')
    codigo = models.CharField(max_length=50, unique=True)  # Ej: FCVT-TI-PPP-001
    
    # Datos pre-llenados
    nombre_estudiante = models.CharField(max_length=255)
    cedula_estudiante = models.CharField(max_length=20)
    carrera = models.CharField(max_length=20)
    facultad = models.CharField(max_length=20, default='FCVT')
    
    # Semestre y tipo de práctica
    semestre = models.IntegerField(choices=[(i, str(i)) for i in range(1, 10)])
    tipo_practicas = models.CharField(max_length=10, choices=TIPO_PRACTICAS_CHOICES)
    
    # Datos del documento
    fecha = models.DateField()
    periodo = models.CharField(max_length=10)  # Ej: 2026-1
    empresa = models.CharField(max_length=255, blank=True)
    supervisor = models.CharField(max_length=255, blank=True)
    
    # Contacto del estudiante
    celular = models.CharField(max_length=15, blank=True)
    correo_personal = models.EmailField(blank=True)
    
    # Archivos
    pdf_original = models.FileField(upload_to='ppp/originales/%Y/%m/%d/')
    pdf_escaneado = models.FileField(upload_to='ppp/escaneados/%Y/%m/%d/', null=True, blank=True)
    
    # Estado
    estado = models.CharField(max_length=30, choices=ESTADO_CHOICES, default='pendiente_firma')
    motivo_rechazo = models.TextField(blank=True)
    
    fecha_generacion = models.DateTimeField(auto_now_add=True)
    fecha_escaneado = models.DateTimeField(null=True, blank=True)
    fecha_revision = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        verbose_name = 'Generated Document PPP'
        verbose_name_plural = 'Generated Documents PPP'
        ordering = ['-fecha_generacion']
    
    def __str__(self):
        return f"{self.codigo} - {self.nombre_estudiante}"


class DocumentComparison(models.Model):
    """Comparación entre PDF original y escaneado"""
    
    RESULTADO_CHOICES = [
        ('sin_cambios', 'Sin Cambios'),
        ('alteracion_detectada', 'Alteración Detectada'),
        ('error_ocr', 'Error OCR'),
    ]
    
    documento_generado = models.OneToOneField(GeneratedDocument, on_delete=models.CASCADE, related_name='comparacion')
    
    # OCR extraído
    ocr_original = models.TextField()
    ocr_escaneado = models.TextField()
    
    # Resultados
    resultado = models.CharField(max_length=30, choices=RESULTADO_CHOICES)
    similaridad_porcentaje = models.FloatField()  # 0-100
    cambios_detectados = models.JSONField(default=dict)  # {campo: {original: ..., actual: ...}}
    
    fecha_comparacion = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        verbose_name = 'Document Comparison'
        verbose_name_plural = 'Document Comparisons'
    
    def __str__(self):
        return f"Comparación {self.documento_generado.codigo} - {self.resultado}"


class FormatoDocumento(models.Model):
    """
    Template de formato que el QA Manager sube y gestiona.
    Los estudiantes generan documentos usando estos formatos.
    """
    
    ESTADO_CHOICES = [
        ('pendiente_revision', 'Pendiente Revisión'),
        ('aprobado', 'Aprobado'),
        ('rechazado', 'Rechazado'),
        ('archivado', 'Archivado'),
    ]
    
    # Identificación
    nombre = models.CharField(max_length=255)
    codigo_formato = models.CharField(max_length=50, unique=True)  # Ej: PAP-01-F-006
    descripcion = models.TextField(blank=True)
    
    # Archivo template
    plantilla_pdf = models.FileField(upload_to='formatos/templates/%Y/%m/%d/')
    
    # Campos disponibles que puede llenar el usuario (JSON)
    campos_disponibles = models.JSONField(
        default=list,
        help_text="Lista de campos que el usuario puede llenar: ['nombre_estudiante', 'cedula', ...]"
    )
    
    # Datos de gestión
    estado = models.CharField(max_length=30, choices=ESTADO_CHOICES, default='pendiente_revision')
    subido_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='formatos_subidos')
    aprobado_por = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='formatos_aprobados')
    razon_rechazo = models.TextField(blank=True)
    
    # Tipo de documento
    tipo_documento = models.CharField(
        max_length=30,
        choices=[
            ('solicitud_ppp', 'Solicitud PPP'),
            ('solicitud_vinculacion', 'Solicitud Vinculación'),
            ('certificado', 'Certificado'),
            ('otro', 'Otro'),
        ],
        default='solicitud_ppp'
    )
    
    # Timestamps
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    fecha_aprobacion = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        verbose_name = 'Formato Documento'
        verbose_name_plural = 'Formatos Documentos'
        ordering = ['-fecha_creacion']
        indexes = [
            models.Index(fields=['estado', 'tipo_documento']),
        ]
    
    def __str__(self):
        return f"{self.codigo_formato} - {self.nombre} ({self.get_estado_display()})"


class DocumentRepository(models.Model):
    """
    Repositorio institucional simulado para almacenar documentos validados.
    Simula estructura tipo OneDrive/SharePoint local sin cloud real.
    """

    ESTADO_VALIDACION_CHOICES = [
        ('pendiente', 'Pendiente'),
        ('aprobado', 'Aprobado'),
        ('rechazado', 'Rechazado'),
    ]

    TIPO_DOCUMENTO_CHOICES = TIPO_DOCUMENTO_CHOICES

    # Información del usuario y documento
    usuario = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documentos_repositorio')
    nombre_documento = models.CharField(max_length=255, help_text="Nombre del archivo")
    tipo_documento = models.CharField(
        max_length=30,
        choices=TIPO_DOCUMENTO_CHOICES,
        help_text="Categoría del documento"
    )

    # Validación
    estado_validacion = models.CharField(
        max_length=20,
        choices=ESTADO_VALIDACION_CHOICES,
        default='pendiente'
    )
    errores_validacion = models.JSONField(
        default=list,
        blank=True,
        help_text="Errores encontrados durante validación"
    )
    fecha_validacion = models.DateTimeField(null=True, blank=True)

    # Datos documentales
    firmas_detectadas = models.IntegerField(default=0)
    sellos_detectados = models.IntegerField(default=0)
    logo_detectado = models.BooleanField(default=False)
    fecha_detectada = models.BooleanField(default=False)

    # Ubicación en repositorio simulada
    ruta_repositorio = models.CharField(
        max_length=500,
        help_text="Ruta simulada: Repositorio > tipo_usuario > nombre_usuario > tipo_documento"
    )

    # Timestamps
    fecha_subida = models.DateTimeField(auto_now_add=True)
    fecha_modificacion = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Document Repository'
        verbose_name_plural = 'Document Repository'
        ordering = ['-fecha_subida']
        indexes = [
            models.Index(fields=['usuario', 'estado_validacion']),
            models.Index(fields=['tipo_documento', 'estado_validacion']),
        ]

    def save(self, *args, **kwargs):
        """Generar ruta automática antes de guardar"""
        if not self.ruta_repositorio:
            from pathlib import Path

            # Generar ruta: Repositorio > tipo_usuario > nombre_usuario > carpeta_tipo > archivo
            nombre_usuario = self.usuario.get_full_name() or self.usuario.username
            tipo_usuario = 'docente' if self.usuario.is_staff else 'estudiante'
            tipo_doc_display = dict(self.TIPO_DOCUMENTO_CHOICES).get(self.tipo_documento, self.tipo_documento)
            nombre_archivo = Path(self.nombre_documento).name

            self.ruta_repositorio = f"Repositorio > {tipo_usuario} > {nombre_usuario} > {tipo_doc_display} > {nombre_archivo}"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.usuario.username} - {self.nombre_documento} ({self.estado_validacion})"

#JCVC
import os

def ruta_repositorio_uleam(instance, filename):
    # Extraemos el nombre del docente del usuario logueado
    # Formato: nombre.apellido
    nombre_usuario = f"{instance.user.first_name}.{instance.user.last_name}".lower()
    
    # El tipo de documento (silabo, ppp, rubrica)
    tipo_doc = instance.tipo_documento.lower()
    
    # Periodo académico actual
    periodo = "2026-1"
    
    # Construye la ruta: repo/juan.perez/silabo/2026-1/archivo.pdf
    return os.path.join('repo', nombre_usuario, tipo_doc, periodo, filename)

class Documento(models.Model):
    user = models.ForeignKey('auth.User', on_delete=models.CASCADE)
    tipo_documento = models.CharField(max_length=50) # silabo, ppp, etc.
    estado = models.CharField(max_length=20, default='Procesando')
    # Aquí está la magia: upload_to usa la función de arriba
    archivo = models.FileField(upload_to=ruta_repositorio_uleam)
    fecha_subida = models.DateTimeField(auto_now_add=True)