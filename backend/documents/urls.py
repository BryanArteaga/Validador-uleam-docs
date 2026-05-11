"""
URL configuration for documents app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DocumentViewSet, GenerateFormatPdfView, PppReviewQueueView, UploadScannedPppPdfView

router = DefaultRouter()
router.register(r'documents', DocumentViewSet, basename='document')

urlpatterns = [
    path('auth/', include('documents.auth_urls')),
    path('formats/generate-pdf/', GenerateFormatPdfView.as_view(), name='generate-format-pdf'),
    path('formats/upload-scanned/', UploadScannedPppPdfView.as_view(), name='upload-scanned-ppp'),
    path('formats/review-queue/', PppReviewQueueView.as_view(), name='ppp-review-queue'),
    path('', include(router.urls)),
]
