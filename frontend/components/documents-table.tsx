"use client"

import { useState } from "react"
import { Document, DocumentStatus } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Download, Eye, RefreshCw, Copy, Trash2, AlertCircle } from "lucide-react"

interface DocumentsTableProps {
  documents: Document[]
  onRetry: (documentId: string) => void
  onDownload: (documentId: string) => void
  onCopyDetails: (documentId: string) => void
  onClearHistory: () => void
  activeFilter: DocumentStatus | null
  onClearFilter: () => void
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const variants: Record<DocumentStatus, { label: string; className: string }> = {
    aprobado: { label: "APROBADO", className: "bg-success text-success-foreground" },
    rechazado: { label: "RECHAZADO", className: "bg-destructive text-destructive-foreground" },
    pendiente: { label: "PENDIENTE", className: "bg-warning text-warning-foreground" },
  }

  const { label, className } = variants[status]
  return <Badge className={className}>{label}</Badge>
}

// Componente de animación de carga
function LoadingSpinner() {
  return (
    <div className="inline-block animate-spin">
      <div className="h-4 w-4 border-2 border-warning border-t-transparent rounded-full" />
    </div>
  )
}

export function DocumentsTable({
  documents,
  onRetry,
  onDownload,
  onCopyDetails,
  onClearHistory,
  activeFilter,
  onClearFilter,
}: DocumentsTableProps) {
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null)

  return (
    <>
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">
              {activeFilter ? `${activeFilter.toUpperCase()} (${documents.length})` : "HISTORIAL DE DOCUMENTOS"}
            </CardTitle>
            {activeFilter && (
              <p className="text-xs text-muted-foreground mt-1">
                Filtro activo • 
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 ml-1"
                  onClick={onClearFilter}
                >
                  Limpiar
                </Button>
              </p>
            )}
          </div>
          {documents.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearHistory}
              className="text-destructive hover:text-destructive/90"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Limpiar
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No hay documentos en el historial</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-bold">ARCHIVO</TableHead>
                    <TableHead className="font-bold">FORMATO</TableHead>
                    <TableHead className="font-bold">FECHA/HORA</TableHead>
                    <TableHead className="font-bold">TIEMPO</TableHead>
                    <TableHead className="font-bold">ESTADO</TableHead>
                    <TableHead className="font-bold text-right">ACCIONES</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell className="font-medium">{doc.fileName}</TableCell>
                      <TableCell className="text-sm">{doc.format}</TableCell>
                      <TableCell className="text-sm">
                        {doc.uploadDate}
                        <br />
                        <span className="text-xs text-muted-foreground">{doc.uploadTime}</span>
                      </TableCell>
                      <TableCell className="text-sm">
                        {doc.status === "pendiente" ? (
                          <div className="flex items-center gap-2">
                            <LoadingSpinner />
                            <span>Validando...</span>
                          </div>
                        ) : doc.validationTime ? (
                          `${doc.validationTime}s`
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={doc.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {doc.status === "rechazado" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Ver comparación de formatos"
                                onClick={() => setSelectedDocument(doc)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Copiar detalles del error"
                                onClick={() => onCopyDetails(doc.id)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Reintentar carga"
                                onClick={() => onRetry(doc.id)}
                              >
                                <RefreshCw className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {doc.status === "aprobado" && (
                            <Button
                              variant="outline"
                              size="sm"
                              title="Descargar documento"
                              onClick={() => onDownload(doc.id)}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog para comparación de formatos */}
      <Dialog open={!!selectedDocument} onOpenChange={() => setSelectedDocument(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Comparación de Formato
            </DialogTitle>
            <DialogDescription>
              Verifica qué diferencias hay entre el formato requerido y tu documento
            </DialogDescription>
          </DialogHeader>

          {selectedDocument && (
            <div className="space-y-4">
              {/* Información del documento */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Archivo</p>
                  <p className="font-semibold text-sm">{selectedDocument.fileName}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Formato</p>
                  <p className="font-semibold text-sm">{selectedDocument.format}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Fecha/Hora</p>
                  <p className="font-semibold text-sm">{selectedDocument.uploadDate} {selectedDocument.uploadTime}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Tiempo de validación</p>
                  <p className="font-semibold text-sm">{selectedDocument.validationTime || "-"}s</p>
                </div>
              </div>

              {/* Resumen del rechazo */}
              {selectedDocument.rejectionReason && (
                <div className="p-4 border-l-4 border-destructive bg-destructive/5 rounded">
                  <p className="text-sm font-medium text-destructive mb-1">Resumen del rechazo:</p>
                  <p className="text-sm text-foreground">{selectedDocument.rejectionReason}</p>
                </div>
              )}

              {/* Comparación detallada */}
              {selectedDocument.differences && selectedDocument.differences.length > 0 && (
                <div className="space-y-3">
                  <p className="font-semibold text-sm">Diferencias encontradas:</p>
                  {selectedDocument.differences.map((diff, idx) => (
                    <div
                      key={idx}
                      className="border rounded-lg p-4 space-y-2"
                    >
                      <p className="font-semibold text-destructive flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        {diff.elemento}
                      </p>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-success/10 rounded border border-success/20">
                          <p className="text-xs font-medium text-muted-foreground mb-1">✓ REQUERIDO</p>
                          <p className="text-sm text-foreground">{diff.requerido}</p>
                        </div>
                        <div className="p-3 bg-destructive/10 rounded border border-destructive/20">
                          <p className="text-xs font-medium text-muted-foreground mb-1">✗ TU DOCUMENTO</p>
                          <p className="text-sm text-foreground">{diff.actual}</p>
                        </div>
                      </div>

                      <p className="text-sm text-muted-foreground italic">
                        <span className="font-medium">📌 Problema:</span> {diff.problema}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Acciones */}
              <div className="flex gap-2 justify-end pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => onCopyDetails(selectedDocument.id)}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copiar detalles
                </Button>
                <Button
                  onClick={() => {
                    onRetry(selectedDocument.id)
                    setSelectedDocument(null)
                  }}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Reintentar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
