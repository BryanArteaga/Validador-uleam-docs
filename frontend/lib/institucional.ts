import { InstitucionalValidationRequest, InstitucionalValidationResponse } from "./types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"

export async function validateInstitucionalDocument(
  payload: InstitucionalValidationRequest,
): Promise<InstitucionalValidationResponse> {
  const response = await fetch(`${API_BASE_URL}/validate-document/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    const errorMessage = errorData.message || errorData.detail || "Error en validación"
    throw new Error(errorMessage)
  }

  const data = await response.json()
  return data as InstitucionalValidationResponse
}

function getStorageScope(email?: string | null): string {
  return (email || "anonymous").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")
}

export function getInstitucionalStorageKey(email?: string | null): string {
  return `uleam-institucional-docs-${getStorageScope(email)}`
}

export function loadInstitucionalHistory(email?: string | null) {
  if (typeof window === "undefined") return []
  const raw = window.localStorage.getItem(getInstitucionalStorageKey(email))
  if (!raw) return []
  try {
    return JSON.parse(raw)
  } catch {
    return []
  }
}

export function saveInstitucionalHistory(email: string | undefined | null, history: any[]): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(getInstitucionalStorageKey(email), JSON.stringify(history))
}

export function addToHistory(email: string | undefined | null, record: any) {
  const current = loadInstitucionalHistory(email)
  const updated = [record, ...current]
  saveInstitucionalHistory(email, updated)
  return updated
}

export function clearHistory(email?: string | null) {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(getInstitucionalStorageKey(email))
}
