"""
Fixture para cargar plantillas iniciales de validación
"""

TEMPLATES = [
    {
        "nombre": "Calendario de Labores",
        "descripcion": "Calendario de labores y actividades académicas (períodos ordinario/extraordinario)",
        "tipo_documento": "ambos",
        "permitir_sin_ocr": True,
        "activa": True,
        "elementos_requeridos": {
            "fecha": ["fecha", "agosto", "septiembre", "enero", "febrero", "marzo", "octubre", "noviembre", "diciembre", "julio", "junio", "mayo"],
            "titulo": ["calendario", "labores", "actividades", "académico"],
            "periodo": ["2024", "2025", "2026", "periodo", "ordinario"],
            "contenido": ["lunes", "martes", "miércoles", "jueves", "viernes", "actividad", "evaluación", "matrícula"],
            "codigo": ["PAA-01", "codigo", "código", "documento"]
        },
        "elementos_criticos": ["codigo", "fecha", "titulo"],  # Al menos estos 3
        "minimo_elementos": 4  # Requiere al menos 4 elementos
    },
    {
        "nombre": "Horario del Docente",
        "descripcion": "Horario de asignación de docentes (detecta automáticamente si es digital o escaneado)",
        "tipo_documento": "ambos",
        "permitir_sin_ocr": True,
        "activa": True,
        "elementos_requeridos": {
            "horario": ["horario", "hora", "time", "lunes", "martes", "miércoles"],
            "docente": ["profesor", "docente", "instructor", "maestro", "dr.", "lic.", "ing."],
            "asignatura": ["asignatura", "curso", "materia", "subject", "cátedra"],
            "periodo": ["2024", "2025", "2026", "periodo", "semestre"],
            "firma": ["firma", "firmado", "rúbrica"]
        },
        "elementos_criticos": ["docente", "asignatura", "hora"],
        "minimo_elementos": 4
    },
    {
        "nombre": "Solicitud de Prácticas Preprofesionales",
        "descripcion": "Solicitud para prácticas preprofesionales y pasantías (código PAP-01-F-006)",
        "tipo_documento": "ambos",
        "permitir_sin_ocr": True,
        "activa": True,
        "elementos_requeridos": {
            "codigo": ["PAP-01", "codigo", "código"],
            "titulo": ["solicitud", "prácticas", "pasantías", "preprofesionales"],
            "fecha": ["fecha", "de 202", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
            "estudiante": ["estudiante", "nombre", "semestre", "carrera", "ingeneria", "software"],
            "cedula": ["cedula", "cédula", "identidad", "ci", "ruc"],
            "periodo": ["2026", "2025", "2024", "periodo académico", "2026-"],
            "firma": ["firma", "firmado", "rúbrica", "signed", "signature"]  # Solo firma del ESTUDIANTE
        },
        "elementos_criticos": ["codigo", "fecha", "estudiante", "cedula", "firma"],  # Críticos: código, fecha, estudiante, cédula, FIRMA DEL ESTUDIANTE
        "minimo_elementos": 5  # Requiere 5 de 6 (estricto pero realista)
    }
]

def load_templates():
    """Carga las plantillas iniciales en la BD"""
    from documents.models import FormatTemplate
    
    # Primero, eliminar la plantilla antigua si existe (migración)
    FormatTemplate.objects.filter(nombre="Horario del Docente - Escaneado").delete()
    
    for template_data in TEMPLATES:
        obj, created = FormatTemplate.objects.get_or_create(
            nombre=template_data["nombre"],
            defaults={
                "descripcion": template_data["descripcion"],
                "tipo_documento": template_data["tipo_documento"],
                "permitir_sin_ocr": template_data["permitir_sin_ocr"],
                "activa": template_data["activa"],
                "elementos_requeridos": template_data["elementos_requeridos"],
            }
        )
        # Guardar metadatos adicionales
        obj.elementos_requeridos = template_data["elementos_requeridos"]
        # Guardar elementos críticos en metadata
        if "elementos_criticos" in template_data:
            obj.elementos_requeridos["__elementos_criticos__"] = template_data["elementos_criticos"]
        if "minimo_elementos" in template_data:
            obj.elementos_requeridos["__minimo_elementos__"] = template_data["minimo_elementos"]
        obj.save()
        
        if created:
            print(f"✅ Plantilla creada: {obj.nombre}")
        else:
            print(f"🔄 Plantilla actualizada: {obj.nombre}")

if __name__ == "__main__":
    load_templates()
