"""
URL configuration for documents app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    DocumentViewSet,
    ValidateDocumentView,
    RepositorySaveDocumentView,
    RepositoryListDocumentsView,
    RepositoryDeleteDocumentView,
    RepositoryFileServeView,
    StandardsListView,
    FormatDefaultsView,
    SiteConfigView,
    FormatTemplateViewSet,
    EjeViewSet,
)
from .template_views import TemplateRenderView
from .user_management import UserManagementView, UserDetailView, UserActivateView

router = DefaultRouter()
router.register(r'documents', DocumentViewSet, basename='document')
router.register(r'formats', FormatTemplateViewSet, basename='format')
router.register(r'ejes', EjeViewSet, basename='eje')

urlpatterns = [
    path('auth/', include('documents.auth_urls')),
    path('users/', UserManagementView.as_view(), name='user-list-create'),
    path('users/<int:user_id>/', UserDetailView.as_view(), name='user-detail'),
    path('users/<int:user_id>/activate/', UserActivateView.as_view(), name='user-activate'),
    path('validate-document/', ValidateDocumentView.as_view(), name='validate-document'),
    path('templates/<str:template_name>/', TemplateRenderView.as_view(), name='render-template'),
    path('templates/', TemplateRenderView.as_view(), name='render-template-default'),
    path('', include(router.urls)),
    path('repository/save/', RepositorySaveDocumentView.as_view(), name='repository-save'),
    path('repository/list/', RepositoryListDocumentsView.as_view(), name='repository-list'),
    path('repository/delete/<str:document_id>/', RepositoryDeleteDocumentView.as_view(), name='repository-delete'),
    path('repository/file/<int:document_id>/', RepositoryFileServeView.as_view(), name='repository-file-serve'),
    path('standards/', StandardsListView.as_view(), name='standards-list'),
    path('format-defaults/', FormatDefaultsView.as_view(), name='format-defaults'),
    path('config/storage/', SiteConfigView.as_view(), name='site-config-storage'),
]
