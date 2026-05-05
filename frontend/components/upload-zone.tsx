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
}

const FORMATS = [
  { value: "informe", label: "Informe de Vinculación" },
  { value: "certificado", label: "Certificado de Tutoría" },
  { value: "solicitud", label: "Solicitud de Registro" },
  { value: "justificacion", label: "Justificación de Falta" },
  { value: "constancia", label: "Constancia Oficial" },
]

export function UploadZone({ onUpload }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFormat, setSelectedFormat] = useState<string>("")

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file && file.type === "application/pdf" && selectedFormat) {
      onUpload(file, selectedFormat)
    }
  }, [onUpload, selectedFormat])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === "application/pdf" && selectedFormat) {
      onUpload(file, selectedFormat)
    }
  }, [onUpload, selectedFormat])

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-semibold">
          CARGAR NUEVO DOCUMENTO
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Selector de formato */}
        <div>
          <label className="text-sm font-medium mb-2 block">
            Selecciona el formato a validar:
          </label>
          <Select value={selectedFormat} onValueChange={setSelectedFormat}>
            <SelectTrigger>
              <SelectValue placeholder="Elige un formato..." />
            </SelectTrigger>
            <SelectContent>
              {FORMATS.map((format) => (
                <SelectItem key={format.value} value={format.value}>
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
            "flex flex-col items-center justify-center min-h-[200px] border-2 border-dashed rounded-lg transition-all",
            !selectedFormat
              ? "border-muted-foreground/20 bg-muted/30 cursor-not-allowed opacity-50"
              : isDragging
                ? "border-primary bg-primary/5 cursor-pointer"
                : "border-muted-foreground/30 bg-muted/50 hover:border-primary hover:bg-primary/5 cursor-pointer"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex flex-col items-center gap-3 text-center p-6">
            <div className="bg-muted rounded-full p-4">
              {isDragging ? (
                <Upload className="h-10 w-10 text-primary" />
              ) : (
                <Cloud className="h-10 w-10 text-muted-foreground" />
              )}
            </div>
            <div>
              <p className="font-semibold text-foreground">
                SUBIR DOCUMENTO (PDF)
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Arrastra tu archivo aquí o haz clic para seleccionar
              </p>
            </div>
            {!selectedFormat && (
              <span className="text-xs px-3 py-1 rounded-full bg-warning/10 text-warning">
                Selecciona un formato primero
              </span>
            )}
          </div>
          <input
            id="file-upload"
            type="file"
            accept=".pdf"
            className="sr-only"
            onChange={handleFileSelect}
            disabled={!selectedFormat}
          />
        </label>

        {/* Información sobre formatos */}
        {selectedFormat && (
          <div className="p-3 bg-blue-50 rounded border border-blue-200">
            <p className="text-xs font-medium text-blue-900">
              ℹ️ Tu documento será validado como:{" "}
              <span className="font-semibold">
                {FORMATS.find((f) => f.value === selectedFormat)?.label}
              </span>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
