// ── Roles y permisos ──────────────────────────────────────────

export type UserRole = "administrador" | "asistente_calidad" | "personal"

export interface UserPermissions {
  puede_validar: boolean
  puede_repositorio: boolean
  puede_dashboard_visual: boolean
  puede_gestionar_usuarios: boolean
  puede_formatos: boolean
}

// ── Session ───────────────────────────────────────────────────

export type SessionState = {
  accessToken: string
  access?: string
  refreshToken: string
  userId: number
  username: string
  email: string
  nombreCompleto: string
  cedula?: string
  mustChangePassword: boolean
  rol?: UserRole
  permissions?: UserPermissions
  isStaff?: boolean
  isSuperuser?: boolean
  // Legacy fields (backward compatibility)
  userType?: "ESTUDIANTE" | "DOCENTE" | "DESCONOCIDO"
  userRole?: string
  role?: string
} | null

// ── Documentos ────────────────────────────────────────────────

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
  uploadTime: string
  status: DocumentStatus
  format: string
  detectedType?: DocumentType
  validationTime?: number
  rejectionReason?: string
  differences?: ValidationDifference[]
  elementoStatus?: Record<string, boolean>
  fileUrl?: string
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

// ── Auth ──────────────────────────────────────────────────────

export interface AuthRegisterPayload {
  nombres: string
  apellidos: string
  correo_institucional: string
  rol?: UserRole
  cedula?: string
  carrera?: string
  celular?: string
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
  rol?: UserRole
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
  permisos: UserPermissions
}

export interface AuthRegisterResponse {
  message: string
  correo_institucional: string
  contrasena_default: string
  must_change_password: boolean
  usuario: {
    id: number
    username: string
    email: string
    nombre_completo: string
    rol: UserRole
  }
}

// ── Gestión de usuarios ───────────────────────────────────────

export interface UserManagement {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  nombre_completo: string
  cedula?: string
  rol: UserRole
  is_active: boolean
  puede_validar: boolean
  puede_repositorio: boolean
  puede_dashboard_visual: boolean
  puede_gestionar_usuarios: boolean
  puede_formatos: boolean
  must_change_password: boolean
  fecha_creacion?: string
}

export interface CreateUserPayload {
  nombres: string
  apellidos: string
  correo_institucional: string
  rol: UserRole
  cedula?: string
}

export interface UpdateUserPayload {
  nombres?: string
  apellidos?: string
  cedula?: string
  correo_personal?: string
  correo_institucional?: string
  rol?: UserRole
  puede_validar?: boolean
  puede_repositorio?: boolean
  puede_dashboard_visual?: boolean
  puede_gestionar_usuarios?: boolean
  puede_formatos?: boolean
}

// ── Estándares CAC ────────────────────────────────────────────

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

// ── Validación institucional ──────────────────────────────────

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

// ── Gestión de Formatos ──────────────────────────────────────

export type TipoDocumentoFormato = 'digital' | 'escaneado' | 'ambos'

export interface Eje {
  id: number
  nombre: string
  activo: boolean
  fecha_creacion: string
  formatos_count: number
}

export interface EjePayload {
  nombre: string
  activo?: boolean
}

export interface FormatTemplate {
  id: number
  nombre: string
  descripcion: string
  eje: number | null
  eje_nombre: string | null
  elementos_requeridos: Record<string, string[]>
  permitir_sin_ocr: boolean
  tipo_documento: TipoDocumentoFormato
  min_firmas: number
  min_sellos: number
  requiere_logo: boolean
  requiere_fecha: boolean
  activa: boolean
  fecha_creacion: string
  fecha_modificacion: string
}

export interface FormatPayload {
  nombre: string
  descripcion?: string
  eje: number | null
  elementos_requeridos: Record<string, string[]>
  permitir_sin_ocr: boolean
  tipo_documento: TipoDocumentoFormato
  min_firmas: number
  min_sellos: number
  requiere_logo: boolean
  requiere_fecha: boolean
  activa: boolean
}

export interface FormatListResponse {
  count: number
  next: string | null
  previous: string | null
  results: FormatTemplate[]
}
