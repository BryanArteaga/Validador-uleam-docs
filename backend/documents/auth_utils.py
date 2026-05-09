"""
Utilidades para autenticación y gestión de perfiles ULEAM
"""
import re
from django.contrib.auth.models import User
from .models import UserProfile


def extraer_cedula_de_email(email: str) -> str:
    """
    Extrae la cédula del email institucional ULEAM.
    Formato esperado: e<cedula>@live.uleam.edu.ec
    
    Args:
        email: Email institucional del estudiante
    
    Returns:
        cedula (string sin la 'e')
    """
    # Buscar el patrón: e + números antes del @
    match = re.match(r'e(\d+)@', email)
    if match:
        return match.group(1)
    return None


def crear_o_actualizar_perfil(
    usuario: User,
    nombre_completo: str,
    carrera: str,
    celular: str = None,
    correo_personal: str = None
) -> tuple:
    """
    Crea o actualiza el perfil ULEAM de un usuario
    
    Args:
        usuario: User instance
        nombre_completo: Nombre del estudiante
        carrera: Código de carrera (TI, AGRONE, AGROPE)
        celular: Número de celular (opcional)
        correo_personal: Correo personal (opcional)
    
    Returns:
        tuple: (UserProfile instance, created: bool)
    
    Raises:
        ValueError: Si no se puede extraer cédula del email
    """
    cedula = extraer_cedula_de_email(usuario.email)
    
    if not cedula:
        raise ValueError(f"No se pudo extraer cédula del email: {usuario.email}")
    
    # FCVT es la única facultad por ahora
    facultad = 'FCVT'
    
    perfil, created = UserProfile.objects.update_or_create(
        usuario=usuario,
        defaults={
            'nombre_completo': nombre_completo,
            'cedula': cedula,
            'email_institucional': usuario.email,
            'carrera': carrera,
            'facultad': facultad,
            'celular': celular or '',
            'correo_personal': correo_personal or '',
        }
    )
    
    return perfil, created


def obtener_periodo_actual() -> str:
    """
    Retorna el período académico actual basado en la fecha.
    Formato: 2026-1 (año-semestre)
    
    Semestre 1: Enero - Junio
    Semestre 2: Julio - Diciembre
    
    Returns:
        str: Período en formato YYYY-S
    """
    from datetime import datetime
    
    hoy = datetime.now()
    año = hoy.year
    mes = hoy.month
    
    if mes <= 6:
        semestre = 1
    else:
        semestre = 2
    
    return f"{año}-{semestre}"


def obtener_numero_secuencial_documento(facultad: str, carrera: str) -> int:
    """
    Obtiene el próximo número secuencial para un documento PPP.
    
    Args:
        facultad: Código de facultad
        carrera: Código de carrera
    
    Returns:
        int: Número secuencial (001, 002, 003...)
    """
    from .models import GeneratedDocument
    from datetime import datetime
    
    # Contar documentos de este año, facultad y carrera
    año_actual = datetime.now().year
    
    ultimo = GeneratedDocument.objects.filter(
        codigo__startswith=f"{facultad}-{carrera}-PPP-"
    ).order_by('-codigo').first()
    
    if not ultimo:
        return 1
    
    # Extraer número del código (FCVT-TI-PPP-001 → 001)
    try:
        numero = int(ultimo.codigo.split('-')[-1])
        return numero + 1
    except:
        return 1


def generar_codigo_documento(facultad: str, carrera: str) -> str:
    """
    Genera código dinámico para documento PPP.
    Formato: FCVT-TI-PPP-001
    
    Args:
        facultad: Código de facultad (ej: FCVT)
        carrera: Código de carrera (ej: TI, AGRONE, AGROPE)
    
    Returns:
        str: Código formateado
    """
    numero = obtener_numero_secuencial_documento(facultad, carrera)
    return f"{facultad}-{carrera}-PPP-{numero:03d}"
