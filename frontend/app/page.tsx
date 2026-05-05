"use client"

import { useState, useCallback } from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { StatusPanel } from "@/components/status-panel"
import { StatsCard } from "@/components/stats-card"
import { UploadZone } from "@/components/upload-zone"
import { DocumentsTable } from "@/components/documents-table"
import { mockUser, mockDocuments } from "@/lib/mock-data"
import type { Document, DocumentStatus } from "@/lib/types"

export default function ValidationPage() {
  const [documents, setDocuments] = useState<Document[]>(mockDocuments)
  const [user] = useState(mockUser)
  const [filterStatus, setFilterStatus] = useState<DocumentStatus | null>(null)

  const stats = {
    aprobados: documents.filter((d) => d.status === "aprobado").length,
    rechazados: documents.filter((d) => d.status === "rechazado").length,
    pendientes: documents.filter((d) => d.status === "pendiente").length,
  }

  // Filtrar documentos según estado seleccionado
  const filteredDocuments = filterStatus 
    ? documents.filter((d) => d.status === filterStatus)
    : documents

  const handleUpload = useCallback((file: File, selectedFormat: string) => {
    const now = new Date()
    const uploadTime = now.toLocaleTimeString("es-EC", { 
      hour: "2-digit", 
      minute: "2-digit", 
      second: "2-digit" 
    })

    const newDocument: Document = {
      id: `doc-${Date.now()}`,
      fileName: file.name,
      uploadDate: now.toLocaleDateString("es-EC"),
      uploadTime,
      status: "pendiente",
      format: selectedFormat,
    }

    setDocuments((prev) => [newDocument, ...prev])
  }, [])

  const handleRetry = useCallback((docId: string) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === docId ? { ...doc, status: "pendiente" as const } : doc
      )
    )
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

  const handleClearHistory = useCallback(() => {
    if (confirm("¿Está seguro que desea limpiar el historial de documentos?")) {
      setDocuments([])
      setFilterStatus(null)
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
              <UploadZone onUpload={handleUpload} />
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
