"use client"

import { useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Cloud, Upload, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface UploadZoneProps {
  onUpload: (file: File, format: string) => void
  loading?: boolean
}

const FORMATS = [
  { value: "justificacion", label: "Justificación de Falta" },
  { value: "informe", label: "Informe de Vinculación" },
  { value: "certificado", label: "Certificado de Tutoría" },
  { value: "solicitud", label: "Solicitud de Registro" },
  { value: "constancia", label: "Constancia Oficial" },
  { value: "calendario", label: "Calendario de Labores y Actividades" },
]

export function UploadZone({ onUpload, loading = false }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFormat, setSelectedFormat] = useState<string>("")

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (!loading) {
      e.preventDefault()
      setIsDragging(true)
    }
  }, [loading])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (!loading) {
      const file = e.dataTransfer.files[0]
      if (file && file.type === "application/pdf" && selectedFormat) {
        onUpload(file, selectedFormat)
      }
    }
  }, [onUpload, selectedFormat, loading])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (!loading) {
      const file = e.target.files?.[0]
      if (file && file.type === "application/pdf" && selectedFormat) {
        onUpload(file, selectedFormat)
      }
    }
  }, [onUpload, selectedFormat, loading])

  return (
    <Card className="h-full">
      <CardHeader className="pb-2 sm:pb-3">
        <CardTitle className="text-base sm:text-lg font-semibold">
          CARGAR NUEVO DOCUMENTO
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 sm:space-y-4">
        {/* Selector de formato */}
        <div>
          <label className="text-xs sm:text-sm font-medium mb-2 block">
            Selecciona el formato a validar:
          </label>
          <Select value={selectedFormat} onValueChange={setSelectedFormat}>
            <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm">
              <SelectValue placeholder="Elige un formato..." />
            </SelectTrigger>
            <SelectContent>
              {FORMATS.map((format) => (
                <SelectItem key={format.value} value={format.value} className="text-xs sm:text-sm">
                  {format.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Zona de carga */}
        <label
          htmlFor="file-upload"
          className={cn(
            "flex flex-col items-center justify-center min-h-[150px] sm:min-h-[200px] border-2 border-dashed rounded-lg transition-all",
            !selectedFormat || loading
              ? "border-muted-foreground/20 bg-muted/30 cursor-not-allowed opacity-50"
              : isDragging
                ? "border-primary bg-primary/5 cursor-pointer"
                : "border-muted-foreground/30 bg-muted/50 hover:border-primary hover:bg-primary/5 cursor-pointer"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex flex-col items-center gap-2 sm:gap-3 text-center p-4 sm:p-6">
            <div className="bg-muted rounded-full p-2 sm:p-4">
              {loading ? (
                <Upload className="h-6 w-6 sm:h-10 sm:w-10 text-muted-foreground animate-pulse" />
              ) : isDragging ? (
                <Upload className="h-6 w-6 sm:h-10 sm:w-10 text-primary" />
              ) : (
                <Cloud className="h-6 w-6 sm:h-10 sm:w-10 text-muted-foreground" />
              )}
            </div>
            <div>
              <p className="font-semibold text-foreground text-xs sm:text-base">
                {loading ? "SUBIENDO DOCUMENTO..." : "SUBIR DOCUMENTO (PDF)"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {loading ? "Por favor espera..." : "Arrastra tu archivo o haz clic"}
              </p>
            </div>
            {!selectedFormat && (
              <span className="text-xs px-2 py-1 rounded-full bg-warning/10 text-warning">
                Selecciona un formato
              </span>
            )}
          </div>
          <input
            id="file-upload"
            type="file"
            accept=".pdf"
            className="sr-only"
            onChange={handleFileSelect}
            disabled={!selectedFormat || loading}
          />
        </label>

        {/* Información sobre formatos */}
        {selectedFormat && (
          <div className="p-2 sm:p-3 bg-blue-50 rounded border border-blue-200">
            <p className="text-xs font-medium text-blue-900">
              ℹ️ Se validará como:{" "}
              <span className="font-semibold break-words">
                {FORMATS.find((f) => f.value === selectedFormat)?.label}
              </span>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
