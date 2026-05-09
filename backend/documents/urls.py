"""
URL configuration for documents app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DocumentViewSet, GenerateFormatPdfView

router = DefaultRouter()
router.register(r'documents', DocumentViewSet, basename='document')

urlpatterns = [
    path('auth/', include('documents.auth_urls')),
    path('formats/generate-pdf/', GenerateFormatPdfView.as_view(), name='generate-format-pdf'),
    path('', include(router.urls)),
]
