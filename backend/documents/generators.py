"""
Generadores de PDF para Prácticas Preprofesionales
Formato: PAP-01-F-006 - Solicitud para Prácticas Preprofesionales y Pasantías

Usa WeasyPrint + HTML templates para mejor control visual
"""
from io import BytesIO
from datetime import datetime
from django.template.loader import render_to_string
from weasyprint import HTML
import os


class GeneradorSolicitudPracticas:
    """
    Generador de PDF para Solicitud de Prácticas Preprofesionales (PPP)
    Formato: PAP-01-F-006 ULEAM
    
    Usa WeasyPrint para renderizar HTML template a PDF
    """
    
    # Constantes
    DECANO_NOMBRE = "Angel Cristian Mera Macías, Ph.D."
    FACULTAD_NOMBRE = "FACULTAD DE CIENCIAS DE LA VIDA Y TECNOLOGÍAS"
    FACULTAD_CODIGO = "FCTV"  # Corregido: FCTV en lugar de FCVT
    
    # Diccionarios de referencias
    CARRERA_NOMBRES = {
        'TI': 'Tecnología de la Información',
        'SOFT': 'Ingeniería en Software',
        'AGRONE': 'Agronegocios',
        'AGROPE': 'Ingeniería Agropecuaria'
    }
    
    CARRERA_CODIGOS = {
        'TI': 'TI',
        'SOFT': 'SOFT',
        'AGRONE': 'AGRON',
        'AGROPE': 'AGROP'
    }
    
    TIPO_PRACTICAS = {
        'PPP1': 'PRÁCTICAS PRE-PROFESIONALES 1',
        'PPP2': 'PRÁCTICAS PRE-PROFESIONALES 2',
    }
    
    SEMESTRE_TEXTO = {
        1: 'PRIMER',
        2: 'SEGUNDO',
        3: 'TERCERO',
        4: 'CUARTO',
        5: 'QUINTO',
        6: 'SEXTO',
        7: 'SÉPTIMO',
        8: 'OCTAVO',
        9: 'NOVENO'
    }
    
    @staticmethod
    def generar_codigo_documento(carrera: str, numero_secuencial: int) -> str:
        """
        Genera código único del documento.
        
        Formato: FCTV-[CARRERA_CODIGO]-PPP-[SECUENCIAL]
        Ejemplo: FCTV-SOFT-PPP-001
        
        Args:
            carrera: Código de carrera (TI, SOFT, AGRONE, AGROPE)
            numero_secuencial: Número secuencial (1, 2, 3...)
        
        Returns:
            str: Código del documento
        """
        carrera_codigo = GeneradorSolicitudPracticas.CARRERA_CODIGOS.get(carrera, 'XX')
        secuencial_str = str(numero_secuencial).zfill(3)  # 001, 002, etc.
        return f"{GeneradorSolicitudPracticas.FACULTAD_CODIGO}-{carrera_codigo}-PPP-{secuencial_str}"
    
    def generar(self, datos: dict) -> bytes:
        """
        Genera el PDF de solicitud de prácticas usando WeasyPrint.
        
        Args:
            datos: Diccionario con:
                - nombre_estudiante: str (AUTO-RELLENO)
                - cedula_estudiante: str (AUTO-RELLENO)
                - carrera: str (USUARIO SELECCIONA)
                - semestre: int 1-9 (USUARIO SELECCIONA)
                - tipo_practicas: str PPP1|PPP2 (USUARIO SELECCIONA)
                - periodo: str ej: 2026-1 (USUARIO INGRESA OPCIONAL)
                - fecha: date o str (AUTO: fecha actual)
                - empresa: str (USUARIO INGRESA OPCIONAL)
                - supervisor: str (USUARIO INGRESA OPCIONAL)
                - celular: str (USUARIO INGRESA OPCIONAL)
                - correo_personal: str (USUARIO INGRESA OPCIONAL)
                - codigo: str (AUTO: FCTV-SOFT-PPP-001)
        
        Returns:
            bytes: Contenido del PDF
        """
        
        # Procesar fecha
        fecha = datos.get('fecha')
        if isinstance(fecha, str):
            try:
                fecha_obj = datetime.strptime(fecha, '%Y-%m-%d').date()
            except:
                fecha_obj = datetime.now().date()
        else:
            fecha_obj = fecha if fecha else datetime.now().date()
        
        # Procesar datos
        nombre = datos.get('nombre_estudiante', '').upper()
        cedula = datos.get('cedula_estudiante', '')
        semestre = int(datos.get('semestre', 1))
        carrera = datos.get('carrera', 'TI')
        tipo_practicas = datos.get('tipo_practicas', 'PPP1')
        periodo = datos.get('periodo', '2026-1')
        empresa = datos.get('empresa', '')
        supervisor = datos.get('supervisor', '')
        celular = datos.get('celular', '')
        correo_personal = datos.get('correo_personal', '')
        codigo = datos.get('codigo', '')
        
        # Generar email institucional
        email_institucional = f"e{cedula}@live.uleam.edu.ec"
        
        # Textos traducidos
        semestre_texto = self.SEMESTRE_TEXTO.get(semestre, 'OCTAVO')
        carrera_nombre = self.CARRERA_NOMBRES.get(carrera, 'INGENIERÍA')
        tipo_practicas_nombre = self.TIPO_PRACTICAS.get(tipo_practicas, 'PRÁCTICAS PRE-PROFESIONALES')
        
        # Formato de fecha: "Manta, 17 de abril de 2026"
        meses = {
            1: 'enero', 2: 'febrero', 3: 'marzo', 4: 'abril',
            5: 'mayo', 6: 'junio', 7: 'julio', 8: 'agosto',
            9: 'septiembre', 10: 'octubre', 11: 'noviembre', 12: 'diciembre'
        }
        fecha_texto = f"Manta, {fecha_obj.day} de {meses[fecha_obj.month]} de {fecha_obj.year}"
        
        # Obtener ruta del logo
        import os
        from django.conf import settings
        logo_path = os.path.join(settings.BASE_DIR, 'static', 'logos', 'uleam-logo.png')
        logo_url = f'file://{logo_path}' if os.path.exists(logo_path) else None
        
        # Contexto para template
        context = {
            'codigo': codigo,
            'nombre_estudiante': nombre,
            'cedula_estudiante': cedula,
            'email_institucional': email_institucional,
            'carrera_nombre': carrera_nombre,
            'semestre_texto': semestre_texto,
            'tipo_practicas_nombre': tipo_practicas_nombre,
            'periodo': periodo,
            'fecha_texto': fecha_texto,
            'empresa': empresa,
            'supervisor': supervisor,
            'celular': celular,
            'correo_personal': correo_personal,
            'decano_nombre': self.DECANO_NOMBRE,
            'facultad_nombre': self.FACULTAD_NOMBRE,
            'logo_url': logo_url,
        }
        
        # Renderizar HTML desde template
        html_content = render_to_string('ppp_solicitud.html', context)
        
        # Convertir a PDF con WeasyPrint
        buffer = BytesIO()
        HTML(string=html_content).write_pdf(buffer)
        buffer.seek(0)
        
        return buffer.getvalue()
