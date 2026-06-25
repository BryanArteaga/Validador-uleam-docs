"""
Fixture para cargar plantillas iniciales de validación
Carga desde cac_standards.json para obtener keywords por estándar CAC.
"""

import json
import os

GENERIC_ELEMENTOS = {
    "fecha": ["fecha", "date", "fecha de", "del", "al", "agosto", "septiembre", "enero", "febrero", "marzo", "junio", "julio", "octubre", "noviembre", "diciembre"],
    "codigo": ["codigo", "code", "documento", "doc", "PAA", "PGA", "OCS", "PAA-"],
    "logo": ["uleam", "logo", "universidad", "escuela", "universidad técnica", "técnica del estado"],
    "firma": ["firma", "signature", "signed", "firmado", "rúbrica", "licenciado", "abogado", "rector", "vicerrector"],
    "contenido": ["contenido", "content", "actividades", "académico", "asignatura", "docente", "estudiante", "carrera"],
    "sello": ["sello", "seal", "stamp", "timbre", "oficial", "autenticidad"],
}


def _load_cac_standards():
    """Load CAC standards from JSON file."""
    path = os.path.join(os.path.dirname(__file__), 'cac_standards.json')
    if os.path.exists(path):
        try:
            with open(path, 'r') as f:
                return json.load(f)
        except Exception:
            return {}
    return {}


def _build_elementos_requeridos(standard_id: str, standard_data: dict) -> dict:
    """Build elementos_requeridos dict merging generic + standard-specific keywords."""
    elementos = dict(GENERIC_ELEMENTOS)
    std_keywords = standard_data.get('keywords', {}) if standard_data else {}
    for key, kws in std_keywords.items():
        elementos[key] = kws
    return elementos


CATALOGO_FIXTURE = [
    ("Currículo", [
        ("curriculo_perfil_egreso", "Perfil de Egreso"),
        ("curriculo_proyecto_curricular", "Proyecto Curricular"),
        ("curriculo_malla_curricular", "Malla Curricular"),
        ("curriculo_syllabus", "Syllabus"),
        ("curriculo_metodologia_recursos", "Metodología y Recursos de Aprendizaje"),
        ("curriculo_practicas_formativas", "Escenarios de Prácticas Formativas"),
        ("curriculo_tac", "Tecnologías para el Aprendizaje (TAC)"),
    ]),
    ("Docencia", [
        ("docencia_afinidad", "Afinidad del Personal Académico"),
        ("docencia_titular_permanente", "Personal Académico Titular Permanente"),
        ("docencia_evaluacion_desempeno", "Evaluación Integral del Desempeño"),
        ("docencia_tutorias", "Sistema de Tutorías Académicas"),
        ("docencia_habilidades_blandas", "Habilidades Blandas"),
        ("docencia_seguimiento_aprendizaje", "Seguimiento Resultados de Aprendizaje"),
        ("docencia_tasa_desercion", "Tasa de Deserción"),
        ("docencia_tasa_titulacion", "Tasa de Titulación de Grado"),
        ("docencia_seguimiento_graduados", "Seguimiento a Graduados"),
        ("docencia_exito_graduados", "Éxito de los Graduados"),
    ]),
    ("Investigación e Innovación", [
        ("investigacion_gestion", "Gestión de la Investigación e Innovación"),
        ("investigacion_produccion", "Producción Académica"),
        ("investigacion_interdisciplinariedad", "Interdisciplinariedad"),
    ]),
    ("Vinculación con la Sociedad", [
        ("vinculacion_planificacion", "Planificación y Gestión"),
        ("vinculacion_transferencia", "Transferencia de Tecnología y Conocimiento"),
        ("vinculacion_practicas", "Prácticas Preprofesionales"),
    ]),
    ("Funciones", [
        ("funciones_planificacion", "Planificación Académica y Administrativa"),
        ("funciones_calidad", "Aseguramiento de la Calidad"),
        ("funciones_etica", "Ética, Transparencia e Integridad"),
        ("funciones_internacionalizacion", "Internacionalización y Movilidad"),
        ("funciones_infraestructura", "Gestión de Infraestructura Física y Tecnológica"),
        ("funciones_ambientes_aprendizaje", "Ambientes de Aprendizaje"),
        ("funciones_herramientas_pedagogicas", "Herramientas Pedagógicas"),
        ("funciones_acervo_bibliografico", "Gestión del Acervo y Recursos Bibliográficos"),
    ]),
]

TEMPLATES = []

# Load CAC standards for per-standard keywords
cac_standards = _load_cac_standards()

for eje_nombre, estandares in CATALOGO_FIXTURE:
    for estandar_id, estandar_nombre in estandares:
        standard_data = cac_standards.get(estandar_id, {})
        visual = standard_data.get('visual', {})
        std_keywords = standard_data.get('keywords', {})
        elementos_criticos = standard_data.get('elementos_criticos', ["fecha", "codigo", "contenido"])
        minimo_elementos = standard_data.get('minimo_elementos', 4)

        elementos = _build_elementos_requeridos(estandar_id, standard_data)

        TEMPLATES.append({
            "nombre": estandar_id,
            "descripcion": f"Validación de {estandar_nombre} - Eje {eje_nombre}",
            "tipo_documento": "ambos",
            "permitir_sin_ocr": True,
            "activa": True,
            "min_firmas": visual.get('min_firmas', 1),
            "min_sellos": visual.get('min_sellos', 1),
            "requiere_logo": visual.get('requiere_logo', True),
            "requiere_fecha": visual.get('requiere_fecha', True),
            "elementos_requeridos": elementos,
            "elementos_criticos": elementos_criticos,
            "minimo_elementos": minimo_elementos,
        })


def load_templates():
    """Carga las plantillas en la BD"""
    from documents.models import FormatTemplate

    for template_data in TEMPLATES:
        obj, created = FormatTemplate.objects.get_or_create(
            nombre=template_data["nombre"],
            defaults={
                "descripcion": template_data["descripcion"],
                "tipo_documento": template_data["tipo_documento"],
                "permitir_sin_ocr": template_data["permitir_sin_ocr"],
                "activa": template_data["activa"],
                "min_firmas": template_data["min_firmas"],
                "min_sellos": template_data["min_sellos"],
                "requiere_logo": template_data["requiere_logo"],
                "requiere_fecha": template_data["requiere_fecha"],
                "elementos_requeridos": template_data["elementos_requeridos"],
            }
        )
        obj.elementos_requeridos = template_data["elementos_requeridos"]
        if "elementos_criticos" in template_data:
            obj.elementos_requeridos["__elementos_criticos__"] = template_data["elementos_criticos"]
        if "minimo_elementos" in template_data:
            obj.elementos_requeridos["__minimo_elementos__"] = template_data["minimo_elementos"]
        obj.min_firmas = template_data["min_firmas"]
        obj.min_sellos = template_data["min_sellos"]
        obj.requiere_logo = template_data["requiere_logo"]
        obj.requiere_fecha = template_data["requiere_fecha"]
        obj.save()

        if created:
            print(f"✅ Plantilla creada: {obj.nombre}")
        else:
            print(f"🔄 Plantilla actualizada: {obj.nombre}")


if __name__ == "__main__":
    load_templates()
