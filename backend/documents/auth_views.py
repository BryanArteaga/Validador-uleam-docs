"""
Vistas de autenticación para ULEAM.
"""
from django.utils import timezone
from django.core.mail import send_mail
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.tokens import RefreshToken
import logging

logger = logging.getLogger(__name__)

from .auth_serializers import ChangePasswordSerializer, LoginSerializer, RegistrationSerializer


def _build_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        logger.info(f"Datos de registro recibidos: {request.data}")
        serializer = RegistrationSerializer(data=request.data)
        if not serializer.is_valid():
            logger.error(f"Errores de validación: {serializer.errors}")
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        nombre_completo = result['perfil'].nombre_completo
        correo_institucional = result['usuario'].email
        contrasena_temporal = result['contrasena_temporal']

        asunto = 'Credenciales temporales ULEAM'
        mensaje = (
            f'Hola {nombre_completo},\n\n'
            'Tu cuenta institucional ya fue creada.\n\n'
            f'Correo institucional: {correo_institucional}\n'
            f'Contraseña temporal: {contrasena_temporal}\n'
            'Esta contraseña vence en 24 horas.\n\n'
            'Al iniciar sesión, cambia tu contraseña temporal por una personal.'
        )

        try:
            send_mail(
                asunto,
                mensaje,
                None,
                [correo_institucional],
                fail_silently=False,
            )
        except Exception as exc:
            result['usuario'].delete()
            raise ValidationError({'correo_institucional': 'No se pudo enviar el correo institucional con las credenciales temporales.'}) from exc

        return Response(
            {
                'message': 'Registro completado. Se enviaron las credenciales temporales al correo institucional.',
                'correo_institucional': correo_institucional,
                'cedula': result['cedula'],
                'must_change_password': True,
                'temp_password_expires_at': result['perfil'].temp_password_expires_at,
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

        return Response(
            {
                'message': 'Inicio de sesión correcto. Cambie la contraseña temporal al entrar por primera vez.',
                'tokens': tokens,
                'must_change_password': bool(perfil.must_change_password) if perfil else False,
                'usuario': {
                    'id': usuario.id,
                    'username': usuario.username,
                    'email': usuario.email,
                    'nombre_completo': perfil.nombre_completo if perfil else f'{usuario.first_name} {usuario.last_name}'.strip(),
                    'cedula': perfil.cedula if perfil else None,
                    'is_staff': usuario.is_staff,
                    'is_superuser': usuario.is_superuser,
                },
            },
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
            perfil.password_changed_at = timezone.now()
            perfil.save(update_fields=['must_change_password', 'temp_password_expires_at', 'password_changed_at', 'fecha_actualizacion'])

        return Response(
            {'message': 'Contraseña actualizada correctamente.'},
            status=status.HTTP_200_OK,
        )
