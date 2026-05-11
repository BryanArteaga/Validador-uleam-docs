"""
Generadores de PDF para Prácticas Preprofesionales
Formato: PAP-01-F-006 - Solicitud para Prácticas Preprofesionales y Pasantías

Usa WeasyPrint + HTML templates para mejor control visual
"""
from io import BytesIO
from datetime import datetime
from django.utils import timezone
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
        'PPP1': 'PASANTÍAS 1',
        'PPP2': 'PASANTÍAS 2',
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
    
    # Mapeo de formato a código de documento
    FORMATO_CODIGOS = {
        'practicas': 'PPP',      # Prácticas Preprofesionales
        'vinculacion': 'VCS',    # Vinculación con la Sociedad
        'investigacion': 'INV',  # Investigación
        'rubrica': 'RUB'         # Rúbrica del Sílabo
    }
    
    @staticmethod
    def generar_codigo_documento(carrera: str, numero_secuencial: int, formato: str = 'practicas') -> str:
        """
        Genera código único del documento.
        
        Formato: FCTV-[CARRERA_CODIGO]-[FORMATO_CODIGO]-[SECUENCIAL]
        Ejemplos:
            - FCTV-SOFT-PPP-001 (prácticas)
            - FCTV-SOFT-VCS-001 (vinculación)
            - FCTV-SOFT-INV-001 (investigación)
            - FCTV-SOFT-RUB-001 (rúbrica)
        
        Args:
            carrera: Código de carrera (TI, SOFT, AGRONE, AGROPE)
            numero_secuencial: Número secuencial (1, 2, 3...)
            formato: Tipo de formato (practicas, vinculacion, investigacion, rubrica)
        
        Returns:
            str: Código del documento
        """
        carrera_codigo = GeneradorSolicitudPracticas.CARRERA_CODIGOS.get(carrera, 'XX')
        formato_codigo = GeneradorSolicitudPracticas.FORMATO_CODIGOS.get(formato, 'PPP')
        secuencial_str = str(numero_secuencial).zfill(3)  # 001, 002, etc.
        return f"{GeneradorSolicitudPracticas.FACULTAD_CODIGO}-{carrera_codigo}-{formato_codigo}-{secuencial_str}"
    
    def _obtener_numero_secuencial(self, carrera: str, formato: str) -> int:
        """
        Obtiene el próximo número secuencial para un documento de una carrera y formato específicos.
        
        Args:
            carrera: Código de carrera (TI, SOFT, AGRONE, AGROPE)
            formato: Tipo de formato (practicas, vinculacion, investigacion, rubrica)
        
        Returns:
            int: Número secuencial (1, 2, 3, 5...)
        """
        from .generators import GeneradorSolicitudPracticas
        
        # Mapear formato a código
        formato_codigo = GeneradorSolicitudPracticas.FORMATO_CODIGOS.get(formato, 'PPP')
        carrera_codigo = GeneradorSolicitudPracticas.CARRERA_CODIGOS.get(carrera, 'XX')
        facultad_codigo = GeneradorSolicitudPracticas.FACULTAD_CODIGO
        
        # Buscar el último documento con este patrón: FCTV-CARRERA-FORMATO-???
        patron = f"{facultad_codigo}-{carrera_codigo}-{formato_codigo}-"
        
        ultimo = GeneratedDocument.objects.filter(
            codigo__startswith=patron
        ).order_by('-codigo').first()
        
        if not ultimo:
            return 1
        
        # Extraer número del código (FCTV-SOFT-PPP-005 → 5)
        try:
            numero = int(ultimo.codigo.split('-')[-1])
            return numero + 1
        except (ValueError, IndexError):
            return 1

    def generar(self, datos: dict) -> bytes:
        """
        Genera el PDF de solicitud usando WeasyPrint.
        
        Args:
            datos: Diccionario con información del estudiante
        
        Returns:
            bytes: Contenido del PDF
        """
        from django.conf import settings
        from django.template import Template, Context
        from datetime import datetime
        
        # Fecha actual para generación (con zona horaria de Ecuador)
        fecha_generacion_obj = timezone.now()
        
        # Procesar fecha del documento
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
        formato = datos.get('formato', 'practicas')
        tipo_practicas = datos.get('tipo_practicas', 'PPP1')
        periodo = datos.get('periodo', '2026-1')
        empresa = datos.get('empresa', '')
        supervisor = datos.get('supervisor', '')
        celular = datos.get('celular', '')
        correo_personal = datos.get('correo_personal', '')
        numero_secuencial = datos.get('numero_secuencial', 1)
        
        # Generar código de documento dinámicamente según formato
        codigo_documento = self.generar_codigo_documento(carrera, numero_secuencial, formato)
        
        # Generar email institucional
        email_institucional = f"e{cedula}@live.uleam.edu.ec"
        
        # Textos traducidos
        semestre_texto = self.SEMESTRE_TEXTO.get(semestre, 'OCTAVO')
        carrera_nombre = self.CARRERA_NOMBRES.get(carrera, 'INGENIERÍA')
        tipo_practicas_nombre = self.TIPO_PRACTICAS.get(tipo_practicas, 'PRÁCTICAS PRE-PROFESIONALES')
        
        # ===== NUEVA SECCIÓN: FORMATO DE FECHAS ECUADOR =====
        meses = {
            1: 'enero', 2: 'febrero', 3: 'marzo', 4: 'abril',
            5: 'mayo', 6: 'junio', 7: 'julio', 8: 'agosto',
            9: 'septiembre', 10: 'octubre', 11: 'noviembre', 12: 'diciembre'
        }
        
        # Formato de fecha del documento: "Manta, 17 de abril de 2026"
        fecha_texto = f"Manta, {fecha_obj.day} de {meses[fecha_obj.month]} de {fecha_obj.year}"
        
        # Formato de fecha de generación: "Manta, 10 de mayo de 2026"
        # (SIN la hora, solo la fecha como en Ecuador)
        fecha_generacion = f"Manta, {fecha_generacion_obj.day} de {meses[fecha_generacion_obj.month]} de {fecha_generacion_obj.year}"
        # ===== FIN NUEVA SECCIÓN =====
        
        # Obtener ruta del logo
        logo_path = os.path.join(settings.BASE_DIR, 'static', 'logos', 'uleam-logo.png')
        logo_url = f'file://{logo_path}' if os.path.exists(logo_path) else None
        
        # Contexto para template
        context_dict = {
            'codigo_documento': codigo_documento,
            'fecha_generacion': fecha_generacion,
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
        
        # LEER DIRECTAMENTE EL ARCHIVO ONLYOFFICE
        onlyoffice_html_path = os.path.join(
            settings.BASE_DIR, 
            'documents', 
            'templates',
            'PAP-01-F-006-Solicitud-de-practicas-preprofesionales (1).html'
        )
        
        if not os.path.exists(onlyoffice_html_path):
            raise FileNotFoundError(f"Archivo OnlyOffice no encontrado: {onlyoffice_html_path}")
        
        # Leer contenido del archivo OnlyOffice
        with open(onlyoffice_html_path, 'r', encoding='utf-8') as f:
            html_template_content = f.read()
        
        # Renderizar con Jinja2 usando Django's Template
        template = Template(html_template_content)
        html_content = template.render(Context(context_dict))
        
        # ===== NUEVA SECCIÓN: FOOTER MEJORADO =====
        # Agregar CSS para footer fijo
        footer_css = """
    <style>
        @page {
            margin-bottom: 80px;
        }
        
        #footer-fixed {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            width: 100%;
            padding: 15px 20px;
            border-top: 1px solid #999;
            font-size: 8pt;
            text-align: center;
            color: #666;
            background: white;
            box-sizing: border-box;
            font-family: Arial, sans-serif;
        }
        
        #footer-fixed p {
            margin: 0;
            padding: 0;
            line-height: 1.2;
        }
    </style>
    """
        
        # Insertar CSS antes de </head>
        if '</head>' in html_content:
            html_content = html_content.replace('</head>', footer_css + '</head>')
        
        # Footer HTML con fecha y código
        footer_html = f"""
    <div id="footer-fixed">
        <p>Formato generado: {fecha_generacion} | Código: {codigo_documento}</p>
    </div>
    """
        
        # Insertar footer después de <body>
        if '<body>' in html_content:
            html_content = html_content.replace('<body>', '<body>' + footer_html)
        else:
            html_content += footer_html
        
        # Agregar margen inferior al body para hacer espacio al footer
        body_margin_css = """
    <style>
        body {
            margin-bottom: 100px !important;
            padding-bottom: 50px !important;
        }
    </style>
    """
        
        if '</head>' in html_content:
            html_content = html_content.replace('</head>', body_margin_css + '</head>')
        # ===== FIN NUEVA SECCIÓN =====
        
        # Convertir a PDF con WeasyPrint
        buffer = BytesIO()
        HTML(string=html_content).write_pdf(buffer)
        buffer.seek(0)
        
        return buffer.getvalue()