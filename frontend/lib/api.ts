/**
 * API client for communicating with Django backend
 */

import { Document, DocumentStatus, ValidationDifference } from "./types"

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

  // Construir URL del archivo - ROBUSTA
  let fileUrl: string | undefined
  if (doc.archivo) {
    let filePath = doc.archivo
    
    // Si ya es una URL completa, úsala directamente
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      // Limpiar cualquier duplicación de 'http://' o 'https://'
      const httpIndex = filePath.lastIndexOf('http')
      if (httpIndex > 0) {
        filePath = filePath.substring(httpIndex)
      }
      fileUrl = filePath
    } else {
      // Es una ruta relativa - construir URL completa
      filePath = filePath.replace(/^media\//, '').replace(/^\//, '')
      fileUrl = `${API_BASE_URL.replace('/api', '')}/media/${filePath}`
    }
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
 * Clear all documents from history
 */
export async function clearDocumentHistory(): Promise<boolean> {
  try {
    const url = `${API_BASE_URL}/documents/clear_history/`
    console.log('[API] Clearing history from:', url)
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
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
