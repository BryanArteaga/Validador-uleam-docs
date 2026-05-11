"""
Views para servir templates con datos pre-llenados
"""
from django.http import HttpResponse
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status


class TemplateRenderView(APIView):
    """Sirve templates HTML con datos del usuario pre-llenados"""
    permission_classes = [IsAuthenticated]
    
    def get(self, request, template_name=None):
        """
        Obtiene un template con datos del usuario pre-llenados
        Parámetros de URL o query:
        - template_name: nombre del template (ej: PAT-04-F-002-Propuesta.html)
        """
        if not template_name:
            template_name = request.query_params.get('template_name', 'PAT-04-F-002-Propuesta-dynamic.html')
        
        try:
            user = request.user
            perfil = getattr(user, 'perfil_uleam', None)
            
            # Obtener fecha actual en formato legible
            today = timezone.now()
            fecha_generacion = today.strftime('%d de %B de %Y').replace('January', 'enero').replace('February', 'febrero').replace('March', 'marzo').replace('April', 'abril').replace('May', 'mayo').replace('June', 'junio').replace('July', 'julio').replace('August', 'agosto').replace('September', 'septiembre').replace('October', 'octubre').replace('November', 'noviembre').replace('December', 'diciembre')
            
            # Preparar contexto con datos del usuario
            context = {
                'usuario': user,
                'nombre_completo': perfil.nombre_completo if perfil else f'{user.first_name} {user.last_name}'.strip() or user.username,
                'cedula': perfil.cedula if perfil else '',
                'email_institucional': user.email,
                'carrera': perfil.carrera if perfil else '',
                'facultad': perfil.facultad if perfil else '',
                'celular': perfil.celular if perfil else '',
                'correo_personal': perfil.correo_personal if perfil else '',
                'fecha_generacion': fecha_generacion,
            }
            
            # Renderizar el template
            try:
                # Normalizar nombre del template
                if not template_name.endswith('.html'):
                    template_name = f'{template_name}.html'
                
                # Servir la versión dinámica si se pide la original
                if 'PAT-04-F-002-Propuesta.html' == template_name:
                    template_name = 'PAT-04-F-002-Propuesta-dynamic.html'
                
                html = render_to_string(template_name, context)
                return HttpResponse(html, content_type='text/html; charset=utf-8')
            except Exception as e:
                return Response(
                    {
                        'error': f'No se pudo cargar el template: {str(e)}',
                        'template_name': template_name
                    },
                    status=status.HTTP_404_NOT_FOUND
                )
        
        except Exception as e:
            return Response(
                {
                    'error': str(e),
                    'detail': 'Error al procesar la solicitud'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
