"""
Django admin configuration
"""
from django.contrib import admin
from documents.models import Document


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ['usuario', 'archivo', 'estado', 'plantilla', 'fecha_carga']
    list_filter = ['estado', 'fecha_carga', 'plantilla']
    search_fields = ['usuario__username', 'archivo']
