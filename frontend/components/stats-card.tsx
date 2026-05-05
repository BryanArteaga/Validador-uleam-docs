"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DocumentStatus } from "@/lib/types"
import { X } from "lucide-react"

interface StatsCardProps {
  aprobados: number
  rechazados: number
  pendientes: number
  onStatClick: (status: DocumentStatus | null) => void
  activeFilter: DocumentStatus | null
}

export function StatsCard({ 
  aprobados, 
  rechazados, 
  pendientes, 
  onStatClick,
  activeFilter 
}: StatsCardProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-2 sm:pb-3">
        <CardTitle className="text-base sm:text-lg font-semibold text-center">
          ESTADISTICAS RAPIDAS
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 sm:space-y-3">
        <div className="space-y-2">
          <Button
            variant={activeFilter === "aprobado" ? "default" : "outline"}
            className="w-full flex items-center justify-between text-xs sm:text-sm px-2 sm:px-4 py-1 sm:py-2"
            onClick={() => onStatClick(activeFilter === "aprobado" ? null : "aprobado")}
          >
            <span className="font-bold">APROBADOS:</span>
            <span className="text-lg sm:text-xl font-bold">{aprobados}</span>
          </Button>

          <Button
            variant={activeFilter === "rechazado" ? "default" : "outline"}
            className="w-full flex items-center justify-between text-xs sm:text-sm px-2 sm:px-4 py-1 sm:py-2"
            onClick={() => onStatClick(activeFilter === "rechazado" ? null : "rechazado")}
          >
            <span className="font-bold">RECHAZADOS:</span>
            <span className="text-lg sm:text-xl font-bold">{rechazados}</span>
          </Button>

          <Button
            variant={activeFilter === "pendiente" ? "default" : "outline"}
            className="w-full flex items-center justify-between text-xs sm:text-sm px-2 sm:px-4 py-1 sm:py-2"
            onClick={() => onStatClick(activeFilter === "pendiente" ? null : "pendiente")}
          >
            <span className="font-bold">PENDIENTES:</span>
            <span className="text-lg sm:text-xl font-bold">{pendientes}</span>
          </Button>
        </div>

        {activeFilter && (
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-2">
              Filtro: {
                activeFilter === "aprobado" ? "APROBADOS" : 
                activeFilter === "rechazado" ? "RECHAZADOS" : 
                "PENDIENTES"
              }
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs sm:text-sm"
              onClick={() => onStatClick(null)}
            >
              <X className="h-3 w-3 mr-1" />
              Limpiar filtro
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
