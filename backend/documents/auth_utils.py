"""
Utilidades para autenticación y gestión de perfiles ULEAM
"""
import re
import secrets
import string
from django.contrib.auth.models import User
from .models import UserProfile, asignar_permisos_por_rol


ROL_INSTITUCIONAL_DEFAULT = 'personal'


def normalizar_rol_institucional(valor: str) -> str:
    """Normaliza el rol institucional al conjunto soportado por el sistema."""
    rol = (valor or '').strip().lower()
    if rol in {'administrador', 'asistente_calidad', 'personal'}:
        return rol
    return ROL_INSTITUCIONAL_DEFAULT


def generar_contrasena_desde_email(email: str) -> str:
    """
    Genera la contraseña por defecto a partir del email.
    Toma la parte antes del @ y elimina los puntos.
    Ej: juan.perez@uleam.edu.ec -> juanperez
    """
    username = (email or '').strip().lower().split('@')[0]
    return username.replace('.', '')


def validar_email_basico(email: str) -> bool:
    """Valida que el email tenga un formato válido básico."""
    email_normalizado = (email or '').strip().lower()
    return bool(re.match(r'^[^@]+@[^@]+\.[^@]+$', email_normalizado))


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
    rol_institucional: str = ROL_INSTITUCIONAL_DEFAULT,
    cedula: str = None,
    correo_personal: str = None,
) -> tuple:
    """
    Crea o actualiza el perfil ULEAM de un usuario.

    Returns:
        tuple: (UserProfile instance, created: bool)
    """
    permisos = asignar_permisos_por_rol(normalizar_rol_institucional(rol_institucional))

    perfil, created = UserProfile.objects.update_or_create(
        usuario=usuario,
        defaults={
            'nombre_completo': nombre_completo,
            'cedula': cedula or None,
            'rol_institucional': normalizar_rol_institucional(rol_institucional),
            'facultad': 'FCVT',
            'correo_personal': correo_personal or '',
            'puede_validar': permisos['puede_validar'],
            'puede_repositorio': permisos['puede_repositorio'],
            'puede_dashboard_visual': permisos['puede_dashboard_visual'],
            'puede_gestionar_usuarios': permisos['puede_gestionar_usuarios'],
            'puede_formatos': permisos['puede_formatos'],
        }
    )

    return perfil, created


def construir_nombre_completo(nombres: str, apellidos: str) -> str:
    """Une nombres y apellidos en un solo string limpio."""
    partes = [nombres.strip(), apellidos.strip()]
    return ' '.join(parte for parte in partes if parte)
