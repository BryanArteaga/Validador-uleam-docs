"""
Generadores de PDF para Prácticas Preprofesionales
Formato: PAP-01-F-006 - Solicitud para Prácticas Preprofesionales y Pasantías
"""
from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, 
    Image, PageBreak, KeepTogether
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT, TA_JUSTIFY
from datetime import datetime
import os


class GeneradorSolicitudPracticas:
    """
    Generador de PDF para Solicitud de Prácticas Preprofesionales (PPP)
    Formato: PAP-01-F-006 ULEAM
    
    Layout:
    - Encabezado con logo y datos del documento
    - Fecha y saludo al decano
    - Párrafo de solicitud con datos del estudiante
    - Espacio para firma
    - Datos de contacto
    """
    
    # Constantes
    DECANO_NOMBRE = "Angel Cristian Mera Macías, Ph.D."
    FACULTAD_NOMBRE = "FACULTAD DE CIENCIAS DE LA VIDA Y TECNOLOGÍAS"
    FACULTAD_CODIGO = "FCVT"
    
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
    
    SEMESTRES = list(range(1, 10))  # 1 al 9
    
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
    
    def __init__(self):
        self.width, self.height = letter
        self.styles = getSampleStyleSheet()
        self._crear_estilos_personalizados()
    
    @staticmethod
    def generar_codigo_documento(carrera: str, numero_secuencial: int) -> str:
        """
        Genera código único del documento.
        
        Formato: FCVT-[CARRERA_CODIGO]-PPP-[SECUENCIAL]
        Ejemplo: FCVT-SOFT-PPP-001
        
        Args:
            carrera: Código de carrera (TI, SOFT, AGRONE, AGROPE)
            numero_secuencial: Número secuencial (1, 2, 3...)
        
        Returns:
            str: Código del documento
        """
        carrera_codigo = GeneradorSolicitudPracticas.CARRERA_CODIGOS.get(carrera, 'XX')
        secuencial_str = str(numero_secuencial).zfill(3)  # 001, 002, etc.
        return f"FCVT-{carrera_codigo}-PPP-{secuencial_str}"
    
    def _crear_estilos_personalizados(self):
        """Define estilos personalizados para el documento"""
        
        # Encabezado principal
        self.styles.add(ParagraphStyle(
            name='EncabezadoPrincipal',
            parent=self.styles['Normal'],
            fontSize=9,
            textColor=colors.black,
            alignment=TA_CENTER,
            fontName='Helvetica-Bold',
            spaceAfter=2
        ))
        
        # Encabezado secundario (más pequeño)
        self.styles.add(ParagraphStyle(
            name='EncabezadoSecundario',
            parent=self.styles['Normal'],
            fontSize=8,
            textColor=colors.black,
            alignment=TA_CENTER,
            fontName='Helvetica',
            spaceAfter=2
        ))
        
        # Procedimiento
        self.styles.add(ParagraphStyle(
            name='Procedimiento',
            parent=self.styles['Normal'],
            fontSize=7,
            textColor=colors.black,
            alignment=TA_CENTER,
            fontName='Helvetica-Bold',
            spaceAfter=2
        ))
        
        # Fecha y saludo
        self.styles.add(ParagraphStyle(
            name='Fecha',
            parent=self.styles['Normal'],
            fontSize=11,
            textColor=colors.HexColor('#8B4513'),  # Marrón oscuro como en el original
            alignment=TA_LEFT,
            fontName='Helvetica',
            spaceAfter=12,
            leading=14
        ))
        
        # Cuerpo principal
        self.styles.add(ParagraphStyle(
            name='CuerpoPrincipal',
            parent=self.styles['Normal'],
            fontSize=11,
            textColor=colors.HexColor('#8B4513'),
            alignment=TA_JUSTIFY,
            fontName='Helvetica',
            spaceAfter=12,
            leading=16
        ))
        
        # Firma
        self.styles.add(ParagraphStyle(
            name='Firma',
            parent=self.styles['Normal'],
            fontSize=11,
            textColor=colors.black,
            alignment=TA_LEFT,
            fontName='Helvetica-Bold',
            spaceAfter=6
        ))
    
    def generar(self, datos: dict) -> bytes:
        """
        Genera el PDF de solicitud de prácticas.
        
        Args:
            datos: Diccionario con:
                - nombre_estudiante: str
                - cedula_estudiante: str
                - carrera: str (TI, AGRONE, AGROPE)
                - semestre: int (1-9)
                - tipo_practicas: str (PPP1 o PPP2)
                - periodo: str (ej: 2026-1)
                - fecha: date o str
                - empresa: str (opcional)
                - supervisor: str (opcional)
                - celular: str
                - correo_personal: str
                - codigo: str (FCVT-TI-PPP-001)
        
        Returns:
            bytes: Contenido del PDF
        """
        
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=0.5*inch,
            leftMargin=0.5*inch,
            topMargin=0.3*inch,
            bottomMargin=0.5*inch
        )
        
        story = []
        
        # 1. ENCABEZADO CON TABLA
        story.extend(self._crear_encabezado(datos))
        story.append(Spacer(1, 0.15*inch))
        
        # 2. FECHA
        story.extend(self._crear_fecha(datos))
        
        # 3. SALUDO AL DECANO
        story.extend(self._crear_saludo_decano())
        
        # 4. PÁRRAFO DE CONSIDERACIÓN
        story.append(Paragraph("De mi consideración:", self.styles['CuerpoPrincipal']))
        story.append(Spacer(1, 0.08*inch))
        
        # 5. PÁRRAFO PRINCIPAL CON SOLICITUD
        story.extend(self._crear_parrafo_solicitud(datos))
        
        # 6. PÁRRAFO DE CIERRE
        story.append(Paragraph(
            "Por la atención al presente, anticipo mi agradecimiento.",
            self.styles['CuerpoPrincipal']
        ))
        story.append(Spacer(1, 0.15*inch))
        
        # 7. CIERRE FORMAL
        story.append(Paragraph("Atentamente,", self.styles['CuerpoPrincipal']))
        story.append(Spacer(1, 0.3*inch))
        
        # 8. DATOS DEL ESTUDIANTE Y FIRMA
        story.extend(self._crear_datos_firma(datos))
        
        # Generar PDF
        doc.build(story)
        buffer.seek(0)
        
        return buffer.getvalue()
    
    def _crear_encabezado(self, datos: dict) -> list:
        """Crea el encabezado con tabla"""
        elementos = []
        
        # Tabla de encabezado (logo + datos documento)
        tabla_datos = [
            [
                # Celda 1: Logo ULEAM (simulado con texto)
                Paragraph(
                    "<font size=24>●</font><br/><font size=7>ULEAM<br/>Eloy Alfaro de Manabí</font>",
                    self.styles['EncabezadoSecundario']
                ),
                # Celda 2: Nombre del documento
                Paragraph(
                    "<b>NOMBRE DEL DOCUMENTO:<br/>SOLICITUD PARA PRÁCTICAS PREPROFESIONALES Y PASANTÍAS<br/>"
                    "PROCEDIMIENTO:<br/>PLANIFICACIÓN, EJECUCIÓN Y SUPERVISIÓN DE PRÁCTICAS<br/>"
                    "PREPROFESIONALES Y PASANTÍAS</b>",
                    self.styles['Procedimiento']
                ),
                # Celda 3: Código
                Paragraph(
                    f"<b>CÓDIGO: PAP-01-F-006<br/><br/>REVISIÓN: 1<br/><br/>Página 1 de 1</b>",
                    self.styles['EncabezadoSecundario']
                )
            ]
        ]
        
        tabla = Table(tabla_datos, colWidths=[0.9*inch, 4.2*inch, 1.1*inch])
        tabla.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('LEFTPADDING', (0, 0), (-1, -1), 5),
            ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ]))
        
        elementos.append(tabla)
        return elementos
    
    def _crear_fecha(self, datos: dict) -> list:
        """Crea la línea de fecha"""
        elementos = []
        
        # Parsear fecha si viene en string
        fecha = datos.get('fecha')
        if isinstance(fecha, str):
            try:
                fecha_obj = datetime.strptime(fecha, '%Y-%m-%d')
            except:
                fecha_obj = datetime.now()
        else:
            fecha_obj = fecha if fecha else datetime.now()
        
        # Formato: "Manta, 17 de abril de 2026"
        meses = {
            1: 'enero', 2: 'febrero', 3: 'marzo', 4: 'abril',
            5: 'mayo', 6: 'junio', 7: 'julio', 8: 'agosto',
            9: 'septiembre', 10: 'octubre', 11: 'noviembre', 12: 'diciembre'
        }
        
        fecha_texto = f"Manta, {fecha_obj.day} de {meses[fecha_obj.month]} de {fecha_obj.year}"
        
        elementos.append(Paragraph(fecha_texto, self.styles['Fecha']))
        
        return elementos
    
    def _crear_saludo_decano(self) -> list:
        """Crea el saludo al decano"""
        elementos = []
        
        elementos.append(Paragraph("Doctor.", self.styles['CuerpoPrincipal']))
        elementos.append(Paragraph(
            f"{self.DECANO_NOMBRE}",
            self.styles['CuerpoPrincipal']
        ))
        elementos.append(Paragraph("Decano/a", self.styles['CuerpoPrincipal']))
        elementos.append(Paragraph(
            self.FACULTAD_NOMBRE,
            self.styles['CuerpoPrincipal']
        ))
        elementos.append(Paragraph("Presente", self.styles['CuerpoPrincipal']))
        elementos.append(Spacer(1, 0.1*inch))
        
        return elementos
    
    def _crear_parrafo_solicitud(self, datos: dict) -> list:
        """Crea el párrafo principal de solicitud"""
        elementos = []
        
        nombre = datos.get('nombre_estudiante', '').upper()
        cedula = datos.get('cedula_estudiante', '')
        semestre = int(datos.get('semestre', 1))
        carrera = datos.get('carrera', 'TI')
        tipo_practicas = datos.get('tipo_practicas', 'PPP1')
        periodo = datos.get('periodo', '')
        
        # Textos traducidos
        semestre_texto = self.SEMESTRE_TEXTO.get(semestre, 'OCTAVO')
        carrera_nombre = self.CARRERA_NOMBRES.get(carrera, 'INGENIERÍA')
        tipo_practicas_nombre = self.TIPO_PRACTICAS.get(tipo_practicas, 'PRÁCTICAS PRE-PROFESIONALES')
        
        # Construir párrafo
        parrafo = (
            f"Por medio del presente, yo <b>{nombre}</b>, con cédula de "
            f"identidad Nº <b>{cedula}</b> estudiante del <b>{semestre_texto} SEMESTRE</b> de la carrera "
            f"<b>{carrera_nombre}</b> solicito a Usted muy comedidamente, se digne autorizar a mi inclusión en "
            f"el programa de prácticas <b>{tipo_practicas_nombre}</b>, durante el período académico "
            f"<b>{periodo}</b>, para realizar mis prácticas del <b>{semestre_texto.lower()} nivel</b>."
        )
        
        elementos.append(Paragraph(parrafo, self.styles['CuerpoPrincipal']))
        elementos.append(Spacer(1, 0.1*inch))
        
        return elementos
    
    def _crear_datos_firma(self, datos: dict) -> list:
        """Crea la sección de firma y datos de contacto"""
        elementos = []
        
        nombre = datos.get('nombre_estudiante', '').upper()
        cedula = datos.get('cedula_estudiante', '')
        celular = datos.get('celular', '')
        correo_personal = datos.get('correo_personal', '')
        email_institucional = f"e{cedula}@live.uleam.edu.ec"
        
        # Línea de firma
        firma_tabla_datos = [
            ['_' * 50, '', '_' * 50],
        ]
        
        tabla_firma = Table(firma_tabla_datos, colWidths=[2.5*inch, 0.5*inch, 2.5*inch])
        tabla_firma.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
        ]))
        
        elementos.append(tabla_firma)
        elementos.append(Spacer(1, 0.02*inch))
        
        # Datos del estudiante
        elementos.append(Paragraph(f"<b>{nombre}</b>", self.styles['Firma']))
        elementos.append(Paragraph(
            f"<b>Cédula de identidad:</b> {cedula}-5",
            self.styles['CuerpoPrincipal']
        ))
        elementos.append(Paragraph(
            f"<b>Celular:</b> {celular}",
            self.styles['CuerpoPrincipal']
        ))
        elementos.append(Paragraph(
            f"<b>Correo institucional:</b> <u>{email_institucional}</u>",
            self.styles['CuerpoPrincipal']
        ))
        elementos.append(Paragraph(
            f"<b>Correo Personal:</b> <u>{correo_personal}</u>",
            self.styles['CuerpoPrincipal']
        ))
        
        return elementos
