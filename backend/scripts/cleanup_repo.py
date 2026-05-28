import argparse
import logging
import os
import sys

import django
from django.core.files.storage import default_storage

logger = logging.getLogger(__name__)


def parse_args():
    parser = argparse.ArgumentParser(
        description='Delete repository-related database records and stored media files.'
    )
    parser.add_argument(
        '--yes',
        action='store_true',
        help='Confirm that you want to perform the destructive cleanup.',
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Show what would be deleted without deleting files or database rows.',
    )
    return parser.parse_args()


def try_del(name, deleted_paths, dry_run=False):
    if not name:
        return True
    try:
        if default_storage.exists(name):
            if dry_run:
                logger.info('Would delete file: %s', name)
            else:
                default_storage.delete(name)
                logger.info('Deleted file: %s', name)
            deleted_paths.append(name)
        return True
    except Exception:
        logger.exception('Error deleting file: %s', name)
        return False


def main():
    logging.basicConfig(level=logging.INFO, format='%(levelname)s:%(name)s:%(message)s')
    args = parse_args()

    if not os.environ.get('DJANGO_SETTINGS_MODULE'):
        logger.error('DJANGO_SETTINGS_MODULE is not set.')
        return 1

    django.setup()

    from documents.models import Document, GeneratedDocument, DocumentRepository, FormatoDocumento

    logger.info('Starting cleanup script...')

    counts = {
        'documents': Document.objects.count(),
        'generated': GeneratedDocument.objects.count(),
        'repositories': DocumentRepository.objects.count(),
        'formatos': FormatoDocumento.objects.count(),
    }

    if not args.yes and not args.dry_run:
        logger.error(
            'Refusing to run destructive cleanup without confirmation. '
            'Re-run with --yes, or use --dry-run to preview changes.'
        )
        return 2

    deleted_paths = []
    had_errors = False

    for d in Document.objects.all():
        had_errors = not try_del(d.archivo.name, deleted_paths, dry_run=args.dry_run) or had_errors

    for g in GeneratedDocument.objects.all():
        had_errors = not try_del(
            getattr(g, 'pdf_original').name if getattr(g, 'pdf_original') else '',
            deleted_paths,
            dry_run=args.dry_run,
        ) or had_errors
        had_errors = not try_del(
            getattr(g, 'pdf_escaneado').name if getattr(g, 'pdf_escaneado') else '',
            deleted_paths,
            dry_run=args.dry_run,
        ) or had_errors

    for f in FormatoDocumento.objects.all():
        had_errors = not try_del(
            getattr(f, 'plantilla_pdf').name if getattr(f, 'plantilla_pdf') else '',
            deleted_paths,
            dry_run=args.dry_run,
        ) or had_errors

    if args.dry_run:
        logger.info('Dry run only: database rows were not deleted.')
    else:
        Document.objects.all().delete()
        GeneratedDocument.objects.all().delete()
        DocumentRepository.objects.all().delete()
        FormatoDocumento.objects.all().delete()

    logger.info('DB counts -> %s', counts)
    logger.info('Files matched for deletion -> %s', len(deleted_paths))
    for path in deleted_paths:
        logger.info(path)
    logger.info('Cleanup finished.')
    return 1 if had_errors else 0


if __name__ == '__main__':
    sys.exit(main())
