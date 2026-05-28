"""
URL configuration for documents app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

#from backend.documents.auth_views import LoginView
from documents.auth_views import LoginView
from .views import (
    DocumentViewSet,
    GenerateFormatPdfView,
    PppReviewQueueView,
    UploadScannedPppPdfView,
    ValidateDocumentView,
    RepositorySaveDocumentView,
    RepositoryListDocumentsView,
)
from .template_views import TemplateRenderView

router = DefaultRouter()
router.register(r'documents', DocumentViewSet, basename='document')

urlpatterns = [
    path('auth/', include('documents.auth_urls')),
    path('validate-document/', ValidateDocumentView.as_view(), name='validate-document'),
    path('formats/generate-pdf/', GenerateFormatPdfView.as_view(), name='generate-format-pdf'),
    path('formats/upload-scanned/', UploadScannedPppPdfView.as_view(), name='upload-scanned-ppp-pdf'),
    path('formats/review-queue/', PppReviewQueueView.as_view(), name='ppp-review-queue'),
    path('templates/<str:template_name>/', TemplateRenderView.as_view(), name='render-template'),
    path('templates/', TemplateRenderView.as_view(), name='render-template-default'),
    path('', include(router.urls)),
    path('repository/save/', RepositorySaveDocumentView.as_view(), name='repository-save'),
    path('repository/list/', RepositoryListDocumentsView.as_view(), name='repository-list'),
]


#JCVC

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DocumentoViewSet


router = DefaultRouter()
router.register(r'repositorio', DocumentoViewSet)

urlpatterns = [
    path('', include(router.urls)),
    # ESTA ES LA SOLUCIÓN AL 404:
    path('auth/login/', LoginView.as_view(), name='login'),
]