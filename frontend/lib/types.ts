export type DocumentStatus = "aprobado" | "rechazado" | "pendiente"
export type DocumentType = "digital" | "escaneado" | "desconocido"

export interface ValidationDifference {
  elemento: string
  requerido: string
  actual: string
  problema: string
}

export interface Document {
  id: string
  fileName: string
  uploadDate: string
  uploadTime: string // HH:mm:ss
  status: DocumentStatus
  format: string // Nombre del formato/plantilla
  detectedType?: DocumentType // Tipo detectado automáticamente
  validationTime?: number // en segundos
  rejectionReason?: string
  differences?: ValidationDifference[] // Detalles de qué no coincide
  elementoStatus?: Record<string, boolean> // Qué elementos se encontraron (true/false)
  fileUrl?: string // URL del archivo para vista previa
}

export interface UserStats {
  approved: number
  rejected: number
  pending: number
  attemptsRemaining: number
  maxAttempts: number
}

export interface User {
  id: string
  name: string
  email: string
  remainingAttempts: number
  maxAttempts: number
}
