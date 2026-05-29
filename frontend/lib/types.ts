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

export interface GenerateFormatPayload {
  formato: "practicas" | "vinculacion" | "investigacion" | "rubrica"
  carrera: "TI" | "SOFT" | "AGRONE" | "AGROPE"
  semestre: number
  tipo_practicas?: "PPP1" | "PPP2"
  celular?: string
  correo_personal?: string
}

export interface GenerateFormatResult {
  blob: Blob
  codigoDocumento: string | null
}

export type PppReviewState = "pendiente" | "en_revision" | "aprobado" | "rechazado"

export interface UploadScannedPppResponse {
  message: string
  codigo_documento: string
  estado: string
  reason: string
  details?: Record<string, string>
}

export interface PppReviewQueueItem {
  id: number
  codigo: string
  usuario_nombre: string
  usuario_email: string
  email_institucional: string
  nombre_estudiante: string
  cedula_estudiante: string
  carrera: string
  semestre: number
  tipo_practicas: string
  periodo: string
  empresa: string
  supervisor: string
  celular: string
  correo_personal: string
  estado: string
  motivo_rechazo: string
  fecha_generacion: string
  fecha_escaneado: string | null
  fecha_revision: string | null
  pdf_original_url?: string | null
  pdf_escaneado_url?: string | null
}

export interface PppReviewQueueResponse {
  items: PppReviewQueueItem[]
  total: number
}

export interface PppReviewDecisionPayload {
  codigo_documento: string
  accion: "aprobar" | "rechazar"
  motivo_rechazo?: string
}

export interface PppReviewDecisionResponse {
  message: string
  codigo_documento: string
  estado: string
  motivo_rechazo?: string
}

// Document Validation Module Types
export type TipoDocumento = "memorando" | "horario_docente" | "calendario_actividades"

export interface DocumentValidationRequestPayload {
  tipo_documento: TipoDocumento
  firmas_detectadas: number
  sellos_detectados: number
  logo_detectado?: boolean
  fecha_detectada?: boolean
}

export interface DocumentValidationResponsePayload {
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"
  errores: string[]
}

export interface DocumentValidationHistoryItem {
  id: string
  fileName: string
  tipoDocumento: TipoDocumento
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"
  errores: string[]
  fechaValidacion: string
  firmasDetectadas: number
  sellosDetectados: number
  rutaRepositorio?: string
}
