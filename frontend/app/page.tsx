"use client"

import { useState, useCallback, useEffect } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { StatusPanel } from "@/components/status-panel"
import { StatsCard } from "@/components/stats-card"
import { UploadZone } from "@/components/upload-zone"
import { DocumentsTable } from "@/components/documents-table"
import { mockUser } from "@/lib/mock-data"
import { getDocuments, uploadDocument, retryValidation, clearDocumentHistory } from "@/lib/api"
import type { Document, DocumentStatus } from "@/lib/types"

export default function ValidationPage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [user] = useState(mockUser)
  const [filterStatus, setFilterStatus] = useState<DocumentStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  // Cargar documentos al iniciar
  useEffect(() => {
    loadDocuments()
  }, [])

  const loadDocuments = async () => {
    setLoading(true)
    try {
      const docs = await getDocuments()
      setDocuments(docs)
    } catch (error) {
      console.error("Error loading documents:", error)
    } finally {
      setLoading(false)
    }
  }

  const stats = {
    aprobados: documents.filter((d) => d.status === "aprobado").length,
    rechazados: documents.filter((d) => d.status === "rechazado").length,
    pendientes: documents.filter((d) => d.status === "pendiente").length,
  }

  // Filtrar documentos según estado seleccionado
  const filteredDocuments = filterStatus 
    ? documents.filter((d) => d.status === filterStatus)
    : documents

  const handleUpload = useCallback(async (file: File, selectedFormat: string) => {
    setUploading(true)
    try {
      const newDoc = await uploadDocument(file, selectedFormat)
      if (newDoc) {
        setDocuments((prev) => [newDoc, ...prev])
      } else {
        alert("Error al subir el documento")
      }
    } catch (error) {
      console.error("Error in upload:", error)
      alert("Error al subir el documento")
    } finally {
      setUploading(false)
    }
  }, [])

  const handleRetry = useCallback(async (docId: string) => {
    try {
      const updated = await retryValidation(docId)
      if (updated) {
        setDocuments((prev) =>
          prev.map((doc) => (doc.id === docId ? updated : doc))
        )
      }
    } catch (error) {
      console.error("Error retrying validation:", error)
      alert("Error al reintentar validación")
    }
  }, [])

  const handleDownload = useCallback((docId: string) => {
    const doc = documents.find((d) => d.id === docId)
    if (doc) {
      alert(`Descargando: ${doc.fileName}`)
    }
  }, [documents])

  const handleCopyDetails = useCallback((docId: string) => {
    const doc = documents.find((d) => d.id === docId)
    if (doc && doc.rejectionReason) {
      navigator.clipboard.writeText(doc.rejectionReason)
      alert("Detalles copiados al portapapeles")
    }
  }, [documents])

  const handleClearHistory = useCallback(async () => {
    if (confirm("¿Está seguro que desea limpiar el historial de documentos? Esta acción no se puede deshacer.")) {
      try {
        const success = await clearDocumentHistory()
        if (success) {
          setDocuments([])
          setFilterStatus(null)
          alert("Historial limpiado correctamente")
        } else {
          alert("Error al limpiar el historial")
        }
      } catch (error) {
        console.error("Error clearing history:", error)
        alert("Error al limpiar el historial")
      }
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header userName={user.name} />

      <main className="flex-1 w-full px-3 sm:px-4 md:px-6 py-6 sm:py-8">
        <div className="container mx-auto max-w-7xl">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-6 sm:mb-8">
            ¡BIENVENIDO, {user.name}!
          </h1>

          {/* Grid responsive: 1 col mobile, 2 col tablet, 3 col desktop */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
            {/* Panel izquierdo - Sidebars */}
            <div className="md:col-span-1 flex flex-col gap-4 sm:gap-6">
              <StatusPanel documents={documents} />
              <StatsCard
                aprobados={stats.aprobados}
                rechazados={stats.rechazados}
                pendientes={stats.pendientes}
                onStatClick={setFilterStatus}
                activeFilter={filterStatus}
              />
            </div>

            {/* Panel derecho - Upload Zone - ocupa 2 columnas en desktop */}
            <div className="md:col-span-1 lg:col-span-2">
              <UploadZone onUpload={handleUpload} loading={uploading} />
            </div>
          </div>

          {/* Tabla de documentos - ancho completo */}
          <DocumentsTable
            documents={filteredDocuments}
            onRetry={handleRetry}
            onDownload={handleDownload}
            onCopyDetails={handleCopyDetails}
            onClearHistory={handleClearHistory}
            activeFilter={filterStatus}
            onClearFilter={() => setFilterStatus(null)}
          />
        </div>
      </main>

      <Footer />
    </div>
  )
}
