"""Paquete de validadores desacoplados del OCR."""

from .document_validator import (
    DEFAULT_DOCUMENT_RULES,
    DOCUMENT_STATE_APPROVED,
    DOCUMENT_STATE_PENDING,
    DOCUMENT_STATE_REJECTED,
    DocumentValidator,
)

__all__ = [
    'DEFAULT_DOCUMENT_RULES',
    'DOCUMENT_STATE_APPROVED',
    'DOCUMENT_STATE_PENDING',
    'DOCUMENT_STATE_REJECTED',
    'DocumentValidator',
]
