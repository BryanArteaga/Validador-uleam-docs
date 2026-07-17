"""
Serializers para autenticación ULEAM.
"""
from datetime import timedelta

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import serializers

from .auth_utils import (
    construir_nombre_completo,
    crear_o_actualizar_perfil,
    generar_contrasena_desde_email,
    validar_email_basico,
    validar_nombre_apellido,
    normalizar_rol_institucional,
)
from .models import UserProfile, ROL_CHOICES


class RegistrationSerializer(serializers.Serializer):
    nombres = serializers.CharField(max_length=150)
    apellidos = serializers.CharField(max_length=150)
    correo_institucional = serializers.EmailField(max_length=255)
    rol = serializers.ChoiceField(choices=ROL_CHOICES, default='personal')
    cedula = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_nombres(self, value):
        if not validar_nombre_apellido(value):
            raise serializers.ValidationError('Los nombres son obligatorios y no deben contener números.')
        return value.strip()

    def validate_apellidos(self, value):
        if not validar_nombre_apellido(value):
            raise serializers.ValidationError('Los apellidos son obligatorios y no deben contener números.')
        return value.strip()

    def validate_correo_institucional(self, value):
        email = value.strip().lower()
        if not validar_email_basico(email):
            raise serializers.ValidationError('El correo no tiene un formato válido.')
        if User.objects.filter(username=email).exists():
            raise serializers.ValidationError('Este usuario ya está registrado.')
        return email

    def validate_rol(self, value):
        return normalizar_rol_institucional(value)

    def create(self, validated_data):
        correo = validated_data['correo_institucional']
        nombres = validated_data['nombres']
        apellidos = validated_data['apellidos']
        rol = validated_data.get('rol', 'personal')
        cedula = validated_data.get('cedula', '')

        nombre_completo = construir_nombre_completo(nombres, apellidos)
        contrasena_default = generar_contrasena_desde_email(correo)

        usuario = User.objects.create_user(
            username=correo,
            email=correo,
            password=contrasena_default,
            first_name=nombres.strip(),
            last_name=apellidos.strip(),
        )

        perfil, _ = crear_o_actualizar_perfil(
            usuario=usuario,
            nombre_completo=nombre_completo,
            rol_institucional=rol,
            cedula=cedula if cedula else None,
        )

        perfil.must_change_password = True
        perfil.temp_password_expires_at = timezone.now() + timedelta(hours=24)
        perfil.save(update_fields=['must_change_password', 'temp_password_expires_at', 'fecha_actualizacion'])

        return {
            'usuario': usuario,
            'perfil': perfil,
            'contrasena_default': contrasena_default,
        }


class LoginSerializer(serializers.Serializer):
    correo_institucional = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True)

    def validate_correo_institucional(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        correo_institucional = attrs.get('correo_institucional')
        password = attrs.get('password')

        usuario = authenticate(username=correo_institucional, password=password)
        if not usuario:
            if not User.objects.filter(username=correo_institucional).exists():
                raise serializers.ValidationError({
                    'correo_institucional': 'Usuario no registrado.'
                })
            raise serializers.ValidationError({'password': 'Credenciales inválidas.'})

        if not usuario.is_active:
            raise serializers.ValidationError({
                'correo_institucional': 'Esta cuenta está desactivada. Contacte al administrador.'
            })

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
