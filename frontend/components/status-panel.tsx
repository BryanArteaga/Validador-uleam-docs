"use client"

import { Document } from "@/lib/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Check, X, Minus } from "lucide-react"

interface StatusPanelProps {
  documents: Document[]
}

export function StatusPanel({ documents }: StatusPanelProps) {
  const recentDocuments = documents.slice(0, 4)
  
  // Calcular estadísticas
  const totalDocuments = documents.length
  const approvedCount = documents.filter(d => d.status === "aprobado").length
  const firstTimeApprovalRate = totalDocuments > 0 
    ? Math.round((approvedCount / totalDocuments) * 100)
    : 0

  const averageValidationTime = documents.length > 0
    ? Math.round(documents.reduce((sum, doc) => sum + (doc.validationTime || 0), 0) / documents.length)
    : 0

  // Encontrar elemento que más falla
  const failureCount: Record<string, number> = {}
  documents.forEach(doc => {
    if (doc.differences) {
      doc.differences.forEach(diff => {
        failureCount[diff.elemento] = (failureCount[diff.elemento] || 0) + 1
      })
    }
  })
  
  const topFailingElement = Object.entries(failureCount).length > 0
    ? Object.entries(failureCount).sort(([, a], [, b]) => b - a)[0][0]
    : "N/A"

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold text-center">
          ESTADO GENERAL
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Documentos recientes */}
        <div className="space-y-2">
          {recentDocuments.map((doc) => (
            <div key={doc.id} className="flex items-center gap-2">
              {doc.status === "aprobado" ? (
                <Check className="h-4 w-4 text-success shrink-0" />
              ) : doc.status === "rechazado" ? (
                <X className="h-4 w-4 text-destructive shrink-0" />
              ) : (
                <Minus className="h-4 w-4 text-warning shrink-0" />
              )}
              <div className="h-2 flex-1 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full ${
                    doc.status === "aprobado"
                      ? "bg-success"
                      : doc.status === "rechazado"
                        ? "bg-destructive"
                        : "bg-warning"
                  }`}
                  style={{
                    width:
                      doc.status === "aprobado"
                        ? "100%"
                        : doc.status === "rechazado"
                          ? "60%"
                          : "30%",
                  }}
                />
              </div>
            </div>
          ))}
          {recentDocuments.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-2">
              Sin documentos aun
            </p>
          )}
        </div>

        {/* Estadísticas */}
        {totalDocuments > 0 && (
          <div className="border-t pt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tasa aprobación:</span>
              <span className="font-semibold text-success">{firstTimeApprovalRate}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tiempo promedio:</span>
              <span className="font-semibold">{averageValidationTime}s</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Error frecuente:</span>
              <span className="font-semibold text-destructive">{topFailingElement}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
