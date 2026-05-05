"use client"

import { Document } from "@/lib/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { TrendingUp, Clock, AlertCircle } from "lucide-react"

interface StatusPanelProps {
  documents: Document[]
}

export function StatusPanel({ documents }: StatusPanelProps) {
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
      <CardHeader className="pb-2 sm:pb-3">
        <CardTitle className="text-base sm:text-lg font-semibold text-center">
          ESTADO GENERAL
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 sm:space-y-4">
        {totalDocuments === 0 ? (
          <div className="text-center py-6 sm:py-8">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Carga documentos para ver estadísticas
            </p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {/* Tasa de aprobación */}
            <div className="flex items-start gap-2 sm:gap-3 p-2 sm:p-3 bg-muted/50 rounded-lg">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-success mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">Tasa de aprobación</p>
                <p className="text-xl sm:text-2xl font-bold text-success">{firstTimeApprovalRate}%</p>
              </div>
            </div>

            {/* Tiempo promedio */}
            <div className="flex items-start gap-2 sm:gap-3 p-2 sm:p-3 bg-muted/50 rounded-lg">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">Tiempo promedio</p>
                <p className="text-xl sm:text-2xl font-bold text-blue-500">{averageValidationTime}s</p>
              </div>
            </div>

            {/* Error frecuente */}
            <div className="flex items-start gap-2 sm:gap-3 p-2 sm:p-3 bg-muted/50 rounded-lg">
              <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-warning mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">Error frecuente</p>
                <p className="text-base sm:text-lg font-bold text-warning truncate">{topFailingElement}</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
