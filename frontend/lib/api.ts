/**
 * API client for communicating with Django backend
 */

import {
  AuthChangePasswordPayload,
  AuthLoginPayload,
  AuthLoginResponse,
  AuthRegisterPayload,
  AuthRegisterResponse,
  Document,
  DocumentStatus,
  GenerateFormatResult,
  GenerateFormatPayload,
  PppReviewDecisionPayload,
  PppReviewDecisionResponse,
  PppReviewQueueResponse,
  UploadScannedPppResponse,
  ValidationDifference,
  DocumentValidationRequestPayload,
  DocumentValidationResponsePayload,
} from "./types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"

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
  format: string
): Promise<Document | null> {
  try {
    const url = `${API_BASE_URL}/documents/`
    console.log('[API] Uploading document to:', url, 'Format:', format)
    
    const formData = new FormData()
    formData.append("archivo", file)
    formData.append("plantilla_nombre", format)
    formData.append("usuario", "1") // Mock user ID
    formData.append("estado", "pendiente")

    const response = await fetch(url, {
      method: "POST",
      body: formData,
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
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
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
  accessToken: string,
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/auth/change-password/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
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
  accessToken: string,
): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/templates/${templateName}/`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    })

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
export async function getRepositoryList(accessToken: string) {
  const url = `${API_BASE_URL.replace('/api','')}/api/repository/list/`;
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    })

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

/**
 * Save validated document metadata into institutional repository (simulado)
 */
export async function saveRepository(payload: any, accessToken: string) {
  const url = `${API_BASE_URL.replace('/api','')}/api/repository/save/`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    })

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

export async function generateFormatPdf(
  payload: GenerateFormatPayload,
  accessToken: string,
): Promise<GenerateFormatResult> {
  const response = await fetch(`${API_BASE_URL}/formats/generate-pdf/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    let message = 'No se pudo generar el formato.'
    try {
      const data = await response.json()
      message = data?.detail || data?.message || JSON.stringify(data)
    } catch {
      // Keep fallback message
    }
    throw new Error(message)
  }

  return {
    blob: await response.blob(),
    codigoDocumento:
      response.headers.get('X-Documento-Codigo') ||
      response.headers
        .get('Content-Disposition')
        ?.match(/filename="?([^";]+)"?$/i)
        ?.[1]
        ?.replace(/\.pdf$/i, '' ) ||
      null,
  }
}

export async function uploadScannedPppPdf(
  file: File,
  codigoDocumento: string,
  accessToken: string,
): Promise<UploadScannedPppResponse> {
  const formData = new FormData()
  formData.append('codigo_documento', codigoDocumento)
  formData.append('pdf_escaneado', file)

  const response = await fetch(`${API_BASE_URL}/formats/upload-scanned/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.message || data?.reason || data?.detail || 'No se pudo subir el PDF escaneado')
  }

  return data as UploadScannedPppResponse
}

export async function getPppReviewQueue(accessToken: string): Promise<PppReviewQueueResponse> {
  const response = await fetch(`${API_BASE_URL}/formats/review-queue/`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.detail || 'No se pudo cargar la cola de revisión')
  }

  return data as PppReviewQueueResponse
}

export async function submitPppReviewDecision(
  payload: PppReviewDecisionPayload,
  accessToken: string,
): Promise<PppReviewDecisionResponse> {
  const response = await fetch(`${API_BASE_URL}/formats/review-queue/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.detail || data?.motivo_rechazo || data?.message || 'No se pudo procesar la revisión')
  }

  return data as PppReviewDecisionResponse
}

/**
 * Validate document using institutional validation module
 */
export async function validateDocument(
  payload: DocumentValidationRequestPayload,
  accessToken: string,
): Promise<DocumentValidationResponsePayload> {
  const response = await fetch(`${API_BASE_URL}/validate-document/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data?.detail || data?.error || 'No se pudo validar el documento')
  }

  return data as DocumentValidationResponsePayload
}
