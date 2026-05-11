"""
Rutas de autenticación ULEAM.
"""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .auth_views import ChangePasswordView, LoginView, RegisterView, ResendTemporaryPasswordView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('refresh/', TokenRefreshView.as_view(), name='refresh'),
    path('change-password/', ChangePasswordView.as_view(), name='change-password'),
    path('resend-password/', ResendTemporaryPasswordView.as_view(), name='resend-password'),
]