import json
import os
from django.core.management.base import BaseCommand
from documents.models import FormatTemplate, Eje


class Command(BaseCommand):
    help = 'Sincroniza/crea FormatTemplate desde cac_standards.json y crea Ejes faltantes'

    def handle(self, *args, **options):
        cac_path = os.path.join(os.path.dirname(__file__), '..', '..', 'cac_standards.json')
        cac_path = os.path.normpath(cac_path)

        with open(cac_path, 'r', encoding='utf-8') as f:
            cac = json.load(f)

        updated = 0
        created = 0
        eje_cache = {}

        for std_id, rules in cac.items():
            eje_nombre = rules.get('eje', '')
            if eje_nombre and eje_nombre not in eje_cache:
                eje_obj, _ = Eje.objects.get_or_create(nombre=eje_nombre, defaults={'activo': True})
                eje_cache[eje_nombre] = eje_obj

            visual = rules.get('visual', {})
            eje_obj = eje_cache.get(eje_nombre)

            ft, is_new = FormatTemplate.objects.get_or_create(
                nombre=std_id,
                defaults={
                    'descripcion': rules.get('nombre', std_id),
                    'eje': eje_obj,
                    'elementos_requeridos': rules.get('keywords', {}),
                    'min_firmas': visual.get('min_firmas', 1),
                    'min_sellos': visual.get('min_sellos', 0),
                    'requiere_logo': visual.get('requiere_logo', True),
                    'requiere_fecha': visual.get('requiere_fecha', True),
                    'activa': True,
                }
            )

            if is_new:
                created += 1
                self.stdout.write(f'  CREATE  {std_id}: eje={eje_nombre}')
            else:
                ft.eje = eje_obj or ft.eje
                ft.min_firmas = visual.get('min_firmas', ft.min_firmas)
                ft.min_sellos = visual.get('min_sellos', ft.min_sellos)
                ft.requiere_logo = visual.get('requiere_logo', ft.requiere_logo)
                ft.requiere_fecha = visual.get('requiere_fecha', ft.requiere_fecha)
                ft.elementos_requeridos = rules.get('keywords', ft.elementos_requeridos)
                ft.save(update_fields=['eje', 'min_firmas', 'min_sellos', 'requiere_logo', 'requiere_fecha', 'elementos_requeridos'])
                updated += 1
                self.stdout.write(f'  UPDATE  {std_id}: firmas={ft.min_firmas}, sellos={ft.min_sellos}, eje={eje_nombre}')

        self.stdout.write(self.style.SUCCESS(f'\nCreados: {created} | Actualizados: {updated}'))
