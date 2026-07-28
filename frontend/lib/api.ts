/**
 * API client for communicating with Django backend
 */

import {
  AuthChangePasswordPayload,
  AuthLoginPayload,
  AuthLoginResponse,
  AuthRegisterPayload,
  AuthRegisterResponse,
  CreateUserPayload,
  UpdateUserPayload,
  UserManagement,
  Document,
  DocumentStatus,
  ValidationDifference,
  DocumentValidationRequestPayload,
  DocumentValidationResponsePayload,
  FormatTemplate,
  FormatPayload,
  FormatListResponse,
  Eje,
  EjePayload,
} from "./types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"

// ── Token helpers ──────────────────────────────────────────────

interface StoredSession {
  accessToken: string
  refreshToken: string
  [key: string]: unknown
}

function getSession(): StoredSession | null {
  if (typeof window === "undefined") return null
  const raw = window.localStorage.getItem("uleam-session")
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as StoredSession
    if (!s.accessToken) s.accessToken = (s as any).access || ""
    if (!s.refreshToken) s.refreshToken = ""
    return s
  } catch {
    return null
  }
}

function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]))
    return payload.exp * 1000 < Date.now()
  } catch {
    return true
  }
}

/**
 * Obtiene un access token válido, renovándolo automáticamente si expiró.
 * Retorna el token o lanza un error si no se puede renovar.
 */
export async function getValidAccessToken(): Promise<string> {
  const session = getSession()
  if (!session || !session.accessToken || !session.refreshToken) {
    throw new Error("No hay sesión activa")
  }

  if (!isTokenExpired(session.accessToken)) {
    return session.accessToken
  }

  // Token expirado → renovar
  const resp = await fetch(`${API_BASE_URL}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: session.refreshToken }),
  })

  if (!resp.ok) {
    window.localStorage.removeItem("uleam-session")
    if (typeof window !== "undefined") {
      window.location.href = "/"
    }
    throw new Error("Sesión expirada. Redirigiendo al inicio...")
  }

  const data = await resp.json()
  session.accessToken = data.access
  window.localStorage.setItem("uleam-session", JSON.stringify(session))
  return data.access
}

/**
 * Wrapper fetch que añade auth y renueva token automáticamente en 401.
 */
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = await getValidAccessToken()
  const resp = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  })

  // Si dio 401, el token pudo expirar entre la verificación y la llamada
  if (resp.status === 401) {
    try {
      const newToken = await getValidAccessToken()  // fuerza refresh
      const retryResp = await fetch(url, {
        ...options,
        headers: {
          ...options.headers,
          Authorization: `Bearer ${newToken}`,
        },
      })
      return retryResp
    } catch {
      return resp
    }
  }

  return resp
}

// Log API configuration for debugging
if (typeof window !== 'undefined') {
  console.log('[API Config] API_BASE_URL:', API_BASE_URL)
}

interface BackendDocument {
  id: number
  usuario: number
  usuario_nombre: string
  archivo: string
  archivo_url?: string
  estado: string
  plantilla: string
  tipo_detectado?: "digital" | "escaneado" | "desconocido" | null
  tiempo_validacion: number | null
  razon_rechazo: string
  diferencias: ValidationDifference[]
  elemento_status?: Record<string, boolean>
  fecha_carga: string
  fecha_validacion: string | null
}

/**
 * Convert backend document format to frontend format
 */
function convertBackendDocument(doc: BackendDocument): Document {
  const fecha = new Date(doc.fecha_carga)
  const uploadDate = fecha.toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
  const uploadTime = fecha.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })

  // Construir URL del archivo - SIMPLE Y SEGURO
  let fileUrl: string | undefined
  if (doc.archivo_url) {
    // Usar la ruta relativa que retorna el backend
    fileUrl = `${API_BASE_URL.replace('/api', '')}/media/${doc.archivo_url}`
  } else if (doc.archivo) {
    // Fallback: si no está archivo_url, usar archivo
    const filePath = doc.archivo.replace(/^media\//, '').replace(/^\//, '')
    fileUrl = `${API_BASE_URL.replace('/api', '')}/media/${filePath}`
  }

  return {
    id: doc.id.toString(),
    fileName: doc.archivo.split("/").pop() || doc.archivo,
    uploadDate,
    uploadTime,
    status: doc.estado as DocumentStatus,
    format: doc.plantilla,
    detectedType: (doc.tipo_detectado as "digital" | "escaneado" | "desconocido" | undefined) || undefined,
    validationTime: doc.tiempo_validacion || undefined,
    rejectionReason: doc.razon_rechazo || undefined,
    differences: doc.diferencias || [],
    elementoStatus: doc.elemento_status || {},
    fileUrl,
  }
}

/**
 * Get all documents
 */
export async function getDocuments(): Promise<Document[]> {
  try {
    const url = `${API_BASE_URL}/documents/`
    console.log('[API] Fetching documents from:', url)
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })
    
    if (!response.ok) {
      const errorData = await response.text()
      console.error(`[API Error] Status ${response.status}:`, errorData)
      throw new Error(`Failed to fetch documents: ${response.status} ${response.statusText}`)
    }
    
    const data: BackendDocument[] = await response.json()
    console.log('[API] Documents fetched successfully:', data.length)
    return data.map(convertBackendDocument)
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error("[API Error] Error fetching documents:", errorMessage)
    
    // Check if it's a network error or CORS issue
    if (errorMessage.includes('Failed to fetch') || errorMessage.includes('Network')) {
      console.error('[API Error] Network error. Is the backend running at', API_BASE_URL, '?')
    }
    
    return []
  }
}

/**
 * Upload a document
 */
export async function uploadDocument(
  file: File,
  format: string,
  signal?: AbortSignal
): Promise<Document | null> {
  try {
    const token = await getValidAccessToken()
    const session = getSession()
    const userId = (session as any)?.userId || 1
    const url = `${API_BASE_URL}/documents/`
    console.log('[API] Uploading document to:', url, 'Format:', format)
    
    const formData = new FormData()
    formData.append("archivo", file)
    formData.append("plantilla_nombre", format)
    formData.append("usuario", String(userId))
    formData.append("estado", "pendiente")

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
      signal,
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error(`[API Error] Status ${response.status}:`, errorData)
      throw new Error(`Failed to upload document: ${response.status} ${response.statusText}`)
    }
    
    const data: BackendDocument = await response.json()
    console.log('[API] Document uploaded successfully:', data.id)
    return convertBackendDocument(data)
  } catch (error) {
    // Re-throw AbortError so the caller can detect cancellation
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error("[API Error] Error uploading document:", errorMessage)
    
    // Check if it's a network error or CORS issue
    if (errorMessage.includes('Failed to fetch') || errorMessage.includes('Network')) {
      console.error('[API Error] Network error. Is the backend running at', API_BASE_URL, '?')
    }
    
    return null
  }
}

/**
 * Get a single document
 */
export async function getDocument(id: string): Promise<Document | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/documents/${id}/`)
    if (!response.ok) throw new Error("Failed to fetch document")
    const data: BackendDocument = await response.json()
    return convertBackendDocument(data)
  } catch (error) {
    console.error("Error fetching document:", error)
    return null
  }
}

/**
 * Delete a document
 */
export async function deleteDocument(id: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/documents/${id}/`, {
      method: "DELETE",
    })
    return response.ok || response.status === 204
  } catch (error) {
    console.error("Error deleting document:", error)
    return false
  }
}

/**
 * Retry validation for a document
 */
export async function retryValidation(id: string): Promise<Document | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/documents/${id}/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        estado: "pendiente",
      }),
    })

    if (!response.ok) throw new Error("Failed to retry validation")
    const data: BackendDocument = await response.json()
    return convertBackendDocument(data)
  } catch (error) {
    console.error("Error retrying validation:", error)
    return null
  }
}

/**
 * Clear all documents from history and repository for the authenticated user
 */
export async function clearDocumentHistory(accessToken?: string): Promise<boolean> {
  try {
    const url = `${API_BASE_URL}/documents/clear_history/`
    console.log('[API] Clearing history from:', url)
    
    const response = accessToken
      ? await fetch(url, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        })
      : await authFetch(url, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
        })

    if (!response.ok) {
      const errorData = await response.text()
      console.error(`[API Error] Status ${response.status}:`, errorData)
      throw new Error(`Failed to clear history: ${response.status}`)
    }

    const data = await response.json()
    console.log('[API] History cleared successfully:', data)
    return true
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.error("[API Error] Error clearing history:", errorMessage)
    return false
  }
}

export async function registerUser(
  payload: AuthRegisterPayload,
): Promise<AuthRegisterResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/register/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data?.detail || data?.message || 'No se pudo registrar el usuario')
  }

  return data
}

export async function loginUser(
  payload: AuthLoginPayload,
): Promise<AuthLoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message =
      data?.detail ||
      data?.password?.[0] ||
      data?.correo_institucional?.[0] ||
      data?.non_field_errors?.[0] ||
      'No se pudo iniciar sesión'
    throw new Error(message)
  }

  return data
}

export async function changePassword(
  payload: AuthChangePasswordPayload,
  accessToken?: string,
): Promise<{ message: string }> {
  const token = accessToken || await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/auth/change-password/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.detail || data?.current_password?.[0] || data?.new_password?.[0] || data?.confirm_password?.[0] || 'No se pudo cambiar la contraseña'
    throw new Error(message)
  }

  return data
}

export async function resendTemporaryPassword(
  correoInstitucional: string,
): Promise<{ message: string; correo: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/resend-password/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      correo_institucional: correoInstitucional,
    }),
  })

  const data = await response.json()

  if (!response.ok) {
    if (response.status === 429) {
      const retryAfter = data?.retry_after || 300
      throw new Error(`Por favor, espera ${retryAfter} segundos antes de solicitar otro reenvío`)
    }
    const message = data?.error || data?.detail || 'No se pudo reenviar la contraseña'
    throw new Error(message)
  }

  return data
}

export async function downloadTemplateWithData(
  templateName: string,
  accessToken?: string,
): Promise<void> {
  try {
    const response = await (accessToken
      ? fetch(`${API_BASE_URL}/templates/${templateName}/`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
        })
      : authFetch(`${API_BASE_URL}/templates/${templateName}/`, { method: 'GET' })
    )

    if (!response.ok) {
      throw new Error(`No se pudo descargar el template: ${response.statusText}`)
    }

    const html = await response.text()
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = templateName.endsWith('.html') ? templateName : `${templateName}.html`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error desconocido'
    throw new Error(`No se pudo descargar el formato: ${message}`)
  }
}

/**
 * Get repository list for the authenticated user
 */
export async function getRepositoryList(accessToken?: string) {
  const url = `${API_BASE_URL.replace('/api','')}/api/repository/list/`;
  try {
    const response = await (accessToken
      ? fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        })
      : authFetch(url, { headers: { 'Content-Type': 'application/json' } })
    )

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`Failed to fetch repository list: ${response.status} ${text}`)
    }

    const data = await response.json()
    // Expect { success: true, total: n, documentos: [...] }
    return data.documentos || []
  } catch (error) {
    console.error('[API] getRepositoryList error', error)
    return []
  }
}

export async function deleteRepositoryDocument(id: string | number, accessToken?: string): Promise<boolean> {
  const url = `${API_BASE_URL.replace('/api','')}/api/repository/delete/${id}/`;
  try {
    const response = await (accessToken
      ? fetch(url, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        })
      : authFetch(url, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
        })
    )

    if (!response.ok) {
      const text = await response.text()
      console.error(`[API] Failed to delete repository document: ${response.status} ${text}`)
      return false
    }

    return true
  } catch (error) {
    console.error('[API] deleteRepositoryDocument error', error)
    return false
  }
}

/**
 * Save validated document metadata into institutional repository (simulado)
 */
export async function saveRepository(payload: any, accessToken?: string) {
  const url = `${API_BASE_URL.replace('/api','')}/api/repository/save/`;
  try {
    const response = await (accessToken
      ? fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(payload),
        })
      : authFetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
    )

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`Failed to save repository: ${response.status} ${text}`)
    }

    return await response.json()
  } catch (error) {
    console.error('[API] saveRepository error', error)
    throw error
  }
}

/**
 * Fetch the CAC standards catalog (ejes + estandares)
 */
export async function fetchStandards() {
  const url = `${API_BASE_URL}/standards/`;
  try {
    const response = await fetch(url, { method: 'GET' })
    if (!response.ok) throw new Error(`Failed to fetch standards: ${response.status}`)
    const data = await response.json()
    return data.ejes || []
  } catch (error) {
    console.error('[API] fetchStandards error', error)
    return []
  }
}

/**
 * Validate document using institutional validation module
 */
export async function validateDocument(
  payload: DocumentValidationRequestPayload,
  accessToken?: string,
): Promise<DocumentValidationResponsePayload> {
  const response = await (accessToken
    ? fetch(`${API_BASE_URL}/validate-document/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      })
    : authFetch(`${API_BASE_URL}/validate-document/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
  )

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.detail || data?.error || 'No se pudo validar el documento')
  }

  return data as DocumentValidationResponsePayload
}

// ── User Management API ───────────────────────────────────────

/**
 * List all users (requires gestionar_usuarios permission)
 */
export async function getUsers(): Promise<UserManagement[]> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/users/`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudieron obtener los usuarios')
  }

  const data = await response.json()
  return data.usuarios || []
}

/**
 * Create a new user (requires gestionar_usuarios permission)
 */
export async function createUser(
  payload: CreateUserPayload,
): Promise<{ usuario: UserManagement; contrasena_default: string }> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/users/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.nombres?.[0] || data?.apellidos?.[0] || data?.correo_institucional?.[0] || data?.error || 'No se pudo crear el usuario'
    throw new Error(message)
  }

  return data
}

/**
 * Update user data and permissions
 */
export async function updateUser(
  userId: number,
  payload: UpdateUserPayload,
): Promise<UserManagement> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/users/${userId}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.error || data?.nombres?.[0] || data?.apellidos?.[0] || 'No se pudo actualizar el usuario'
    throw new Error(message)
  }

  return data
}

/**
 * Deactivate a user (soft delete, preserves audit trail)
 */
export async function deleteUser(userId: number): Promise<void> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/users/${userId}/`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudo desactivar el usuario')
  }
}

/**
 * Reactivate a deactivated user
 */
export async function activateUser(userId: number): Promise<void> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/users/${userId}/activate/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudo activar el usuario')
  }
}

export async function getSiteConfig(): Promise<{ storage_path: string; updated_at: string; updated_by: string | null }> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/config/storage/`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error('No se pudo obtener la configuración')
  return response.json()
}

export async function updateSiteConfig(storage_path: string): Promise<{ storage_path: string; updated_at: string; updated_by: string | null }> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/config/storage/`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ storage_path }),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.detail || 'No se pudo guardar la configuración')
  }
  return response.json()
}

/**
 * Obtener defaults de elementos_requeridos para pre-llenar formato
 */
export async function getFormatDefaults(ejeId: string, ejeNombre?: string): Promise<{ elementos_requeridos: Record<string, string[]>; source: string }> {
  const token = await getValidAccessToken()
  const params = new URLSearchParams({ eje_id: ejeId })
  if (ejeNombre) params.set('eje_nombre', ejeNombre)
  const response = await fetch(`${API_BASE_URL}/format-defaults/?${params.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    return { elementos_requeridos: {}, source: 'error' }
  }
  return response.json()
}

// ── Ejes API ────────────────────────────────────────────────

export async function getEjes(): Promise<Eje[]> {
  const token = await getValidAccessToken()
  const allEjes: Eje[] = []
  let url = `${API_BASE_URL}/ejes/`
  while (url) {
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data?.error || 'No se pudieron obtener los ejes')
    }
    const data = await response.json()
    if (Array.isArray(data)) return data
    allEjes.push(...(data.results || []))
    url = data.next || ""
  }
  return allEjes
}

export async function createEje(payload: EjePayload): Promise<Eje> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/ejes/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.detail || data?.nombre?.[0] || 'Error al crear eje')
  }
  return response.json()
}

export async function updateEje(id: number, payload: Partial<EjePayload>): Promise<Eje> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/ejes/${id}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.detail || 'Error al actualizar eje')
  }
  return response.json()
}

export async function deleteEje(id: number): Promise<void> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/ejes/${id}/`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || data?.detail || 'Error al eliminar eje')
  }
}

// ── Format Templates API ────────────────────────────────────

/**
 * Listar todos los formatos de validación
 */
export async function getFormats(page = 1, ejeId?: number | null): Promise<FormatListResponse> {
  const token = await getValidAccessToken()
  const params = new URLSearchParams({ page: page.toString() })
  if (ejeId) params.set('eje', ejeId.toString())
  const response = await fetch(`${API_BASE_URL}/formats/?${params}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudieron obtener los formatos')
  }

  return response.json()
}

/**
 * Obtener detalle de un formato
 */
export async function getFormat(id: number): Promise<FormatTemplate> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/formats/${id}/`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudo obtener el formato')
  }

  return response.json()
}

/**
 * Crear un nuevo formato
 */
export async function createFormat(payload: FormatPayload): Promise<FormatTemplate> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/formats/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.nombre?.[0] || data?.error || 'No se pudo crear el formato'
    throw new Error(message)
  }

  return data
}

/**
 * Actualizar un formato completo
 */
export async function updateFormat(id: number, payload: FormatPayload): Promise<FormatTemplate> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/formats/${id}/`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.nombre?.[0] || data?.error || 'No se pudo actualizar el formato'
    throw new Error(message)
  }

  return data
}

/**
 * Actualización parcial de un formato (ej: cambiar activa)
 */
export async function patchFormat(id: number, payload: Partial<FormatPayload>): Promise<FormatTemplate> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/formats/${id}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json()

  if (!response.ok) {
    const message = data?.error || 'No se pudo actualizar el formato'
    throw new Error(message)
  }

  return data
}

/**
 * Activar/desactivar un formato
 */
export async function toggleFormat(id: number, activa: boolean): Promise<FormatTemplate> {
  return patchFormat(id, { activa })
}

/**
 * Eliminar un formato
 */
export async function deleteFormat(id: number): Promise<void> {
  const token = await getValidAccessToken()
  const response = await fetch(`${API_BASE_URL}/formats/${id}/`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.error || 'No se pudo eliminar el formato')
  }
}
