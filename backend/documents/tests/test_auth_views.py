"""
Tests for auth_views: Register, Login, ChangePassword endpoints.
"""
from django.test import TestCase
from django.contrib.auth.models import User
from django.utils import timezone
from datetime import timedelta
from rest_framework.test import APIClient
from rest_framework import status

from documents.models import UserProfile


class RegisterViewTest(TestCase):
    """Tests for POST /auth/register/."""

    def setUp(self):
        self.client = APIClient()
        self.url = '/api/auth/register/'
        self.valid_data = {
            'nombres': 'Juan',
            'apellidos': 'Pérez',
            'correo_institucional': 'juan.perez@uleam.edu.ec',
            'rol': 'personal',
        }

    def test_registro_exitoso(self):
        response = self.client.post(self.url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('contrasena_default', response.data)
        self.assertEqual(response.data['correo_institucional'], 'juan.perez@uleam.edu.ec')
        self.assertTrue(response.data['must_change_password'])

    def test_registro_crea_usuario_y_perfil(self):
        self.client.post(self.url, self.valid_data, format='json')
        user = User.objects.get(username='juan.perez@uleam.edu.ec')
        self.assertTrue(user.check_password('juanperez'))
        perfil = user.perfil_uleam
        self.assertEqual(perfil.nombre_completo, 'Juan Pérez')
        self.assertEqual(perfil.rol_institucional, 'personal')
        self.assertTrue(perfil.must_change_password)
        self.assertIsNotNone(perfil.temp_password_expires_at)

    def test_registro_con_rol_administrador(self):
        data = {**self.valid_data, 'rol': 'administrador'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username='juan.perez@uleam.edu.ec')
        self.assertEqual(user.perfil_uleam.rol_institucional, 'administrador')
        self.assertTrue(user.perfil_uleam.puede_gestionar_usuarios)

    def test_registro_email_duplicado(self):
        self.client.post(self.url, self.valid_data, format='json')
        response = self.client.post(self.url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_registro_campos_requeridos(self):
        response = self.client.post(self.url, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_registro_nombre_con_numeros(self):
        data = {**self.valid_data, 'nombres': 'Juan123'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_registro_email_invalido(self):
        data = {**self.valid_data, 'correo_institucional': 'no-es-email'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_registro_respuesta_incluye_usuario(self):
        response = self.client.post(self.url, self.valid_data, format='json')
        self.assertIn('usuario', response.data)
        self.assertEqual(response.data['usuario']['rol'], 'personal')


class LoginViewTest(TestCase):
    """Tests for POST /auth/login/."""

    def setUp(self):
        self.client = APIClient()
        self.url = '/api/auth/login/'
        # Create user with profile
        self.user = User.objects.create_user(
            username='test@uleam.edu.ec',
            email='test@uleam.edu.ec',
            password='testpass123',
        )
        self.perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='personal',
            must_change_password=False,
        )

    def test_login_exitoso(self):
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('tokens', response.data)
        self.assertIn('access', response.data['tokens'])
        self.assertIn('refresh', response.data['tokens'])
        self.assertIn('permisos', response.data)
        self.assertFalse(response.data['must_change_password'])

    def test_login_retorna_permisos(self):
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        permisos = response.data['permisos']
        self.assertIn('puede_validar', permisos)
        self.assertIn('puede_repositorio', permisos)
        self.assertIn('puede_dashboard_visual', permisos)
        self.assertIn('puede_gestionar_usuarios', permisos)

    def test_login_retorna_datos_usuario(self):
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        user_data = response.data['usuario']
        self.assertEqual(user_data['email'], 'test@uleam.edu.ec')
        self.assertEqual(user_data['rol'], 'personal')
        self.assertEqual(user_data['nombre_completo'], 'Test User')

    def test_login_contrasena_incorrecta(self):
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'wrongpass',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_usuario_no_existe(self):
        response = self.client.post(self.url, {
            'correo_institucional': 'noexiste@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_usuario_desactivado(self):
        self.user.is_active = False
        self.user.save()
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_must_change_password_true(self):
        self.perfil.must_change_password = True
        self.perfil.temp_password_expires_at = timezone.now() + timedelta(hours=24)
        self.perfil.save()
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['must_change_password'])

    def test_login_contrasena_temporal_expirada(self):
        self.perfil.must_change_password = True
        self.perfil.temp_password_expires_at = timezone.now() - timedelta(hours=1)
        self.perfil.save()
        response = self.client.post(self.url, {
            'correo_institucional': 'test@uleam.edu.ec',
            'password': 'testpass123',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class ChangePasswordViewTest(TestCase):
    """Tests for POST /auth/change-password/."""

    def setUp(self):
        self.client = APIClient()
        self.url = '/api/auth/change-password/'
        self.user = User.objects.create_user(
            username='test@uleam.edu.ec',
            email='test@uleam.edu.ec',
            password='oldpass1234',
        )
        self.perfil = UserProfile.objects.create(
            usuario=self.user,
            nombre_completo='Test User',
            rol_institucional='personal',
            must_change_password=True,
            temp_password_expires_at=timezone.now() + timedelta(hours=24),
        )
        self.client.force_authenticate(user=self.user)

    def test_cambio_contrasena_exitoso(self):
        response = self.client.post(self.url, {
            'current_password': 'oldpass1234',
            'new_password': 'NewSecure123!',
            'confirm_password': 'NewSecure123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewSecure123!'))
        self.perfil.refresh_from_db()
        self.assertFalse(self.perfil.must_change_password)
        self.assertIsNone(self.perfil.temp_password_expires_at)

    def test_contrasena_actual_incorrecta(self):
        response = self.client.post(self.url, {
            'current_password': 'wrongpass',
            'new_password': 'NewSecure123!',
            'confirm_password': 'NewSecure123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_contrasenas_no_coinciden(self):
        response = self.client.post(self.url, {
            'current_password': 'oldpass1234',
            'new_password': 'NewSecure123!',
            'confirm_password': 'Different123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_contrasena_nueva_igual_a_anterior(self):
        response = self.client.post(self.url, {
            'current_password': 'oldpass1234',
            'new_password': 'oldpass1234',
            'confirm_password': 'oldpass1234',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_contrasena_muy_corta(self):
        response = self.client.post(self.url, {
            'current_password': 'oldpass1234',
            'new_password': 'short',
            'confirm_password': 'short',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_sin_autenticacion(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(self.url, {
            'current_password': 'oldpass1234',
            'new_password': 'NewSecure123!',
            'confirm_password': 'NewSecure123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
