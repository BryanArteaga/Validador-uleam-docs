/**
 * Cliente API para inyectar datos en templates HTML
 */

import type { SessionState } from "./types"

/**
 * Inyecta datos del usuario en el template HTML
 */
export async function fillTemplateWithSessionData(
  templateHtml: string,
  session: SessionState
): Promise<string> {
  if (!session) return templateHtml

  let filledHtml = templateHtml

  // Mapa de reemplazos: busca patrones en el HTML y reemplaza con datos de sesión
  const replacements: Record<string, string> = {
    // Nombre completo del estudiante
    "Nombres y apellidos del estudiante:": `Nombres y apellidos del estudiante: ${session.nombreCompleto || ""}`,

    // Cédula
    "Cédula de Ciudadanía:": `Cédula de Ciudadanía: ${session.cedula || ""}`,

    // Email institucional
    "Correos Electrónicos:": `Correos Electrónicos: ${session.email || ""}`,

    // Usar expresiones regulares para reemplazar en divs específicas
    // Esta es una solución simplificada que busca reemplazar después de los labels
  }

  // Aplicar reemplazos básicos
  Object.entries(replacements).forEach(([key, value]) => {
    filledHtml = filledHtml.replace(new RegExp(key, "g"), value)
  })

  return filledHtml
}

/**
 * Descarga el template HTML con datos pre-llenados
 */
export async function downloadFilledTemplate(
  templatePath: string,
  session: SessionState,
  fileName: string = "PAT-04-F-002-Propuesta.html"
): Promise<void> {
  try {
    // Obtener el template HTML
    const response = await fetch(templatePath)
    if (!response.ok) {
      throw new Error(`No se pudo cargar el template: ${response.statusText}`)
    }

    let html = await response.text()

    // Rellenar con datos de sesión
    html = await fillTemplateWithSessionData(html, session)

    // Crear blob y descargar
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desconocido"
    throw new Error(`No se pudo descargar el formato: ${message}`)
  }
}
