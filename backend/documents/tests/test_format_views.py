"""
Tests for FormatTemplate API views
"""
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from documents.models import FormatTemplate


class FormatTemplateAPITests(TestCase):
    """Tests para la API de gestión de formatos"""

    def setUp(self):
        self.client = APIClient()
        self.format_data = {
            'nombre': 'Memorando Test',
            'descripcion': 'Formato de prueba para memorandos',
            'tipo_documento': 'digital',
            'min_firmas': 1,
            'min_sellos': 0,
            'requiere_logo': True,
            'requiere_fecha': True,
            'permitir_sin_ocr': True,
            'activa': True,
            'elementos_requeridos': {
                'logo': ['uleam', 'universidad'],
                'fecha': ['fecha', 'date'],
                'firma': ['firma', 'signed']
            }
        }

    def test_crear_formato(self):
        """Test: Crear un nuevo formato"""
        response = self.client.post('/api/formats/', self.format_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['nombre'], 'Memorando Test')
        self.assertTrue(response.data['activa'])

    def test_listar_formatos(self):
        """Test: Listar todos los formatos"""
        FormatTemplate.objects.create(**self.format_data)
        response = self.client.get('/api/formats/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data
        if isinstance(data, dict) and 'results' in data:
            self.assertEqual(len(data['results']), 1)
        else:
            self.assertEqual(len(data), 1)

    def test_detalle_formato(self):
        """Test: Obtener detalle de un formato"""
        formato = FormatTemplate.objects.create(**self.format_data)
        response = self.client.get(f'/api/formats/{formato.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['nombre'], 'Memorando Test')

    def test_actualizar_formato(self):
        """Test: Actualizar un formato completo"""
        formato = FormatTemplate.objects.create(**self.format_data)
        update_data = self.format_data.copy()
        update_data['nombre'] = 'Memorando Actualizado'
        update_data['min_firmas'] = 2
        response = self.client.put(f'/api/formats/{formato.id}/', update_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['nombre'], 'Memorando Actualizado')
        self.assertEqual(response.data['min_firmas'], 2)

    def test_actualizar_parcial_formato(self):
        """Test: Actualización parcial (solo cambiar activa)"""
        formato = FormatTemplate.objects.create(**self.format_data)
        response = self.client.patch(
            f'/api/formats/{formato.id}/',
            {'activa': False},
            format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        formato.refresh_from_db()
        self.assertFalse(formato.activa)

    def test_eliminar_formato(self):
        """Test: Soft delete de un formato"""
        formato = FormatTemplate.objects.create(**self.format_data)
        response = self.client.delete(f'/api/formats/{formato.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(FormatTemplate.objects.filter(eliminado=False).count(), 0)
        formato.refresh_from_db()
        self.assertTrue(formato.eliminado)
        self.assertFalse(formato.activa)

    def test_crear_formato_nombre_duplicado(self):
        """Test: No permitir nombres duplicados"""
        FormatTemplate.objects.create(**self.format_data)
        response = self.client.post('/api/formats/', self.format_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_crear_formato_campos_requeridos(self):
        """Test: Validar campos requeridos"""
        response = self.client.post('/api/formats/', {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
