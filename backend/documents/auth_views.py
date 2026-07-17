"""
Vistas de autenticación para ULEAM.
"""
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from django.contrib.auth.models import User
from datetime import timedelta
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
import logging

logger = logging.getLogger(__name__)

from .auth_serializers import ChangePasswordSerializer, LoginSerializer, RegistrationSerializer
from .auth_utils import generar_contrasena_temporal


def _build_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        usuario = result['usuario']
        perfil = result['perfil']
        contrasena_default = result['contrasena_default']

        return Response(
            {
                'message': 'Usuario creado correctamente.',
                'correo_institucional': usuario.email,
                'contrasena_default': contrasena_default,
                'must_change_password': True,
                'usuario': {
                    'id': usuario.id,
                    'username': usuario.username,
                    'email': usuario.email,
                    'nombre_completo': perfil.nombre_completo,
                    'rol': perfil.rol_institucional,
                },
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        usuario = serializer.validated_data['usuario']
        perfil = serializer.validated_data.get('perfil')

        tokens = _build_tokens(usuario)

        permisos = {}
        if perfil:
            permisos = perfil.dict_permisos()

        return Response(
            {
                'message': 'Inicio de sesión correcto.' + (' Cambie la contraseña temporal al entrar por primera vez.' if perfil and perfil.must_change_password else ''),
                'tokens': tokens,
                'must_change_password': bool(perfil.must_change_password) if perfil else False,
                'usuario': {
                    'id': usuario.id,
                    'username': usuario.username,
                    'email': usuario.email,
                    'nombre_completo': perfil.nombre_completo if perfil else f'{usuario.first_name} {usuario.last_name}'.strip(),
                    'cedula': perfil.cedula if perfil else None,
                    'rol': perfil.rol_institucional if perfil else 'personal',
                    'is_staff': usuario.is_staff,
                    'is_superuser': usuario.is_superuser,
                },
                'permisos': permisos,
            },
            status=status.HTTP_200_OK,
        )


class ResendTemporaryPasswordView(APIView):
    permission_classes = [AllowAny]
    RESEND_COOLDOWN_SECONDS = 300

    def post(self, request):
        correo = request.data.get('correo_institucional', '').lower().strip()

        if not correo:
            return Response(
                {'error': 'El correo institucional es requerido'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user = User.objects.get(email=correo)
            perfil = getattr(user, 'perfil_uleam', None)

            if not perfil:
                return Response(
                    {'error': 'Usuario no registrado correctamente'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            temp_password = generar_contrasena_temporal()
            user.set_password(temp_password)
            user.save(update_fields=['password'])

            perfil.temp_password_expires_at = timezone.now() + timedelta(hours=24)
            perfil.save(update_fields=['temp_password_expires_at', 'fecha_actualizacion'])

            try:
                send_mail(
                    subject='Reenvío de Contraseña Temporal - ULEAM',
                    message=f'Tu nueva contraseña temporal es: {temp_password}\n\nEsta contraseña vencerá en 24 horas.',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[correo],
                    fail_silently=False,
                )
            except Exception as exc:
                logger.error(f'Error al reenviar contraseña para {correo}: {exc}')
                return Response(
                    {'error': 'No se pudo enviar el correo de reenvío.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            return Response(
                {'message': 'Se ha reenviado la contraseña temporal al correo institucional.', 'correo': correo},
                status=status.HTTP_200_OK,
            )

        except User.DoesNotExist:
            return Response(
                {'error': 'Si el correo está registrado, recibirás la contraseña temporal.'},
                status=status.HTTP_200_OK,
            )


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        user = request.user
        new_password = serializer.validated_data['new_password']
        user.set_password(new_password)
        user.save(update_fields=['password'])

        perfil = getattr(user, 'perfil_uleam', None)
        if perfil:
            perfil.must_change_password = False
            perfil.temp_password_expires_at = None
            perfil.save(update_fields=['must_change_password', 'temp_password_expires_at', 'fecha_actualizacion'])

        return Response(
            {'message': 'Contraseña actualizada correctamente.'},
            status=status.HTTP_200_OK,
        )
