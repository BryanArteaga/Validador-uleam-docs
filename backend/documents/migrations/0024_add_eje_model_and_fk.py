from django.db import migrations, models
import django.db.models.deletion


def create_ejes(apps, schema_editor):
    Eje = apps.get_model('documents', 'Eje')
    ejes = ['Currículo', 'Docencia', 'Investigación e Innovación', 'Vinculación con la Sociedad', 'Funciones']
    for nombre in ejes:
        Eje.objects.get_or_create(nombre=nombre, defaults={'activo': True})


def link_formatos_to_ejes(apps, schema_editor):
    Eje = apps.get_model('documents', 'Eje')
    FormatTemplate = apps.get_model('documents', 'FormatTemplate')
    ejes_map = {e.nombre: e.pk for e in Eje.objects.all()}
    for ft in FormatTemplate.objects.all():
        eje_str = ft.eje  # still the old CharField value at this point
        if eje_str and eje_str in ejes_map:
            FormatTemplate.objects.filter(pk=ft.pk).update(eje_id=ejes_map[eje_str])


class Migration(migrations.Migration):

    dependencies = [
        ('documents', '0023_add_eje_to_formattemplate'),
    ]

    operations = [
        migrations.CreateModel(
            name='Eje',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nombre', models.CharField(max_length=100, unique=True)),
                ('activo', models.BooleanField(default=True)),
                ('fecha_creacion', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'verbose_name': 'Eje',
                'verbose_name_plural': 'Ejes',
                'ordering': ['nombre'],
            },
        ),
        migrations.RunPython(create_ejes, migrations.RunPython.noop),
        migrations.AddField(
            model_name='formattemplate',
            name='eje_id',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='formatos', to='documents.eje'),
        ),
        migrations.RunPython(link_formatos_to_ejes, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='formattemplate',
            name='eje',
        ),
        migrations.RenameField(
            model_name='formattemplate',
            old_name='eje_id',
            new_name='eje',
        ),
    ]
