"""
Utilidades para autenticación y gestión de perfiles ULEAM
"""
import re
import secrets
import string
from django.contrib.auth.models import User
from .models import UserProfile


ROL_INSTITUCIONAL_DEFAULT = 'estudiante'


def normalizar_rol_institucional(valor: str) -> str:
    """Normaliza el rol institucional al conjunto soportado por el sistema."""
    rol = (valor or '').strip().lower()
    if rol in {'estudiante', 'docente', 'calidad'}:
        return rol
    return ROL_INSTITUCIONAL_DEFAULT


def extraer_cedula_de_email(email: str) -> str:
    """
    Extrae la cédula del email institucional ULEAM.
    Formato esperado: e<cedula>@live.uleam.edu.ec
    
    Args:
        email: Email institucional del estudiante
    
    Returns:
        cedula (string sin la 'e')
    """
    email_normalizado = (email or '').strip().lower()

    # Buscar el patrón exacto: e + números @live.uleam.edu.ec
    match = re.fullmatch(r'e(\d+)@live\.uleam\.edu\.ec', email_normalizado)
    if match:
        return match.group(1)
    return None


def validar_email_institucional(email: str) -> bool:
    """Valida el formato exacto del correo institucional ULEAM."""
    email_normalizado = (email or '').strip().lower()
    return bool(re.fullmatch(r'e\d+@live\.uleam\.edu\.ec', email_normalizado))


def validar_correo_acceso(email: str) -> bool:
    """Valida correos de acceso para estudiantes y docentes."""
    email_normalizado = (email or '').strip().lower()
    return bool(
        re.fullmatch(r'e\d+@live\.uleam\.edu\.ec', email_normalizado)
        or re.fullmatch(r'[a-záéíóúüñ.\-]+@uleam\.edu\.ec', email_normalizado)
    )


def detectar_tipo_usuario(correo_institucional: str) -> str:
    """
    Detecta automáticamente si el usuario es estudiante o docente por dominio del correo.
    
    Estudiante: e{cedula}@live.uleam.edu.ec
    Docente: nombre.apellido@uleam.edu.ec (pero NO @live.uleam.edu.ec)
    
    Retorna: 'ESTUDIANTE' | 'DOCENTE'
    """
    correo = (correo_institucional or '').lower().strip()
    
    if '@live.uleam.edu.ec' in correo:
        return 'ESTUDIANTE'
    elif '@uleam.edu.ec' in correo:
        return 'DOCENTE'
    
    return 'DESCONOCIDO'


def resolver_rol_institucional(usuario: User, perfil: UserProfile = None) -> str:
    """Resuelve el rol institucional desde perfil y mantiene fallback por dominio."""
    perfil_usuario = perfil
    if perfil_usuario is None:
        perfil_usuario = getattr(usuario, 'perfil_uleam', None)

    if perfil_usuario and getattr(perfil_usuario, 'rol_institucional', None):
        return normalizar_rol_institucional(perfil_usuario.rol_institucional)

    tipo_usuario = detectar_tipo_usuario(getattr(usuario, 'email', ''))
    if tipo_usuario == 'DOCENTE':
        return 'docente'
    if tipo_usuario == 'ESTUDIANTE':
        return 'estudiante'

    return ROL_INSTITUCIONAL_DEFAULT


def validar_nombre_apellido(valor: str) -> bool:
    """Valida que el nombre o apellido no contenga números."""
    texto = (valor or '').strip()
    if not texto:
        return False
    return bool(re.fullmatch(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s'\-]+", texto))


def generar_contrasena_temporal(longitud: int = 12) -> str:
    """Genera una contraseña temporal segura y fácil de dictar."""
    alfabeto = string.ascii_letters + string.digits
    return ''.join(secrets.choice(alfabeto) for _ in range(longitud))


def crear_o_actualizar_perfil(
    usuario: User,
    nombre_completo: str,
    carrera: str,
    rol_institucional: str = ROL_INSTITUCIONAL_DEFAULT,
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
            'rol_institucional': normalizar_rol_institucional(rol_institucional),
            'carrera': carrera,
            'facultad': facultad,
            'celular': celular or '',
            'correo_personal': correo_personal or '',
        }
    )
    
    return perfil, created


def construir_nombre_completo(nombres: str, apellidos: str) -> str:
    """Une nombres y apellidos en un solo string limpio."""
    partes = [nombres.strip(), apellidos.strip()]
    return ' '.join(parte for parte in partes if parte)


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