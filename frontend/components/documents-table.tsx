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
import { Download, Eye, RefreshCw, Copy, Trash2, Monitor, FileText, Check, X, ExternalLink, ChevronRight } from "lucide-react"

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
        <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex-1">
            <CardTitle className="text-base sm:text-lg font-semibold">
              {activeFilter ? `${activeFilter.toUpperCase()} (${documents.length})` : "HISTORIAL DE DOCUMENTOS"}
            </CardTitle>
            {activeFilter && (
              <p className="text-xs text-muted-foreground mt-1">
                Filtro activo • 
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 ml-1 text-xs"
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
              className="text-destructive hover:text-destructive/90 w-full sm:w-auto"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              <span className="hidden sm:inline">Limpiar</span>
              <span className="sm:hidden">Limpiar</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-3 sm:p-6">
          {documents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">No hay documentos en el historial</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-3 sm:mx-0 px-3 sm:px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-bold text-xs sm:text-sm">ARCHIVO</TableHead>
                    <TableHead className="font-bold text-xs sm:text-sm">FORMATO</TableHead>
                    <TableHead className="font-bold text-xs sm:text-sm">FECHA/HORA</TableHead>
                    <TableHead className="font-bold text-xs sm:text-sm">TIEMPO</TableHead>
                    <TableHead className="font-bold text-xs sm:text-sm">ESTADO</TableHead>
                    <TableHead className="font-bold text-xs sm:text-sm">ACCIONES</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documents.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell className="font-medium text-xs sm:text-sm truncate max-w-xs">{doc.fileName}</TableCell>
                      <TableCell className="text-xs sm:text-sm">{doc.format}</TableCell>
                      <TableCell className="text-xs sm:text-sm whitespace-nowrap">
                        <div>{doc.uploadDate}</div>
                        <span className="text-xs text-muted-foreground">{doc.uploadTime}</span>
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm whitespace-nowrap">
                        {doc.status === "pendiente" ? (
                          <div className="flex items-center gap-1 sm:gap-2">
                            <LoadingSpinner />
                            <span className="hidden sm:inline">Validando...</span>
                            <span className="sm:hidden text-xs">...</span>
                          </div>
                        ) : doc.validationTime ? (
                          `${doc.validationTime}s`
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm">
                        <StatusBadge status={doc.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1 sm:gap-2">
                          {doc.status === "rechazado" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Ver comparación"
                                className="p-2 h-8 w-8"
                                onClick={() => setSelectedDocument(doc)}
                              >
                                <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Copiar detalles"
                                className="p-2 h-8 w-8"
                                onClick={() => onCopyDetails(doc.id)}
                              >
                                <Copy className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Reintentar"
                                className="p-2 h-8 w-8"
                                onClick={() => onRetry(doc.id)}
                              >
                                <RefreshCw className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                            </>
                          )}
                          {doc.status === "aprobado" && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Ver detalles"
                                className="p-2 h-8 w-8"
                                onClick={() => setSelectedDocument(doc)}
                              >
                                <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                title="Descargar"
                                className="p-2 h-8 w-8"
                                onClick={() => onDownload(doc.id)}
                              >
                                <Download className="h-3 w-3 sm:h-4 sm:w-4" />
                              </Button>
                            </>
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
        <DialogContent className="max-w-4xl w-[98vw] max-h-[95vh] overflow-y-auto p-3 sm:p-6">
          <DialogHeader className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
              {selectedDocument?.status === "rechazado" && (
                <X className="h-6 w-6 text-destructive" />
              )}
              {selectedDocument?.status === "aprobado" && (
                <Check className="h-6 w-6 text-success" />
              )}
              <span className="truncate">{selectedDocument?.fileName}</span>
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              {selectedDocument?.status === "rechazado" && "Revisa qué falta en tu documento"}
              {selectedDocument?.status === "aprobado" && "Documento validado exitosamente"}
            </DialogDescription>
          </DialogHeader>

          {selectedDocument && (
            <div className="space-y-4">
              {/* Información del documento */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 p-3 sm:p-4 bg-muted rounded-lg">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground truncate">Archivo</p>
                  <p className="font-semibold text-xs sm:text-sm truncate">{selectedDocument.fileName}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground truncate">Formato</p>
                  <p className="font-semibold text-xs sm:text-sm truncate">{selectedDocument.format}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Fecha</p>
                  <p className="font-semibold text-xs sm:text-sm">{selectedDocument.uploadDate}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Hora</p>
                  <p className="font-semibold text-xs sm:text-sm">{selectedDocument.uploadTime}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">Validación</p>
                  <p className="font-semibold text-xs sm:text-sm">{selectedDocument.validationTime || "-"}s</p>
                </div>
                {selectedDocument.detectedType && (
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Tipo Detectado</p>
                    <div className="flex items-center gap-1">
                      {selectedDocument.detectedType === 'digital' ? (
                        <>
                          <Monitor className="h-4 w-4 text-muted-foreground" />
                          <span className="text-xs font-medium">Digital</span>
                        </>
                      ) : (
                        <>
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="text-xs font-medium">Escaneado</span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Resumen del rechazo o aprobación */}
              {selectedDocument.status === "rechazado" && selectedDocument.rejectionReason && (
                <div className="p-3 sm:p-4 border-l-4 border-destructive bg-destructive/5 rounded">
                  <p className="text-xs sm:text-sm font-medium text-destructive mb-1">❌ Razón del rechazo:</p>
                  <p className="text-xs sm:text-sm text-foreground">{selectedDocument.rejectionReason}</p>
                </div>
              )}

              {/* Vista previa del documento rechazado */}
              {selectedDocument.status === "rechazado" && (
                <div className="space-y-3 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm">Documento rechazado</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                      onClick={() => window.open(selectedDocument.fileUrl, '_blank')}
                    >
                      Ver documento
                      <ExternalLink className="h-3 w-3 ml-1" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Abre el documento en una nueva pestaña para revisar dónde falta información
                  </p>
                </div>
              )}
              
              {selectedDocument.status === "aprobado" && (
                <div className="p-3 sm:p-4 border-l-4 border-success bg-success/5 rounded">
                  <p className="text-xs sm:text-sm font-medium text-success mb-1">✅ Documento aprobado</p>
                  <p className="text-xs sm:text-sm text-foreground">El documento cumple con todos los requisitos necesarios.</p>
                </div>
              )}

              {/* Resumen de elementos validados - MÁS LIMPIO */}
              {selectedDocument.elementoStatus && Object.keys(selectedDocument.elementoStatus).length > 0 && (
                <div className="space-y-3 bg-muted/50 p-3 sm:p-4 rounded-lg border border-muted-foreground/10">
                  <p className="font-semibold text-sm">✓/✗ Elementos validados:</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {Object.entries(selectedDocument.elementoStatus).map(([elemento, encontrado]) => (
                      <div 
                        key={elemento}
                        className="text-xs sm:text-sm p-2 rounded"
                      >
                        {encontrado ? (
                          <>
                            <Check className="h-4 w-4 inline text-success font-bold mr-1" />
                            <span className="capitalize">{elemento}</span>
                          </>
                        ) : (
                          <>
                            <X className="h-4 w-4 inline text-destructive font-bold mr-1" />
                            <span className="capitalize">{elemento}</span>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Comparación detallada - COLAPSADO para no sobrecargar */}
              {selectedDocument.differences && selectedDocument.differences.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer font-semibold text-sm text-destructive hover:text-destructive/80 flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 group-open:rotate-90 transition-transform" />
                    <span>Por qué fue rechazado ({selectedDocument.differences.length} elemento{selectedDocument.differences.length !== 1 ? 's' : ''})</span>
                  </summary>
                  <div className="space-y-2 mt-3 pl-4 border-l-2 border-destructive/30">
                    {selectedDocument.differences.map((diff, idx) => (
                      <div key={idx} className="text-xs sm:text-sm space-y-1">
                        <p className="font-semibold text-destructive flex items-center gap-1">
                          <X className="h-3 w-3" />
                          {diff.elemento.toUpperCase()}
                        </p>
                        <p className="text-muted-foreground italic">{diff.problema}</p>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* Acciones */}
              <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full sm:w-auto text-xs sm:text-sm"
                  onClick={() => onCopyDetails(selectedDocument.id)}
                >
                  <Copy className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                  Copiar
                </Button>
                <Button
                  size="sm"
                  className="w-full sm:w-auto text-xs sm:text-sm"
                  onClick={() => {
                    onRetry(selectedDocument.id)
                    setSelectedDocument(null)
                  }}
                >
                  <RefreshCw className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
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
