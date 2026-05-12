# Generated migration for last_resend_password_at field

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('documents', '0005_formatodocumento'),
    ]

    operations = [
        migrations.AddField(
            model_name='userprofile',
            name='last_resend_password_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
