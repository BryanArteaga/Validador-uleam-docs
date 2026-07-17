"""
Tests for models: UserProfile, FormatTemplate, Document, DocumentRepository.
"""
from django.test import TestCase
from django.contrib.auth.models import User

from documents.models import (
    UserProfile,
    FormatTemplate,
    Document,
    DocumentRepository,
    ROL_CHOICES,
    asignar_permisos_por_rol,
    CATALOGO_ESTANDARES,
    TIPO_DOCUMENTO_CHOICES,
)


class AsignarPermisosPorRolTest(TestCase):
    """Tests for asignar_permisos_por_rol()."""

    def test_rol_administrador(self):
        permisos = asignar_permisos_por_rol('administrador')
        self.assertTrue(permisos['puede_validar'])
        self.assertTrue(permisos['puede_repositorio'])
        self.assertTrue(permisos['puede_dashboard_visual'])
        self.assertTrue(permisos['puede_gestionar_usuarios'])

    def test_rol_asistente_calidad(self):
        permisos = asignar_permisos_por_rol('asistente_calidad')
        self.assertTrue(permisos['puede_validar'])
        self.assertTrue(permisos['puede_repositorio'])
        self.assertTrue(permisos['puede_dashboard_visual'])
        self.assertFalse(permisos['puede_gestionar_usuarios'])

    def test_rol_personal(self):
        permisos = asignar_permisos_por_rol('personal')
        self.assertTrue(permisos['puede_validar'])
        self.assertTrue(permisos['puede_repositorio'])
        self.assertFalse(permisos['puede_dashboard_visual'])
        self.assertFalse(permisos['puede_gestionar_usuarios'])

    def test_rol_desconocido_default_personal(self):
        permisos = asignar_permisos_por_rol('rol_inexistente')
        # Unknown roles get default permissions (same as base: all True except gestionar)
        self.assertTrue(permisos['puede_validar'])
        self.assertTrue(permisos['puede_dashboard_visual'])
        self.assertFalse(permisos['puede_gestionar_usuarios'])

    def test_rol_vacio(self):
        permisos = asignar_permisos_por_rol('')
        self.assertTrue(permisos['puede_validar'])
        self.assertFalse(permisos['puede_gestionar_usuarios'])


class RolChoicesTest(TestCase):
    """Tests for ROL_CHOICES constant."""

    def test_tres_roles(self):
        self.assertEqual(len(ROL_CHOICES), 3)

    def test_roles_correctos(self):
        role_ids = [r[0] for r in ROL_CHOICES]
        self.assertIn('administrador', role_ids)
        self.assertIn('asistente_calidad', role_ids)
        self.assertIn('personal', role_ids)


class UserProfileTest(TestCase):
    """Tests for UserProfile model."""

    def setUp(self):
        self.user = User.objects.create_user(
            username='test@uleam.edu.ec',
            email='test@uleam.edu.ec',
            password='testpass123',
        )

    def test_crear_perfil(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='personal',
        )
        self.assertEqual(perfil.nombre_completo, 'Test User')
        self.assertEqual(perfil.rol_institucional, 'personal')

    def test_str_representation(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='administrador',
        )
        self.assertEqual(str(perfil), 'Test User (administrador)')

    def test_dict_permisos(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='asistente_calidad',
        )
        permisos = perfil.dict_permisos()
        self.assertIn('puede_validar', permisos)
        self.assertIn('puede_repositorio', permisos)
        self.assertIn('puede_dashboard_visual', permisos)
        self.assertIn('puede_gestionar_usuarios', permisos)
        self.assertTrue(permisos['puede_validar'])
        self.assertFalse(permisos['puede_gestionar_usuarios'])

    def test_one_to_one_relation(self):
        UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='personal',
        )
        self.assertEqual(self.user.perfil_uleam.nombre_completo, 'Test User')

    def test_cedula_unique(self):
        UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            cedula='1234567890',
        )
        user2 = User.objects.create_user(
            username='test2@uleam.edu.ec',
            email='test2@uleam.edu.ec',
            password='testpass123',
        )
        with self.assertRaises(Exception):
            UserProfile.objects.create(
                usuario=user2,
                nombre_completo='Test User 2',
                cedula='1234567890',
            )

    def test_cedula_nullable(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            cedula=None,
        )
        self.assertIsNone(perfil.cedula)

    def test_must_change_password_default(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
        )
        self.assertTrue(perfil.must_change_password)

    def test_permisos_default(self):
        perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='personal',
        )
        # Model defaults: all True except gestionar (False)
        # Role-based defaults are applied by crear_o_actualizar_perfil, not by model alone
        self.assertTrue(perfil.puede_validar)
        self.assertTrue(perfil.puede_repositorio)
        self.assertTrue(perfil.puede_dashboard_visual)
        self.assertFalse(perfil.puede_gestionar_usuarios)


class FormatTemplateTest(TestCase):
    """Tests for FormatTemplate model."""

    def test_crear_template(self):
        template = FormatTemplate.objects.create(
            nombre='Test Template',
            descripcion='Template de prueba',
            elementos_requeridos={'firmas': ['firma']},
            min_firmas=1,
            min_sellos=0,
        )
        self.assertEqual(template.nombre, 'Test Template')
        self.assertTrue(template.activa)

    def test_str_representation(self):
        template = FormatTemplate.objects.create(
            nombre='Test Template',
            elementos_requeridos={},
        )
        self.assertIn('Test Template', str(template))


class CatalogoEstandaresTest(TestCase):
    """Tests for CATALOGO_ESTANDARES constant."""

    def test_es_lista(self):
        self.assertIsInstance(CATALOGO_ESTANDARES, list)

    def test_tiene_ejes(self):
        self.assertGreater(len(CATALOGO_ESTANDARES), 0)

    def test_formato_tuple(self):
        for item in CATALOGO_ESTANDARES:
            self.assertIsInstance(item, tuple)
            self.assertGreaterEqual(len(item), 3)
            eje_id, eje_nombre, estandares = item[0], item[1], item[2]
            self.assertIsInstance(eje_id, str)
            self.assertIsInstance(eje_nombre, str)
            self.assertIsInstance(estandares, list)


class TipoDocumentoChoicesTest(TestCase):
    """Tests for TIPO_DOCUMENTO_CHOICES constant."""

    def test_es_lista(self):
        self.assertIsInstance(TIPO_DOCUMENTO_CHOICES, list)

    def test_tiene_tipos(self):
        self.assertGreater(len(TIPO_DOCUMENTO_CHOICES), 0)

    def test_formato_tuple(self):
        for item in TIPO_DOCUMENTO_CHOICES:
            self.assertIsInstance(item, tuple)
            self.assertEqual(len(item), 2)
