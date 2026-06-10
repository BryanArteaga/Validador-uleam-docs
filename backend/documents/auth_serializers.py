"""
Serializers para autenticación ULEAM.
"""
from datetime import timedelta
import logging

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import serializers

logger = logging.getLogger(__name__)

from .auth_utils import (
    construir_nombre_completo,
    crear_o_actualizar_perfil,
    extraer_cedula_de_email,
    generar_contrasena_temporal,
    validar_correo_acceso,
    validar_email_institucional,
    validar_nombre_apellido,
)
from .models import UserProfile


class RegistrationSerializer(serializers.Serializer):
    nombres = serializers.CharField(max_length=150)
    apellidos = serializers.CharField(max_length=150)
    correo_institucional = serializers.CharField(max_length=255)
    carrera = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_nombres(self, value):
        logger.info(f"Validando nombres: '{value}'")
        if not validar_nombre_apellido(value):
            logger.warning(f"Validación de nombres falló para: '{value}'")
            raise serializers.ValidationError('Los nombres son obligatorios.')
        return value.strip()

    def validate_apellidos(self, value):
        logger.info(f"Validando apellidos: '{value}'")
        if not validar_nombre_apellido(value):
            logger.warning(f"Validación de apellidos falló para: '{value}'")
            raise serializers.ValidationError('Los apellidos son obligatorios.')
        return value.strip()

    def validate_correo_institucional(self, value):
        logger.info(f"Validando correo: '{value}'")
        if not validar_email_institucional(value):
            logger.warning(f"Email no tiene formato ULEAM: '{value}'")
            raise serializers.ValidationError(
                'El correo debe tener el formato e<numero_de_cedula>@live.uleam.edu.ec.'
            )

        cedula = extraer_cedula_de_email(value)
        if cedula is None:
            logger.warning(f"No se pudo extraer cédula de: '{value}'")
            raise serializers.ValidationError('No se pudo extraer la cédula desde el correo institucional.')

        # Verificar si el usuario ya existe
        if User.objects.filter(username=value.strip().lower()).exists():
            logger.warning(f"Usuario ya registrado: '{value}'")
            raise serializers.ValidationError('Este usuario ya está registrado.')

        logger.info(f"Correo validado exitosamente. Cédula: {cedula}")
        return value.strip().lower()

    def create(self, validated_data):
        correo_institucional = validated_data['correo_institucional']
        nombres = validated_data['nombres']
        apellidos = validated_data['apellidos']
        carrera = validated_data.get('carrera', '')

        cedula = extraer_cedula_de_email(correo_institucional)
        nombre_completo = construir_nombre_completo(nombres, apellidos)
        contrasena_temporal = generar_contrasena_temporal()

        usuario = User.objects.create_user(
            username=correo_institucional,
            email=correo_institucional,
            password=contrasena_temporal,
            first_name=nombres.strip(),
            last_name=apellidos.strip(),
        )

        perfil, _ = crear_o_actualizar_perfil(
            usuario=usuario,
            nombre_completo=nombre_completo,
            carrera=carrera,
            rol_institucional='estudiante',
        )

        perfil.must_change_password = True
        perfil.temp_password_expires_at = timezone.now() + timedelta(hours=24)
        perfil.password_changed_at = None
        perfil.save(update_fields=['must_change_password', 'temp_password_expires_at', 'password_changed_at', 'fecha_actualizacion'])

        return {
            'usuario': usuario,
            'perfil': perfil,
            'cedula': cedula,
            'contrasena_temporal': contrasena_temporal,
        }


class LoginSerializer(serializers.Serializer):
    correo_institucional = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True)

    def validate_correo_institucional(self, value):
        if not validar_correo_acceso(value):
            raise serializers.ValidationError(
                'El correo debe ser institucional ULEAM: e<cedula>@live.uleam.edu.ec o nombre.apellido@uleam.edu.ec.'
            )

        return value.strip().lower()

    def validate(self, attrs):
        correo_institucional = attrs.get('correo_institucional')
        password = attrs.get('password')

        usuario = authenticate(username=correo_institucional, password=password)
        if not usuario:
            if not User.objects.filter(username=correo_institucional).exists():
                raise serializers.ValidationError({
                    'correo_institucional': 'Usuario no registrado. Debe registrarse primero.'
                })
            raise serializers.ValidationError({'password': 'Credenciales inválidas.'})

        try:
            perfil = usuario.perfil_uleam
        except UserProfile.DoesNotExist:
            perfil = None

        if perfil and perfil.must_change_password and perfil.temp_password_expires_at:
            if timezone.now() > perfil.temp_password_expires_at:
                raise serializers.ValidationError({
                    'password': 'La contraseña temporal expiró. Solicite una nueva.'
                })

        attrs['usuario'] = usuario
        attrs['perfil'] = perfil
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        user = self.context['request'].user
        current_password = attrs.get('current_password')
        new_password = attrs.get('new_password')
        confirm_password = attrs.get('confirm_password')

        if not user.check_password(current_password):
            raise serializers.ValidationError({'current_password': 'La contraseña actual no es correcta.'})

        if new_password != confirm_password:
            raise serializers.ValidationError({'confirm_password': 'Las contraseñas no coinciden.'})

        if current_password == new_password:
            raise serializers.ValidationError({'new_password': 'La nueva contraseña debe ser diferente.'})

        return attrs
