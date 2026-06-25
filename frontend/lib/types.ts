export type SessionState = {
  accessToken: string
  access?: string
  refreshToken: string
  username: string
  email: string
  nombreCompleto: string
  cedula?: string
  mustChangePassword: boolean
  isStaff?: boolean
  isSuperuser?: boolean
  userType?: "ESTUDIANTE" | "DOCENTE" | "DESCONOCIDO"
  userRole?: "student" | "teacher" | "calidad"
  role?: "student" | "teacher" | "calidad"
} | null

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
  // User identification
  id: number
  username: string
  email: string
  nombre_completo: string
  cedula?: string
  // Permissions
  is_staff?: boolean
  is_superuser?: boolean
  // Role detection by email domain
  user_type?: "ESTUDIANTE" | "DOCENTE" | "DESCONOCIDO"
  role?: "estudiante" | "docente" | "calidad"
  user_role?: "estudiante" | "docente" | "calidad"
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

export interface Estandar {
  id: string
  nombre: string
}

export interface EjeCAC {
  eje_id: string
  eje_nombre: string
  estandares: Estandar[]
}

export interface StandardsResponse {
  ejes: EjeCAC[]
}

export type DocumentoInstitucionalType = "memorando" | "horario_docente" | "calendario_actividades" | string

export interface InstitucionalValidationRequest {
  tipo_documento: DocumentoInstitucionalType
  firmas_detectadas: number
  sellos_detectados: number
  logo_detectado: boolean
  fecha_detectada: boolean
}

export interface InstitucionalValidationResponse {
  estado: "APROBADO" | "RECHAZADO"
  errores: string[]
}

export type TipoDocumento = string

export interface DocumentValidationHistoryItem {
  id: string
  fileName: string
  tipo: TipoDocumento
  tipoDocumento: string
  eje?: string
  estandar?: string
  estado: "APROBADO" | "RECHAZADO" | "PENDIENTE"
  firmas: number
  sellos: number
  logo: boolean
  fecha: boolean
  errores?: string[]
  fechaValidacion?: string
  firmasDetectadas?: number
  sellosDetectados?: number
  archivoUrl?: string
  timestamp: string
}

export interface DocumentValidationRequestPayload {
  tipo_documento: string
  firmas_detectadas: number
  sellos_detectados: number
  logo_detectado: boolean
  fecha_detectada: boolean
  archivo_path?: string
}

export interface DocumentValidationResponsePayload {
  estado: string
  errores: string[]
}

export interface InstitucionalDocumentRecord {
  id: string
  tipo: DocumentoInstitucionalType
  firmas: number
  sellos: number
  logo: boolean
  fecha: boolean
  estado: "APROBADO" | "RECHAZADO"
  errores?: string[]
  timestamp: string
}
