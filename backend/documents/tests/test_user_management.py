"""
Tests for user_management: CRUD, permissions, deactivation/activation.
"""
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status

from documents.models import UserProfile
from documents.auth_utils import crear_o_actualizar_perfil


class UserManagementHelperMixin:
    """Mixin to create test users with roles."""

    def setUp(self):
        self.client = APIClient()

        # Admin user
        self.admin_user = User.objects.create_user(
            username='admin@uleam.edu.ec',
            email='admin@uleam.edu.ec',
            password='adminpass123',
        )
        self.admin_perfil = UserProfile.objects.create(
            usuario=self.admin_user,
            nombre_completo='Admin User',
            rol_institucional='administrador',
            puede_gestionar_usuarios=True,
        )

        # Asistente de calidad
        self.asistente_user = User.objects.create_user(
            username='asistente@uleam.edu.ec',
            email='asistente@uleam.edu.ec',
            password='asistentepass123',
        )
        self.asistente_perfil = UserProfile.objects.create(
            usuario=self.asistente_user,
            nombre_completo='Asistente User',
            rol_institucional='asistente_calidad',
            puede_gestionar_usuarios=False,
        )

        # Personal user (no puede gestionar)
        self.personal_user = User.objects.create_user(
            username='personal@uleam.edu.ec',
            email='personal@uleam.edu.ec',
            password='personalpass123',
        )
        self.personal_perfil = UserProfile.objects.create(
            usuario=self.personal_user,
            nombre_completo='Personal User',
            rol_institucional='personal',
            puede_gestionar_usuarios=False,
        )


class UserManagementListViewTest(UserManagementHelperMixin, TestCase):
    """Tests for GET/POST /users/."""

    def test_listar_usuarios_como_admin(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('usuarios', response.data)
        self.assertGreaterEqual(len(response.data['usuarios']), 3)

    def test_listar_usuarios_como_asistente(self):
        self.client.force_authenticate(user=self.asistente_user)
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_listar_usuarios_como_personal_rechazado(self):
        self.client.force_authenticate(user=self.personal_user)
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_listar_usuarios_sin_autenticacion(self):
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_respuesta_contiene_campos_esperados(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/users/')
        user_data = response.data['usuarios'][0]
        required_fields = ['id', 'username', 'email', 'nombre_completo', 'rol', 'is_active',
                          'puede_validar', 'puede_repositorio', 'puede_dashboard_visual',
                          'puede_gestionar_usuarios']
        for field in required_fields:
            self.assertIn(field, user_data)

    def test_crear_usuario_como_admin(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Nuevo',
            'apellidos': 'Usuario',
            'correo_institucional': 'nuevo@uleam.edu.ec',
            'rol': 'personal',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('contrasena_default', response.data)
        self.assertTrue(User.objects.filter(username='nuevo@uleam.edu.ec').exists())

    def test_crear_usuario_como_asistente(self):
        self.client.force_authenticate(user=self.asistente_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Nuevo',
            'apellidos': 'Personal',
            'correo_institucional': 'nuevo2@uleam.edu.ec',
            'rol': 'personal',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_asistente_no_puede_crear_admin(self):
        self.client.force_authenticate(user=self.asistente_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Nuevo',
            'apellidos': 'Admin',
            'correo_institucional': 'nuevoadmin@uleam.edu.ec',
            'rol': 'administrador',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_personal_no_puede_crear_usuarios(self):
        self.client.force_authenticate(user=self.personal_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Nuevo',
            'apellidos': 'Usuario',
            'correo_institucional': 'nuevo3@uleam.edu.ec',
            'rol': 'personal',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_crear_usuario_email_duplicado(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Duplicate',
            'apellidos': 'User',
            'correo_institucional': 'admin@uleam.edu.ec',
            'rol': 'personal',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_crear_usuario_campos_requeridos(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/users/', {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_contrasena_default_generada(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/users/', {
            'nombres': 'Test',
            'apellidos': 'User',
            'correo_institucional': 'testpass@uleam.edu.ec',
            'rol': 'personal',
        }, format='json')
        self.assertEqual(response.data['contrasena_default'], 'testpass')
        user = User.objects.get(username='testpass@uleam.edu.ec')
        self.assertTrue(user.check_password('testpass'))


class UserDetailViewTest(UserManagementHelperMixin, TestCase):
    """Tests for GET/PATCH/DELETE /users/<id>/."""

    def setUp(self):
        super().setUp()
        self.target_user = User.objects.create_user(
            username='target@uleam.edu.ec',
            email='target@uleam.edu.ec',
            password='targetpass123',
        )
        self.target_perfil = UserProfile.objects.create(
            usuario=self.target_user,
            nombre_completo='Target User',
            rol_institucional='personal',
        )

    def test_obtener_usuario_como_admin(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(f'/api/users/{self.target_user.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], 'target@uleam.edu.ec')

    def test_usuario_no_encontrado(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get('/api/users/99999/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_actualizar_permisos(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.patch(f'/api/users/{self.target_user.id}/', {
            'puede_validar': False,
            'puede_dashboard_visual': True,
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.target_perfil.refresh_from_db()
        self.assertFalse(self.target_perfil.puede_validar)
        self.assertTrue(self.target_perfil.puede_dashboard_visual)

    def test_actualizar_rol(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.patch(f'/api/users/{self.target_user.id}/', {
            'rol': 'asistente_calidad',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.target_perfil.refresh_from_db()
        self.assertEqual(self.target_perfil.rol_institucional, 'asistente_calidad')

    def test_actualizar_nombres(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.patch(f'/api/users/{self.target_user.id}/', {
            'nombres': 'Nuevo Nombre',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.target_perfil.refresh_from_db()
        self.assertEqual(self.target_perfil.nombre_completo, 'Nuevo Nombre')

    def test_desactivar_usuario(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(f'/api/users/{self.target_user.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.target_user.refresh_from_db()
        self.assertFalse(self.target_user.is_active)

    def test_no_puede_desactivar_a_si_mismo(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete(f'/api/users/{self.admin_user.id}/')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_usuario_no_encontrado_para_desactivar(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.delete('/api/users/99999/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class UserActivateViewTest(UserManagementHelperMixin, TestCase):
    """Tests for POST /users/<id>/activate/."""

    def setUp(self):
        super().setUp()
        self.inactive_user = User.objects.create_user(
            username='inactive@uleam.edu.ec',
            email='inactive@uleam.edu.ec',
            password='inactivepass123',
            is_active=False,
        )
        self.inactive_perfil = UserProfile.objects.create(
            usuario=self.inactive_user,
            nombre_completo='Inactive User',
            rol_institucional='personal',
        )

    def test_activar_usuario(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(f'/api/users/{self.inactive_user.id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.inactive_user.refresh_from_db()
        self.assertTrue(self.inactive_user.is_active)

    def test_activar_usuario_no_encontrado(self):
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post('/api/users/99999/activate/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_personal_no_puede_activar(self):
        self.client.force_authenticate(user=self.personal_user)
        response = self.client.post(f'/api/users/{self.inactive_user.id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class SoftDeleteAuditTest(UserManagementHelperMixin, TestCase):
    """Tests to verify soft-delete preserves audit trail."""

    def setUp(self):
        super().setUp()
        self.target_user = User.objects.create_user(
            username='target@uleam.edu.ec',
            email='target@uleam.edu.ec',
            password='targetpass123',
        )
        self.target_perfil = UserProfile.objects.create(
            usuario=self.target_user,
            nombre_completo='Target User',
            rol_institucional='personal',
        )

    def test_desactivar_no_elimina_usuario(self):
        self.client.force_authenticate(user=self.admin_user)
        user_id = self.target_user.id
        self.client.delete(f'/api/users/{user_id}/')
        self.assertTrue(User.objects.filter(id=user_id).exists())

    def test_usuario_desactivado_no_puede_login(self):
        self.client.force_authenticate(user=self.admin_user)
        self.client.delete(f'/api/users/{self.target_user.id}/')
        self.target_user.refresh_from_db()
        self.assertFalse(self.target_user.is_active)

    def test_usuario_reactivado_puede_login(self):
        self.client.force_authenticate(user=self.admin_user)
        self.client.delete(f'/api/users/{self.target_user.id}/')
        self.client.post(f'/api/users/{self.target_user.id}/activate/')
        self.target_user.refresh_from_db()
        self.assertTrue(self.target_user.is_active)

    def test_usuario_desactivado_aparece_en_lista(self):
        self.client.force_authenticate(user=self.admin_user)
        self.client.delete(f'/api/users/{self.target_user.id}/')
        response = self.client.get('/api/users/')
        user_ids = [u['id'] for u in response.data['usuarios']]
        self.assertIn(self.target_user.id, user_ids)

    def test_usuario_desactivado_muestra_inactive(self):
        self.client.force_authenticate(user=self.admin_user)
        self.client.delete(f'/api/users/{self.target_user.id}/')
        response = self.client.get(f'/api/users/{self.target_user.id}/')
        self.assertFalse(response.data['is_active'])
