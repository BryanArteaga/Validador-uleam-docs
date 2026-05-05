"""
Views for documents app
"""
from rest_framework import viewsets
from rest_framework.permissions import AllowAny
from .models import Document
from .serializers import DocumentSerializer


class DocumentViewSet(viewsets.ModelViewSet):
    """ViewSet for document management"""
    queryset = Document.objects.all()
    serializer_class = DocumentSerializer
    permission_classes = [AllowAny]
    
    def perform_create(self, serializer):
        """Create document - use mock user if no user provided"""
        from django.contrib.auth.models import User
        
        # Use first user or create mock user
        user = User.objects.first()
        if not user:
            user, _ = User.objects.get_or_create(username='mockuser')
        
        serializer.save(usuario=user)
