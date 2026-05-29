from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('documents', '0009_document_tipo_documento_and_more'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                ALTER TABLE documents_userprofile
                ALTER COLUMN cedula DROP NOT NULL;

                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'documents_userprofile'
                          AND column_name = 'rol'
                    ) AND NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'documents_userprofile'
                          AND column_name = 'rol_institucional'
                    ) THEN
                        EXECUTE 'ALTER TABLE documents_userprofile RENAME COLUMN rol TO rol_institucional';
                    ELSIF NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'documents_userprofile'
                          AND column_name = 'rol_institucional'
                    ) THEN
                        EXECUTE 'ALTER TABLE documents_userprofile ADD COLUMN rol_institucional varchar(20) NOT NULL DEFAULT ''estudiante''';
                    END IF;
                END $$;

                ALTER TABLE documents_userprofile
                ALTER COLUMN rol_institucional SET DEFAULT 'estudiante';

                ALTER TABLE documents_userprofile
                ALTER COLUMN rol_institucional SET NOT NULL;
            """,
            reverse_sql="""
                ALTER TABLE documents_userprofile
                ALTER COLUMN cedula SET NOT NULL;

                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'documents_userprofile'
                          AND column_name = 'rol_institucional'
                    ) AND NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name = 'documents_userprofile'
                          AND column_name = 'rol'
                    ) THEN
                        EXECUTE 'ALTER TABLE documents_userprofile RENAME COLUMN rol_institucional TO rol';
                    END IF;
                END $$;
            """,
        ),
    ]