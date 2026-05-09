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
    extraer_cedula_de_email,
    generar_contrasena_temporal,
    validar_email_institucional,
    validar_nombre_apellido,
)
from .models import UserProfile


class RegistrationSerializer(serializers.Serializer):
    nombres = serializers.CharField(max_length=150)
    apellidos = serializers.CharField(max_length=150)
    correo_institucional = serializers.EmailField()
    celular = serializers.CharField(max_length=20, required=False, allow_blank=True)
    correo_personal = serializers.EmailField(required=False, allow_blank=True)
    carrera = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_nombres(self, value):
        if not validar_nombre_apellido(value):
            raise serializers.ValidationError('Los nombres son obligatorios y no pueden contener números.')
        return value.strip()

    def validate_apellidos(self, value):
        if not validar_nombre_apellido(value):
            raise serializers.ValidationError('Los apellidos son obligatorios y no pueden contener números.')
        return value.strip()

    def validate_correo_institucional(self, value):
        if not validar_email_institucional(value):
            raise serializers.ValidationError(
                'El correo debe tener el formato e<numero_de_cedula>@live.uleam.edu.ec.'
            )

        if extraer_cedula_de_email(value) is None:
            raise serializers.ValidationError('No se pudo extraer la cédula desde el correo institucional.')

        return value.strip().lower()

    def create(self, validated_data):
        correo_institucional = validated_data['correo_institucional']
        nombres = validated_data['nombres']
        apellidos = validated_data['apellidos']
        carrera = validated_data.get('carrera', '')
        celular = validated_data.get('celular', '')
        correo_personal = validated_data.get('correo_personal', '')

        if User.objects.filter(username=correo_institucional).exists():
            raise serializers.ValidationError({'correo_institucional': 'Este usuario ya está registrado.'})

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
            celular=celular,
            correo_personal=correo_personal,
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
    correo_institucional = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_correo_institucional(self, value):
        if not validar_email_institucional(value):
            raise serializers.ValidationError(
                'El correo debe tener el formato e<numero_de_cedula>@live.uleam.edu.ec.'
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
