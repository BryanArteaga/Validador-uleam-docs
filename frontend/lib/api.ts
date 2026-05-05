/**
 * API client for communicating with Django backend
 */

import { Document, DocumentStatus, ValidationDifference } from "./types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"

interface BackendDocument {
  id: number
  usuario: number
  usuario_nombre: string
  archivo: string
  estado: string
  plantilla: string
  tiempo_validacion: number | null
  razon_rechazo: string
  diferencias: ValidationDifference[]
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

  return {
    id: doc.id.toString(),
    fileName: doc.archivo.split("/").pop() || doc.archivo,
    uploadDate,
    uploadTime,
    status: doc.estado as DocumentStatus,
    format: doc.plantilla,
    validationTime: doc.tiempo_validacion || undefined,
    rejectionReason: doc.razon_rechazo || undefined,
    differences: doc.diferencias || [],
  }
}

/**
 * Get all documents
 */
export async function getDocuments(): Promise<Document[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/documents/`)
    if (!response.ok) throw new Error("Failed to fetch documents")
    const data: BackendDocument[] = await response.json()
    return data.map(convertBackendDocument)
  } catch (error) {
    console.error("Error fetching documents:", error)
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
    const formData = new FormData()
    formData.append("archivo", file)
    formData.append("plantilla", format)
    formData.append("usuario", "1") // Mock user ID
    formData.append("estado", "pendiente")

    const response = await fetch(`${API_BASE_URL}/documents/`, {
      method: "POST",
      body: formData,
    })

    if (!response.ok) throw new Error("Failed to upload document")
    const data: BackendDocument = await response.json()
    return convertBackendDocument(data)
  } catch (error) {
    console.error("Error uploading document:", error)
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
