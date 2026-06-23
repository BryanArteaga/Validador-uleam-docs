"""
URL configuration for documents app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from documents.auth_views import LoginView
from .views import (
    DocumentViewSet,
    ValidateDocumentView,
    RepositorySaveDocumentView,
    RepositoryListDocumentsView,
    RepositoryDeleteDocumentView,
    StandardsListView,
)
from .template_views import TemplateRenderView

router = DefaultRouter()
router.register(r'documents', DocumentViewSet, basename='document')

urlpatterns = [
    path('auth/', include('documents.auth_urls')),
    path('validate-document/', ValidateDocumentView.as_view(), name='validate-document'),
    path('templates/<str:template_name>/', TemplateRenderView.as_view(), name='render-template'),
    path('templates/', TemplateRenderView.as_view(), name='render-template-default'),
    path('', include(router.urls)),
    path('repository/save/', RepositorySaveDocumentView.as_view(), name='repository-save'),
    path('repository/list/', RepositoryListDocumentsView.as_view(), name='repository-list'),
    path('repository/delete/<str:document_id>/', RepositoryDeleteDocumentView.as_view(), name='repository-delete'),
    path('standards/', StandardsListView.as_view(), name='standards-list'),
]
