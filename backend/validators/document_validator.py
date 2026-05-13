"""Motor de validación documental desacoplado del OCR.

Este módulo no extrae datos de archivos. Solo valida un payload ya extraído
por cualquier componente externo (OCR, carga manual, mocks, etc.).
"""

from __future__ import annotations

import logging
from typing import Any

DOCUMENT_STATE_PENDING = 'PENDIENTE'
DOCUMENT_STATE_APPROVED = 'APROBADO'
DOCUMENT_STATE_REJECTED = 'RECHAZADO'


DEFAULT_DOCUMENT_RULES: dict[str, dict[str, int]] = {
    'memorando': {
        'min_firmas': 1,
        'min_sellos': 0,
    },
    'horario_docente': {
        'min_firmas': 3,
        'min_sellos': 2,
    },
}


class DocumentValidator:
    """Valida documentos institucionales según reglas dinámicas por tipo."""

    def __init__(self, rules: dict[str, dict[str, int]] | None = None) -> None:
        self.rules = rules or DEFAULT_DOCUMENT_RULES
        self.logger = logging.getLogger(__name__)

    def validate_document(self, data: dict[str, Any]) -> dict[str, Any]:
        """Valida un documento a partir de datos ya extraídos."""
        tipo_documento = str(data.get('tipo_documento', '')).strip().lower()
        firmas_detectadas = self._safe_int(data.get('firmas_detectadas', 0))
        sellos_detectados = self._safe_int(data.get('sellos_detectados', 0))

        self.logger.info(
            'Validacion documental iniciada: tipo=%s firmas=%s sellos=%s',
            tipo_documento,
            firmas_detectadas,
            sellos_detectados,
        )

        errores: list[str] = []

        if not tipo_documento:
            errores.append('tipo_documento es obligatorio')
            resultado = {'estado': DOCUMENT_STATE_REJECTED, 'errores': errores}
            self.logger.info('Validacion documental finalizada: %s', resultado)
            return resultado

        reglas = self.rules.get(tipo_documento)
        if reglas is None:
            errores.append(f'Tipo documental no soportado: {tipo_documento}')
            resultado = {'estado': DOCUMENT_STATE_REJECTED, 'errores': errores}
            self.logger.info('Validacion documental finalizada: %s', resultado)
            return resultado

        errores.extend(self.validate_signatures(firmas_detectadas, reglas.get('min_firmas', 0)))
        errores.extend(self.validate_stamps(sellos_detectados, reglas.get('min_sellos', 0)))

        estado = DOCUMENT_STATE_APPROVED if not errores else DOCUMENT_STATE_REJECTED
        resultado = {
            'estado': estado,
            'errores': errores,
        }

        self.logger.info('Validacion documental finalizada: %s', resultado)
        return resultado

    def validate_signatures(self, detected_count: int, min_required: int) -> list[str]:
        """Valida cantidad mínima de firmas detectadas."""
        if detected_count < min_required:
            return ['Faltan firmas']
        return []

    def validate_stamps(self, detected_count: int, min_required: int) -> list[str]:
        """Valida cantidad mínima de sellos detectados."""
        if detected_count < min_required:
            return ['Faltan sellos']
        return []

    @staticmethod
    def _safe_int(value: Any) -> int:
        try:
            parsed = int(value)
            return parsed if parsed >= 0 else 0
        except (TypeError, ValueError):
            return 0
