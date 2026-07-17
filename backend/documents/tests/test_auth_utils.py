"""
Tests for auth_utils: utility functions for authentication and profile management.
"""
from django.test import TestCase
from django.contrib.auth.models import User

from documents.auth_utils import (
    normalizar_rol_institucional,
    generar_contrasena_desde_email,
    validar_email_basico,
    validar_nombre_apellido,
    generar_contrasena_temporal,
    crear_o_actualizar_perfil,
    construir_nombre_completo,
    ROL_INSTITUCIONAL_DEFAULT,
)
from documents.models import UserProfile


class NormalizarRolInstitucionalTest(TestCase):
    """Tests for normalizar_rol_institucional()."""

    def test_rol_administrador(self):
        self.assertEqual(normalizar_rol_institucional('administrador'), 'administrador')

    def test_rol_asistente_calidad(self):
        self.assertEqual(normalizar_rol_institucional('asistente_calidad'), 'asistente_calidad')

    def test_rol_personal(self):
        self.assertEqual(normalizar_rol_institucional('personal'), 'personal')

    def test_rol_case_insensitive(self):
        self.assertEqual(normalizar_rol_institucional('ADMINISTRADOR'), 'administrador')
        self.assertEqual(normalizar_rol_institucional('Personal'), 'personal')

    def test_rol_with_whitespace(self):
        self.assertEqual(normalizar_rol_institucional('  personal  '), 'personal')

    def test_rol_invalid_defaults_to_personal(self):
        self.assertEqual(normalizar_rol_institucional('estudiante'), ROL_INSTITUCIONAL_DEFAULT)
        self.assertEqual(normalizar_rol_institucional('docente'), ROL_INSTITUCIONAL_DEFAULT)
        self.assertEqual(normalizar_rol_institucional(''), ROL_INSTITUCIONAL_DEFAULT)
        self.assertEqual(normalizar_rol_institucional(None), ROL_INSTITUCIONAL_DEFAULT)


class GenerarContrasenaDesdeEmailTest(TestCase):
    """Tests for generar_contrasena_desde_email()."""

    def test_email_simple(self):
        self.assertEqual(generar_contrasena_desde_email('juan@uleam.edu.ec'), 'juan')

    def test_email_con_puntos(self):
        self.assertEqual(generar_contrasena_desde_email('juan.perez@uleam.edu.ec'), 'juanperez')

    def test_email_multiple_puntos(self):
        self.assertEqual(generar_contrasena_desde_email('juan.m.perez@uleam.edu.ec'), 'juanmperez')

    def test_email_uppercase(self):
        self.assertEqual(generar_contrasena_desde_email('JUAN.PEREZ@ULEAM.EDU.EC'), 'juanperez')

    def test_email_with_whitespace(self):
        self.assertEqual(generar_contrasena_desde_email('  juan.perez@uleam.edu.ec  '), 'juanperez')

    def test_email_none_returns_empty(self):
        self.assertEqual(generar_contrasena_desde_email(None), '')

    def test_email_empty_returns_empty(self):
        self.assertEqual(generar_contrasena_desde_email(''), '')


class ValidarEmailBasicoTest(TestCase):
    """Tests for validar_email_basico()."""

    def test_email_valido(self):
        self.assertTrue(validar_email_basico('juan@uleam.edu.ec'))

    def test_email_con_puntos(self):
        self.assertTrue(validar_email_basico('juan.perez@uleam.edu.ec'))

    def test_email_sin_arroba(self):
        self.assertFalse(validar_email_basico('juanuleam.edu.ec'))

    def test_email_sin_dominio(self):
        self.assertFalse(validar_email_basico('juan@'))

    def test_email_vacio(self):
        self.assertFalse(validar_email_basico(''))

    def test_email_none(self):
        self.assertFalse(validar_email_basico(None))

    def test_email_con_espacios(self):
        self.assertTrue(validar_email_basico('  juan@uleam.edu.ec  '))


class ValidarNombreApellidoTest(TestCase):
    """Tests for validar_nombre_apellido()."""

    def test_nombre_valido(self):
        self.assertTrue(validar_nombre_apellido('Juan'))

    def test_nombre_con_tildes(self):
        self.assertTrue(validar_nombre_apellido('María José'))

    def test_nombre_con_guion(self):
        self.assertTrue(validar_nombre_apellido('María-José'))

    def test_nombre_con_apostrofe(self):
        self.assertTrue(validar_nombre_apellido("O'Brien"))

    def test_nombre_con_numeros(self):
        self.assertFalse(validar_nombre_apellido('Juan123'))

    def test_nombre_vacio(self):
        self.assertFalse(validar_nombre_apellido(''))

    def test_nombre_none(self):
        self.assertFalse(validar_nombre_apellido(None))

    def test_nombre_solo_espacios(self):
        self.assertFalse(validar_nombre_apellido('   '))


class GenerarContrasenaTemporalTest(TestCase):
    """Tests for generar_contrasena_temporal()."""

    def test_longitud_default(self):
        password = generar_contrasena_temporal()
        self.assertEqual(len(password), 12)

    def test_longitud_custom(self):
        password = generar_contrasena_temporal(longitud=8)
        self.assertEqual(len(password), 8)

    def test_contiene_letras_y_numeros(self):
        password = generar_contrasena_temporal()
        self.assertTrue(any(c.isalpha() for c in password))
        self.assertTrue(any(c.isdigit() for c in password))

    def test_diferentes_generaciones_son_diferentes(self):
        passwords = {generar_contrasena_temporal() for _ in range(10)}
        self.assertGreater(len(passwords), 1)


class ConstruirNombreCompletoTest(TestCase):
    """Tests for construir_nombre_completo()."""

    def test_nombre_apellido(self):
        self.assertEqual(construir_nombre_completo('Juan', 'Pérez'), 'Juan Pérez')

    def test_con_espacios_extras(self):
        self.assertEqual(construir_nombre_completo('  Juan  ', '  Pérez  '), 'Juan Pérez')

    def test_solo_nombre(self):
        self.assertEqual(construir_nombre_completo('Juan', ''), 'Juan')

    def test_solo_apellido(self):
        self.assertEqual(construir_nombre_completo('', 'Pérez'), 'Pérez')

    def test_ambos_vacios(self):
        self.assertEqual(construir_nombre_completo('', ''), '')


class CrearActualizarPerfilTest(TestCase):
    """Tests for crear_o_actualizar_perfil()."""

    def setUp(self):
        self.user = User.objects.create_user(
            username='test@uleam.edu.ec',
            email='test@uleam.edu.ec',
            password='testpass123',
        )

    def test_crear_perfil_nuevo(self):
        perfil, created = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez',
            rol_institucional='personal',
        )
        self.assertTrue(created)
        self.assertEqual(perfil.nombre_completo, 'Juan Pérez')
        self.assertEqual(perfil.rol_institucional, 'personal')
        self.assertEqual(perfil.usuario, self.user)

    def test_permisos_por_defecto_personal(self):
        perfil, _ = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez',
            rol_institucional='personal',
        )
        self.assertTrue(perfil.puede_validar)
        self.assertTrue(perfil.puede_repositorio)
        self.assertFalse(perfil.puede_dashboard_visual)
        self.assertFalse(perfil.puede_gestionar_usuarios)

    def test_permisos_por_defecto_administrador(self):
        perfil, _ = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Admin User',
            rol_institucional='administrador',
        )
        self.assertTrue(perfil.puede_validar)
        self.assertTrue(perfil.puede_repositorio)
        self.assertTrue(perfil.puede_dashboard_visual)
        self.assertTrue(perfil.puede_gestionar_usuarios)

    def test_permisos_por_defecto_asistente_calidad(self):
        perfil, _ = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Asistente User',
            rol_institucional='asistente_calidad',
        )
        self.assertTrue(perfil.puede_validar)
        self.assertTrue(perfil.puede_repositorio)
        self.assertTrue(perfil.puede_dashboard_visual)
        self.assertFalse(perfil.puede_gestionar_usuarios)

    def test_actualizar_perfil_existente(self):
        crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez',
            rol_institucional='personal',
        )
        perfil, created = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez Actualizado',
            rol_institucional='administrador',
        )
        self.assertFalse(created)
        self.assertEqual(perfil.nombre_completo, 'Juan Pérez Actualizado')
        self.assertEqual(perfil.rol_institucional, 'administrador')
        self.assertTrue(perfil.puede_gestionar_usuarios)

    def test_cedula_opcional(self):
        perfil, _ = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez',
            cedula='1234567890',
        )
        self.assertEqual(perfil.cedula, '1234567890')

    def test_correo_personal(self):
        perfil, _ = crear_o_actualizar_perfil(
            usuario=self.user,
            nombre_completo='Juan Pérez',
            correo_personal='juan@gmail.com',
        )
        self.assertEqual(perfil.correo_personal, 'juan@gmail.com')
