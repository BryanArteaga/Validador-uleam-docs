import json
import os
from django.core.management.base import BaseCommand
from documents.models import FormatTemplate


class Command(BaseCommand):
    help = 'Sincroniza los FormatTemplate existentes con los valores de cac_standards.json'

    def handle(self, *args, **options):
        cac_path = os.path.join(os.path.dirname(__file__), '..', '..', 'cac_standards.json')
        cac_path = os.path.normpath(cac_path)

        with open(cac_path, 'r', encoding='utf-8') as f:
            cac = json.load(f)

        updated = 0
        not_found = []

        for std_id, rules in cac.items():
            try:
                ft = FormatTemplate.objects.get(nombre=std_id)
            except FormatTemplate.DoesNotExist:
                not_found.append(std_id)
                continue

            visual = rules.get('visual', {})
            ft.eje = rules.get('eje', ft.eje)
            ft.min_firmas = visual.get('min_firmas', ft.min_firmas)
            ft.min_sellos = visual.get('min_sellos', ft.min_sellos)
            ft.requiere_logo = visual.get('requiere_logo', ft.requiere_logo)
            ft.requiere_fecha = visual.get('requiere_fecha', ft.requiere_fecha)
            ft.elementos_requeridos = rules.get('keywords', ft.elementos_requeridos)
            ft.save(update_fields=['eje', 'min_firmas', 'min_sellos', 'requiere_logo', 'requiere_fecha', 'elementos_requeridos'])
            updated += 1
            self.stdout.write(f'  OK  {std_id}: firmas={ft.min_firmas}, sellos={ft.min_sellos}, logo={ft.requiere_logo}, fecha={ft.requiere_fecha}, eje={ft.eje}')

        self.stdout.write(self.style.SUCCESS(f'\nSincronizados: {updated}'))
        if not_found:
            self.stdout.write(self.style.WARNING(f'No encontrados en BD: {", ".join(not_found)}'))
