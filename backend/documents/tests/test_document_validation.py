from django.test import SimpleTestCase
from rest_framework import status
from rest_framework.test import APITestCase

from validators.document_validator import (
    DOCUMENT_STATE_APPROVED,
    DOCUMENT_STATE_REJECTED,
    DocumentValidator,
)


class DocumentValidatorUnitTests(SimpleTestCase):
    def setUp(self):
        self.validator = DocumentValidator()

    def test_memorando_aprobado_con_minimo_firmas(self):
        payload = {
            'tipo_documento': 'memorando',
            'firmas_detectadas': 1,
            'sellos_detectados': 0,
            'logo_detectado': True,
            'fecha_detectada': True,
        }

        result = self.validator.validate_document(payload)

        self.assertEqual(result['estado'], DOCUMENT_STATE_APPROVED)
        self.assertEqual(result['errores'], [])

    def test_horario_docente_rechazado_por_firmas_y_sellos(self):
        payload = {
            'tipo_documento': 'horario_docente',
            'firmas_detectadas': 1,
            'sellos_detectados': 1,
            'logo_detectado': True,
            'fecha_detectada': True,
        }

        result = self.validator.validate_document(payload)

        self.assertEqual(result['estado'], DOCUMENT_STATE_REJECTED)
        self.assertIn('Faltan firmas', result['errores'])
        self.assertIn('Faltan sellos', result['errores'])


class DocumentValidationApiTests(APITestCase):
    endpoint = '/api/validate-document/'

    def test_endpoint_aprueba_horario_docente_valido(self):
        payload = {
            'tipo_documento': 'horario_docente',
            'firmas_detectadas': 3,
            'sellos_detectados': 2,
            'logo_detectado': True,
            'fecha_detectada': True,
        }

        response = self.client.post(self.endpoint, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['estado'], DOCUMENT_STATE_APPROVED)
        self.assertEqual(response.data['errores'], [])

    def test_endpoint_rechaza_tipo_no_soportado(self):
        payload = {
            'tipo_documento': 'acta',
            'firmas_detectadas': 1,
            'sellos_detectados': 0,
        }

        response = self.client.post(self.endpoint, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['estado'], DOCUMENT_STATE_REJECTED)
        self.assertIn('Payload inválido', response.data['errores'])

    def test_endpoint_rechaza_payload_incompleto(self):
        payload = {
            'tipo_documento': 'memorando',
            'firmas_detectadas': 1,
        }

        response = self.client.post(self.endpoint, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['estado'], DOCUMENT_STATE_REJECTED)
        self.assertIn('Payload inválido', response.data['errores'])
