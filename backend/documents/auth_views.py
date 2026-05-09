"""
Vistas de autenticación para ULEAM.
"""
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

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
        serializer = RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        return Response(
            {
                'message': 'Registro completado. Las credenciales temporales se mostrarán aquí por ahora y luego se enviarán por correo institucional.',
                'correo_institucional': result['usuario'].email,
                'cedula': result['cedula'],
                'must_change_password': True,
                'temp_password_expires_at': result['perfil'].temp_password_expires_at,
                'temporary_password': result['contrasena_temporal'],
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
