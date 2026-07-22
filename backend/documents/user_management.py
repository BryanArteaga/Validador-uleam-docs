"""
Vistas para gestión de usuarios (CRUD con desactivación).
Solo administradores y asistentes de calidad pueden gestionar usuarios.
"""
from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import asignar_permisos_por_rol
from .auth_utils import (
    construir_nombre_completo,
    crear_o_actualizar_perfil,
    generar_contrasena_desde_email,
    normalizar_rol_institucional,
    validar_nombre_apellido,
    validar_email_basico,
)


def _serialize_user(usuario, perfil=None):
    """Serializa un usuario y su perfil para la respuesta JSON."""
    if perfil is None:
        perfil = getattr(usuario, 'perfil_uleam', None)
    return {
        'id': usuario.id,
        'username': usuario.username,
        'email': usuario.email,
        'first_name': usuario.first_name,
        'last_name': usuario.last_name,
        'nombre_completo': perfil.nombre_completo if perfil else f'{usuario.first_name} {usuario.last_name}'.strip(),
        'cedula': perfil.cedula if perfil else None,
        'rol': perfil.rol_institucional if perfil else 'personal',
        'is_active': usuario.is_active,
        'puede_validar': perfil.puede_validar if perfil else False,
        'puede_repositorio': perfil.puede_repositorio if perfil else False,
        'puede_dashboard_visual': perfil.puede_dashboard_visual if perfil else False,
        'puede_gestionar_usuarios': perfil.puede_gestionar_usuarios if perfil else False,
        'puede_formatos': perfil.puede_formatos if perfil else False,
        'must_change_password': perfil.must_change_password if perfil else False,
        'fecha_creacion': perfil.fecha_creacion.isoformat() if perfil else None,
    }


def _get_user_profile(request):
    """Obtiene el UserProfile del usuario autenticado."""
    return getattr(request.user, 'perfil_uleam', None)


def _check_can_manage(request, target_rol=None):
    """
    Verifica si el usuario autenticado puede gestionar usuarios.
    - administrador: puede crear cualquier rol
    - asistente_calidad: puede crear asistente_calidad y personal
    - personal: no puede crear usuarios
    Si se especifica target_rol, valida que el solicitante tenga permiso para crear ese rol.
    """
    perfil = _get_user_profile(request)
    if not perfil:
        return False, 'Perfil no encontrado.'

    rol = perfil.rol_institucional

    if rol == 'administrador':
        return True, ''

    if rol == 'asistente_calidad':
        if target_rol and target_rol == 'administrador':
            return False, 'Solo un administrador puede crear otros administradores.'
        return True, ''

    return False, 'No tiene permisos para gestionar usuarios.'


class UserManagementView(APIView):
    """Endpoint para listar y crear usuarios."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        """Lista todos los usuarios con sus perfiles."""
        can_manage, msg = _check_can_manage(request)
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        usuarios = User.objects.select_related('perfil_uleam').all().order_by('-date_joined')
        data = []
        for u in usuarios:
            perfil = getattr(u, 'perfil_uleam', None)
            data.append(_serialize_user(u, perfil))

        return Response({'usuarios': data}, status=status.HTTP_200_OK)

    def post(self, request):
        """Crea un nuevo usuario con correo manual y contraseña por defecto."""
        can_manage, msg = _check_can_manage(request, target_rol=request.data.get('rol', 'personal'))
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        nombres = (request.data.get('nombres') or '').strip()
        apellidos = (request.data.get('apellidos') or '').strip()
        correo = (request.data.get('correo_institucional') or '').strip().lower()
        rol = normalizar_rol_institucional(request.data.get('rol', 'personal'))
        cedula = (request.data.get('cedula') or '').strip()

        # Validaciones
        errores = {}
        if not nombres or not validar_nombre_apellido(nombres):
            errores['nombres'] = 'Los nombres son obligatorios y no deben contener números.'
        if not apellidos or not validar_nombre_apellido(apellidos):
            errores['apellidos'] = 'Los apellidos son obligatorios y no deben contener números.'
        if not correo or not validar_email_basico(correo):
            errores['correo_institucional'] = 'El correo no tiene un formato válido.'
        elif User.objects.filter(username=correo).exists():
            errores['correo_institucional'] = 'Este correo ya está registrado.'
        if errores:
            return Response(errores, status=status.HTTP_400_BAD_REQUEST)

        nombre_completo = construir_nombre_completo(nombres, apellidos)
        contrasena_default = generar_contrasena_desde_email(correo)

        usuario = User.objects.create_user(
            username=correo,
            email=correo,
            password=contrasena_default,
            first_name=nombres,
            last_name=apellidos,
        )

        perfil, _ = crear_o_actualizar_perfil(
            usuario=usuario,
            nombre_completo=nombre_completo,
            rol_institucional=rol,
            cedula=cedula if cedula else None,
        )

        return Response(
            {
                'message': 'Usuario creado correctamente.',
                'usuario': _serialize_user(usuario, perfil),
                'contrasena_default': contrasena_default,
            },
            status=status.HTTP_201_CREATED,
        )


class UserDetailView(APIView):
    """Endpoint para obtener, actualizar o desactivar un usuario específico."""
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        """Obtiene los datos de un usuario."""
        can_manage, msg = _check_can_manage(request)
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        try:
            usuario = User.objects.select_related('perfil_uleam').get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

        perfil = getattr(usuario, 'perfil_uleam', None)
        return Response(_serialize_user(usuario, perfil), status=status.HTTP_200_OK)

    def patch(self, request, user_id):
        """Actualiza datos y permisos de un usuario."""
        can_manage, msg = _check_can_manage(request)
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        try:
            usuario = User.objects.select_related('perfil_uleam').get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

        perfil = getattr(usuario, 'perfil_uleam', None)
        if not perfil:
            return Response({'error': 'Perfil no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

        # Actualizar datos básicos
        nombres = (request.data.get('nombres') or '').strip()
        apellidos = (request.data.get('apellidos') or '').strip()
        cedula = request.data.get('cedula')
        correo_personal = request.data.get('correo_personal')
        correo_institucional = (request.data.get('correo_institucional') or '').strip().lower()

        # Actualizar correo institucional (username + email en Django User)
        if correo_institucional:
            if not validar_email_basico(correo_institucional):
                return Response({'correo_institucional': 'El correo no tiene un formato válido.'}, status=status.HTTP_400_BAD_REQUEST)
            if User.objects.filter(username=correo_institucional).exclude(id=usuario.id).exists():
                return Response({'correo_institucional': 'Este correo ya está registrado.'}, status=status.HTTP_400_BAD_REQUEST)
            usuario.username = correo_institucional
            usuario.email = correo_institucional

        if nombres:
            if not validar_nombre_apellido(nombres):
                return Response({'nombres': 'Nombres no válidos.'}, status=status.HTTP_400_BAD_REQUEST)
            usuario.first_name = nombres
            perfil.nombre_completo = construir_nombre_completo(nombres, apellidos or usuario.last_name)
        if apellidos:
            if not validar_nombre_apellido(apellidos):
                return Response({'apellidos': 'Apellidos no válidos.'}, status=status.HTTP_400_BAD_REQUEST)
            usuario.last_name = apellidos
            perfil.nombre_completo = construir_nombre_completo(usuario.first_name, apellidos)

        if cedula is not None:
            perfil.cedula = cedula.strip() if cedula else None
        if correo_personal is not None:
            perfil.correo_personal = correo_personal

        # Actualizar rol y permisos por defecto si cambia el rol
        nuevo_rol = request.data.get('rol')
        if nuevo_rol:
            nuevo_rol = normalizar_rol_institucional(nuevo_rol)
            # Solo admin puede asignar rol de administrador
            if nuevo_rol == 'administrador' and perfil.rol_institucional != 'administrador':
                mi_perfil = _get_user_profile(request)
                if not mi_perfil or mi_perfil.rol_institucional != 'administrador':
                    return Response({'error': 'Solo un administrador puede asignar el rol de administrador.'}, status=status.HTTP_403_FORBIDDEN)
            perfil.rol_institucional = nuevo_rol
            # Aplicar permisos por defecto del nuevo rol
            permisos_default = asignar_permisos_por_rol(nuevo_rol)
            perfil.puede_validar = permisos_default['puede_validar']
            perfil.puede_repositorio = permisos_default['puede_repositorio']
            perfil.puede_dashboard_visual = permisos_default['puede_dashboard_visual']
            perfil.puede_gestionar_usuarios = permisos_default['puede_gestionar_usuarios']
            perfil.puede_formatos = permisos_default['puede_formatos']

        # Actualizar permisos individuales (solo si se envían explícitamente)
        permisos_campos = ['puede_validar', 'puede_repositorio', 'puede_dashboard_visual', 'puede_gestionar_usuarios', 'puede_formatos']
        for campo in permisos_campos:
            if campo in request.data:
                setattr(perfil, campo, bool(request.data[campo]))

        usuario.save()
        perfil.save()

        return Response(_serialize_user(usuario, perfil), status=status.HTTP_200_OK)

    def delete(self, request, user_id):
        """Desactiva un usuario (no elimina, para mantener auditoría)."""
        can_manage, msg = _check_can_manage(request)
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        try:
            usuario = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

        if usuario.id == request.user.id:
            return Response({'error': 'No puede desactivar su propia cuenta.'}, status=status.HTTP_400_BAD_REQUEST)

        usuario.is_active = False
        usuario.save(update_fields=['is_active'])

        return Response({'message': 'Usuario desactivado correctamente.'}, status=status.HTTP_200_OK)


class UserActivateView(APIView):
    """Endpoint para reactivar un usuario desactivado."""
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        can_manage, msg = _check_can_manage(request)
        if not can_manage:
            return Response({'error': msg}, status=status.HTTP_403_FORBIDDEN)

        try:
            usuario = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({'error': 'Usuario no encontrado.'}, status=status.HTTP_404_NOT_FOUND)

        usuario.is_active = True
        usuario.save(update_fields=['is_active'])

        return Response({'message': 'Usuario activado correctamente.'}, status=status.HTTP_200_OK)
