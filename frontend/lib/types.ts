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

export interface AuthRegisterPayload {
  nombres: string
  apellidos: string
  correo_institucional: string
}

export interface AuthLoginPayload {
  correo_institucional: string
  password: string
}

export interface AuthChangePasswordPayload {
  current_password: string
  new_password: string
  confirm_password: string
}

export interface AuthSessionUser {
  id: number
  username: string
  email: string
  nombre_completo: string
  cedula?: string
  is_staff?: boolean
  is_superuser?: boolean
}

export interface AuthLoginResponse {
  message: string
  tokens: {
    refresh: string
    access: string
  }
  must_change_password: boolean
  usuario: AuthSessionUser
}

export interface AuthRegisterResponse {
  message: string
  correo_institucional: string
  cedula: string
  must_change_password: boolean
  temp_password_expires_at: string | null
}

export interface GenerateFormatPayload {
  formato: "practicas" | "vinculacion" | "investigacion" | "rubrica"
  carrera: "TI" | "SOFT" | "AGRONE" | "AGROPE"
  semestre: number
  tipo_practicas?: "PPP1" | "PPP2"
  celular?: string
  correo_personal?: string
}
