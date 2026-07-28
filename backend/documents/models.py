"""
Document models
"""
from django.db import models
from django.contrib.auth.models import User

# Tipos de documento utilizados en la aplicación y en el repositorio institucional
TIPO_DOCUMENTO_CHOICES = [
    # I CURRÍCULO
    ('curriculo_perfil_egreso', 'Currículo > Perfil de Egreso'),
    ('curriculo_proyecto_curricular', 'Currículo > Proyecto Curricular'),
    ('curriculo_malla_curricular', 'Currículo > Malla Curricular'),
    ('curriculo_syllabus', 'Currículo > Syllabus'),
    ('curriculo_metodologia_recursos', 'Currículo > Metodología y Recursos de Aprendizaje'),
    ('curriculo_practicas_formativas', 'Currículo > Escenarios de Prácticas Formativas'),
    ('curriculo_tac', 'Currículo > Tecnologías para el Aprendizaje (TAC)'),
    # II DOCENCIA
    ('docencia_afinidad', 'Docencia > Afinidad del Personal Académico'),
    ('docencia_titular_permanente', 'Docencia > Personal Académico Titular Permanente'),
    ('docencia_evaluacion_desempeno', 'Docencia > Evaluación Integral del Desempeño'),
    ('docencia_tutorias', 'Docencia > Sistema de Tutorías Académicas'),
    ('docencia_habilidades_blandas', 'Docencia > Habilidades Blandas'),
    ('docencia_seguimiento_aprendizaje', 'Docencia > Seguimiento Resultados de Aprendizaje'),
    ('docencia_tasa_desercion', 'Docencia > Tasa de Deserción'),
    ('docencia_tasa_titulacion', 'Docencia > Tasa de Titulación de Grado'),
    ('docencia_seguimiento_graduados', 'Docencia > Seguimiento a Graduados'),
    ('docencia_exito_graduados', 'Docencia > Éxito de los Graduados'),
    # III INVESTIGACIÓN E INNOVACIÓN
    ('investigacion_gestion', 'Investigación > Gestión de la Investigación e Innovación'),
    ('investigacion_produccion', 'Investigación > Producción Académica'),
    ('investigacion_interdisciplinariedad', 'Investigación > Interdisciplinariedad'),
    # IV VINCULACIÓN CON LA SOCIEDAD
    ('vinculacion_planificacion', 'Vinculación > Planificación y Gestión'),
    ('vinculacion_transferencia', 'Vinculación > Transferencia de Tecnología y Conocimiento'),
    ('vinculacion_practicas', 'Vinculación > Prácticas Preprofesionales'),
    # V FUNCIONES
    ('funciones_planificacion', 'Funciones > Planificación Académica y Administrativa'),
    ('funciones_calidad', 'Funciones > Aseguramiento de la Calidad'),
    ('funciones_etica', 'Funciones > Ética, Transparencia e Integridad'),
    ('funciones_internacionalizacion', 'Funciones > Internacionalización y Movilidad'),
    ('funciones_infraestructura', 'Funciones > Gestión de Infraestructura Física y Tecnológica'),
    ('funciones_ambientes_aprendizaje', 'Funciones > Ambientes de Aprendizaje'),
    ('funciones_herramientas_pedagogicas', 'Funciones > Herramientas Pedagógicas'),
    ('funciones_acervo_bibliografico', 'Funciones > Gestión del Acervo y Recursos Bibliográficos'),
]

# Mapa de eje -> (prefijo, lista de estándares)
CATALOGO_ESTANDARES = [
    ('curriculo', 'Currículo', [
        ('curriculo_perfil_egreso', 'Perfil de Egreso'),
        ('curriculo_proyecto_curricular', 'Proyecto Curricular'),
        ('curriculo_malla_curricular', 'Malla Curricular'),
        ('curriculo_syllabus', 'Syllabus'),
        ('curriculo_metodologia_recursos', 'Metodología y Recursos de Aprendizaje'),
        ('curriculo_practicas_formativas', 'Escenarios de Prácticas Formativas'),
        ('curriculo_tac', 'Tecnologías para el Aprendizaje (TAC)'),
    ]),
    ('docencia', 'Docencia', [
        ('docencia_afinidad', 'Afinidad del Personal Académico'),
        ('docencia_titular_permanente', 'Personal Académico Titular Permanente'),
        ('docencia_evaluacion_desempeno', 'Evaluación Integral del Desempeño'),
        ('docencia_tutorias', 'Sistema de Tutorías Académicas'),
        ('docencia_habilidades_blandas', 'Habilidades Blandas'),
        ('docencia_seguimiento_aprendizaje', 'Seguimiento Resultados de Aprendizaje'),
        ('docencia_tasa_desercion', 'Tasa de Deserción'),
        ('docencia_tasa_titulacion', 'Tasa de Titulación de Grado'),
        ('docencia_seguimiento_graduados', 'Seguimiento a Graduados'),
        ('docencia_exito_graduados', 'Éxito de los Graduados'),
    ]),
    ('investigacion', 'Investigación e Innovación', [
        ('investigacion_gestion', 'Gestión de la Investigación e Innovación'),
        ('investigacion_produccion', 'Producción Académica'),
        ('investigacion_interdisciplinariedad', 'Interdisciplinariedad'),
    ]),
    ('vinculacion', 'Vinculación con la Sociedad', [
        ('vinculacion_planificacion', 'Planificación y Gestión'),
        ('vinculacion_transferencia', 'Transferencia de Tecnología y Conocimiento'),
        ('vinculacion_practicas', 'Prácticas Preprofesionales'),
    ]),
    ('funciones', 'Funciones', [
        ('funciones_planificacion', 'Planificación Académica y Administrativa'),
        ('funciones_calidad', 'Aseguramiento de la Calidad'),
        ('funciones_etica', 'Ética, Transparencia e Integridad'),
        ('funciones_internacionalizacion', 'Internacionalización y Movilidad'),
        ('funciones_infraestructura', 'Gestión de Infraestructura Física y Tecnológica'),
        ('funciones_ambientes_aprendizaje', 'Ambientes de Aprendizaje'),
        ('funciones_herramientas_pedagogicas', 'Herramientas Pedagógicas'),
        ('funciones_acervo_bibliografico', 'Gestión del Acervo y Recursos Bibliográficos'),
    ]),
]

def obtener_eje_estandar(tipo_documento):
    """Dado un tipo_documento 'curriculo_perfil_egreso', retorna (eje_id, eje_nombre, estandar_nombre)."""
    for eje_id, eje_nombre, estandares in CATALOGO_ESTANDARES:
        for estandar_id, estandar_nombre in estandares:
            if estandar_id == tipo_documento:
                return (eje_id, eje_nombre, estandar_nombre)

    # Fallback: buscar en BD (FormatTemplate + Eje) para estándares custom
    try:
        fmt = FormatTemplate.objects.filter(nombre=tipo_documento, eliminado=False).select_related('eje').first()
        if fmt and fmt.eje:
            return (f'custom_{fmt.eje.id}', fmt.eje.nombre, fmt.nombre)
        elif fmt:
            return ('', 'Sin eje', fmt.nombre)
    except Exception:
        pass

    return ('', '', tipo_documento)

ROL_CHOICES = [
    ('administrador', 'Administrador'),
    ('asistente_calidad', 'Asistente de Calidad'),
    ('personal', 'Personal'),
]


def asignar_permisos_por_rol(rol: str) -> dict:
    """Retorna los permisos por defecto según el rol asignado."""
    permisos = {
        'puede_validar': True,
        'puede_repositorio': True,
        'puede_dashboard_visual': True,
        'puede_gestionar_usuarios': False,
        'puede_formatos': False,
    }
    if rol == 'administrador':
        permisos['puede_gestionar_usuarios'] = True
        permisos['puede_formatos'] = True
    elif rol == 'asistente_calidad':
        permisos['puede_formatos'] = True
    elif rol == 'personal':
        permisos['puede_dashboard_visual'] = False
    return permisos


class Eje(models.Model):
    """Eje temático al que pertenece un formato de validación"""
    nombre = models.CharField(max_length=100, unique=True)
    activo = models.BooleanField(default=True)
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Eje'
        verbose_name_plural = 'Ejes'
        ordering = ['nombre']

    def __str__(self):
        return self.nombre


class FormatTemplate(models.Model):
    """Template que define qué elementos validar según el tipo de documento"""

    nombre = models.CharField(max_length=255, unique=True)
    descripcion = models.TextField(blank=True)
    eje = models.ForeignKey(
        Eje,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='formatos',
        help_text="Eje al que pertenece el formato"
    )
    
    elementos_requeridos = models.JSONField(
        default=dict,
        help_text="Keywords a buscar por elemento"
    )
    
    permitir_sin_ocr = models.BooleanField(
        default=True,
        help_text="Permitir validación sin OCR (para documentos digitales puros)"
    )
    tipo_documento = models.CharField(
        max_length=60,
        choices=[('digital', 'PDF Digital'), ('escaneado', 'PDF Escaneado'), ('ambos', 'Ambos')],
        default='ambos'
    )
    
    min_firmas = models.IntegerField(default=0, help_text="Mínimo de firmas requeridas")
    min_sellos = models.IntegerField(default=0, help_text="Mínimo de sellos requeridos")
    requiere_logo = models.BooleanField(default=False, help_text="Requiere logo institucional")
    requiere_fecha = models.BooleanField(default=False, help_text="Requiere fecha en el documento")
    
    activa = models.BooleanField(default=True)
    eliminado = models.BooleanField(default=False, help_text="Soft delete: oculto de la lista pero no eliminado de la BD")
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
        max_length=60,
        choices=TIPO_DOCUMENTO_CHOICES,
        default='curriculo_perfil_egreso',
        help_text='Categoría del documento (eje_estándar del checklist CAC)'
    )
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES, default='pendiente')
    plantilla_nombre = models.CharField(max_length=255)
    plantilla_template = models.ForeignKey(FormatTemplate, on_delete=models.SET_NULL, null=True, blank=True)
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


class UserProfile(models.Model):
    """Perfil de usuario con datos ULEAM y permisos por rol"""
    
    FACULTAD_CHOICES = [
        ('FCVT', 'Facultad Ciencias Vida y Tecnologías'),
    ]
    
    usuario = models.OneToOneField(User, on_delete=models.CASCADE, related_name='perfil_uleam')
    nombre_completo = models.CharField(max_length=255)
    cedula = models.CharField(max_length=20, unique=True, null=True, blank=True)
    rol_institucional = models.CharField(max_length=20, choices=ROL_CHOICES, default='personal')
    facultad = models.CharField(max_length=20, choices=FACULTAD_CHOICES, default='FCVT')
    
    # Permisos por usuario (toggleables por administrador)
    puede_validar = models.BooleanField(default=True, help_text="Puede acceder al módulo de validación de documentos")
    puede_repositorio = models.BooleanField(default=True, help_text="Puede acceder al repositorio institucional")
    puede_dashboard_visual = models.BooleanField(default=True, help_text="Puede acceder al panel visual/dashboard")
    puede_gestionar_usuarios = models.BooleanField(default=False, help_text="Puede acceder al panel de gestión de usuarios")
    puede_formatos = models.BooleanField(default=False, help_text="Puede acceder a la gestión de formatos")
    
    # Datos de contacto
    correo_personal = models.EmailField(blank=True)
    must_change_password = models.BooleanField(default=True)
    temp_password_expires_at = models.DateTimeField(null=True, blank=True)
    
    fecha_creacion = models.DateTimeField(auto_now_add=True)
    fecha_actualizacion = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'User Profile ULEAM'
        verbose_name_plural = 'User Profiles ULEAM'
        ordering = ['-fecha_creacion']
    
    def __str__(self):
        return f"{self.nombre_completo} ({self.rol_institucional})"
    
    def dict_permisos(self) -> dict:
        """Retorna un diccionario con los permisos del usuario."""
        return {
            'puede_validar': self.puede_validar,
            'puede_repositorio': self.puede_repositorio,
            'puede_dashboard_visual': self.puede_dashboard_visual,
            'puede_gestionar_usuarios': self.puede_gestionar_usuarios,
            'puede_formatos': self.puede_formatos,
        }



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
        max_length=60,
        choices=TIPO_DOCUMENTO_CHOICES,
        help_text="Categoría del documento (eje_estándar)"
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

    # Ruta del archivo original (para vista previa)
    archivo_url = models.CharField(max_length=500, blank=True, help_text="Ruta del archivo original para descarga/vista previa")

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

            nombre_usuario = self.usuario.get_full_name() or self.usuario.username
            tipo_usuario = 'docente' if self.usuario.is_staff else 'estudiante'
            nombre_archivo = Path(self.nombre_documento).name

            # Obtener eje y estándar desde el catálogo CAC
            eje_id, eje_nombre, estandar_nombre = obtener_eje_estandar(self.tipo_documento)

            if eje_nombre and estandar_nombre:
                self.ruta_repositorio = f"{eje_nombre} / {estandar_nombre} / {tipo_usuario} / {nombre_usuario} / {nombre_archivo}"
            else:
                # Fallback por si el tipo_documento no está en el catálogo
                tipo_doc_display = dict(self.TIPO_DOCUMENTO_CHOICES).get(self.tipo_documento, self.tipo_documento)
                self.ruta_repositorio = f"Repositorio > {tipo_usuario} > {nombre_usuario} > {tipo_doc_display} > {nombre_archivo}"

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.usuario.username} - {self.nombre_documento} ({self.estado_validacion})"


class SiteConfig(models.Model):
    storage_path = models.CharField(
        max_length=500,
        default='media/repositorio',
        help_text="Ruta donde se almacenan los documentos aprobados del repositorio"
    )
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        'auth.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='configs_updated'
    )

    class Meta:
        verbose_name = "Configuración del Sitio"
        verbose_name_plural = "Configuraciones del Sitio"

    def __str__(self):
        return f"Storage: {self.storage_path}"

    @classmethod
    def get_config(cls):
        config, _ = cls.objects.get_or_create(pk=1)
        return config

