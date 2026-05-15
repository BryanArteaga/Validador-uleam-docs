from django.core.files.storage import default_storage
from documents.models import Document, GeneratedDocument, DocumentRepository, FormatoDocumento

print('Starting cleanup script...')

deleted_paths = []

def try_del(name):
    if not name:
        return
    try:
        if default_storage.exists(name):
            default_storage.delete(name)
            deleted_paths.append(name)
    except Exception as e:
        print('Error deleting', name, e)

# Collect and delete files
for d in Document.objects.all():
    try_del(d.archivo.name)

for g in GeneratedDocument.objects.all():
    try_del(getattr(g, 'pdf_original').name if getattr(g, 'pdf_original') else '')
    try_del(getattr(g, 'pdf_escaneado').name if getattr(g, 'pdf_escaneado') else '')

for f in FormatoDocumento.objects.all():
    try_del(getattr(f, 'plantilla_pdf').name if getattr(f, 'plantilla_pdf') else '')

# Count and delete DB records
counts = {
    'documents': Document.objects.count(),
    'generated': GeneratedDocument.objects.count(),
    'repositories': DocumentRepository.objects.count(),
    'formatos': FormatoDocumento.objects.count(),
}

Document.objects.all().delete()
GeneratedDocument.objects.all().delete()
DocumentRepository.objects.all().delete()
FormatoDocumento.objects.all().delete()

print('Deleted DB counts ->', counts)
print('Deleted files count ->', len(deleted_paths))
for p in deleted_paths:
    print(p)
print('Cleanup finished.')
