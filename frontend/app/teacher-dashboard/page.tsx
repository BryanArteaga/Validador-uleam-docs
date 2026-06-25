"use client"

import { useEffect, useState, useRef } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { FileText, LogOut, ChevronDown, Upload, Check, X, Clock, AlertCircle, Folder, ChevronRight, ExternalLink, Trash2, Search, ChevronUp, Eye } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { uploadDocument, getRepositoryList, clearDocumentHistory, fetchStandards, getValidAccessToken } from "@/lib/api"
import type {
  DocumentValidationHistoryItem,
  EjeCAC,
} from "@/lib/types"

type SessionState = {
  accessToken: string
  access?: string
  refreshToken: string
  username: string
  email: string
  nombreCompleto: string
  cedula?: string
  mustChangePassword: boolean
  isStaff?: boolean
  isSuperuser?: boolean
  userType?: "ESTUDIANTE" | "DOCENTE" | "DESCONOCIDO"
  userRole?: "student" | "teacher" | "calidad"
  role?: "student" | "teacher" | "calidad"
} | null

type TeacherNotice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
}

type ValidationTab = "dashboard" | "validar" | "historial" | "repositorio"

function getStoredSession(): SessionState {
  if (typeof window === "undefined") return null
  const raw = window.localStorage.getItem("uleam-session")
  if (!raw) return null
  try {
    return JSON.parse(raw) as SessionState
  } catch {
    return null
  }
}

function getValidationHistory(): DocumentValidationHistoryItem[] {
  if (typeof window === "undefined") return []
  const raw = window.localStorage.getItem("uleam-validation-history")
  if (!raw) return []
  try {
    return JSON.parse(raw) as DocumentValidationHistoryItem[]
  } catch {
    return []
  }
}

function saveValidationHistory(items: DocumentValidationHistoryItem[]): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem("uleam-validation-history", JSON.stringify(items))
}

const COLOR_EJES: Record<string, string> = {
  curriculo: 'from-blue-600 to-blue-800',
  docencia: 'from-emerald-600 to-emerald-800',
  investigacion: 'from-orange-600 to-orange-800',
  vinculacion: 'from-purple-600 to-purple-800',
  funciones: 'from-rose-600 to-rose-800',
}

const ICON_COLOR_EJES: Record<string, string> = {
  curriculo: 'text-blue-400',
  docencia: 'text-emerald-400',
  investigacion: 'text-orange-400',
  vinculacion: 'text-purple-400',
  funciones: 'text-rose-400',
}

export default function TeacherDashboardPage() {
  const router = useRouter()
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [notice, setNotice] = useState<TeacherNotice | null>(null)
  const [currentTab, setCurrentTab] = useState<ValidationTab>("dashboard")

  // Standards catalog state
  const [ejesCatalogo, setEjesCatalogo] = useState<EjeCAC[]>([])
  const [selectedEje, setSelectedEje] = useState<string>('')
  const [selectedEstandar, setSelectedEstandar] = useState<string>('')
  const [selectedEstandarLabel, setSelectedEstandarLabel] = useState<string>('')
  const [loadingStandards, setLoadingStandards] = useState(true)

  // Validation form state
  const [fileName, setFileName] = useState<string>("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Validation result state
  const [validatingDocument, setValidatingDocument] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"
    errores: string[]
    firmasDetectadas: number
    sellosDetectados: number
    minFirmas: number
    minSellos: number
    elementoStatus: Record<string, boolean | number | string | null>
  } | null>(null)
  const [savedRuta, setSavedRuta] = useState<string | null>(null)

  // History state
  const [validationHistory, setValidationHistory] = useState<DocumentValidationHistoryItem[]>([])
  const [historyFilter, setHistoryFilter] = useState<'TODOS' | 'APROBADO' | 'RECHAZADO'>('TODOS')
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)
  const [historySearch, setHistorySearch] = useState('')
  // Repository documents fetched from backend (raw shape)
  const [repositoryDocs, setRepositoryDocs] = useState<any[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>('')

  // Auto-redirect after approved validation
  useEffect(() => {
    if (validationResult?.estado === "APROBADO") {
      const timer = setTimeout(() => setCurrentTab("repositorio"), 4000)
      return () => clearTimeout(timer)
    }
  }, [validationResult?.estado])

  const getEstandaresForEje = (ejeId: string) => {
    const eje = ejesCatalogo.find(e => e.eje_id === ejeId)
    return eje?.estandares || []
  }

  const getEjeNombre = (ejeId: string) => {
    const eje = ejesCatalogo.find(e => e.eje_id === ejeId)
    return eje?.eje_nombre || ejeId
  }

  useEffect(() => {
    const stored = getStoredSession()
    if (!stored) {
      router.replace("/")
      return
    }

    if (stored.role === "calidad" || stored.userRole === "calidad") {
      router.replace("/dashboard-calidad")
      return
    }

    // Verificar que sea docente
    if (stored.userType !== "DOCENTE" && !stored.isStaff && !stored.isSuperuser) {
      router.replace("/")
      return
    }

    setSession(stored)
    setValidationHistory(getValidationHistory())
    ;(async () => {
      const ejes = await fetchStandards()
      setEjesCatalogo(ejes)
      if (ejes.length > 0) {
        setSelectedEje(ejes[0].eje_id)
        if (ejes[0].estandares.length > 0) {
          setSelectedEstandar(ejes[0].estandares[0].id)
          setSelectedEstandarLabel(ejes[0].estandares[0].nombre)
        }
      }
      setLoadingStandards(false)
      await refreshRepositoryList()
    })()
  }, [router])

  const refreshRepositoryList = async () => {
    try {
      const docs = await getRepositoryList()
      setRepositoryDocs(docs || [])
      return docs || []
    } catch (e) {
      console.error('Error fetching repository list', e)
      setRepositoryDocs([])
      return []
    }
  }

  useEffect(() => {
    // keep repositoryDocs in sync if validationHistory is used as fallback
    if (validationHistory && validationHistory.length > 0 && repositoryDocs.length === 0) {
      const mapped = validationHistory
        .filter((d) => d.estado === 'APROBADO')
        .map((d) => ({
        id: d.id,
        nombre_documento: d.fileName,
        tipo_documento: d.tipoDocumento,
        estado_validacion: d.estado.toLowerCase(),
        fecha_validacion: d.fechaValidacion,
        firmas_detectadas: d.firmasDetectadas,
        sellos_detectados: d.sellosDetectados,
        archivo_url: d.archivoUrl || '',
        ruta_repositorio: (d as any).rutaRepositorio || '',
      }))
      setRepositoryDocs(mapped)
    }
  }, [validationHistory])

  const API_BASE = "http://localhost:8000"

  function getFileUrl(doc: any): string | null {
    const url = doc?.archivo_url || doc?.fileUrl || (doc as any)?.archivoUrl
    if (!url) return null
    if (url.startsWith('http')) return url
    return `${API_BASE}/media/${url.replace(/^media\//, '').replace(/^\//, '')}`
  }

  function getCleanDocumentName(doc: any) {
    const rawName = String(doc?.nombre_documento || doc?.fileName || '')
    return rawName.split('/').pop() || rawName
  }

  function getEjeLabel(doc: any) {
    const tipo = String(doc?.tipo_documento || '')
    for (const eje of ejesCatalogo) {
      for (const est of eje.estandares) {
        if (est.id === tipo) return eje.eje_nombre
      }
    }
    const prefix = tipo.split('_')[0]
    return getEjeNombre(prefix) || 'Repositorio'
  }

  function getEstandarLabel(doc: any) {
    const tipo = String(doc?.tipo_documento || '')
    for (const eje of ejesCatalogo) {
      for (const est of eje.estandares) {
        if (est.id === tipo) return est.nombre
      }
    }
    return tipo
  }

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession(null)
    setShowProfileMenu(false)
    setNotice({
      kind: "info",
      title: "Sesión cerrada",
      description: "Hasta pronto.",
    })
    router.replace("/")
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setFileName(file.name)
      setNotice({
        kind: "success",
        title: "Archivo seleccionado",
        description: `${file.name}`,
      })
    }
  }

  const handleValidateDocument = async () => {
    if (!session?.accessToken) {
      setNotice({
        kind: "error",
        title: "Error de autenticación",
        description: "Inicia sesión nuevamente",
      })
      return
    }

    if (!fileName) {
      setNotice({
        kind: "warning",
        title: "Archivo requerido",
        description: "Por favor selecciona un archivo PDF",
      })
      return
    }

    if (!selectedFile) {
      setNotice({
        kind: "warning",
        title: "Archivo requerido",
        description: "Vuelve a seleccionar el PDF",
      })
      return
    }

    try {
      setValidatingDocument(true)
      setValidationResult(null)

      const uploaded = await uploadDocument(selectedFile, selectedEstandar)

      if (!uploaded) {
        throw new Error('No se pudo validar el documento en el servidor')
      }

      const result = {
        estado: (uploaded.status || 'pendiente').toUpperCase() as "PENDIENTE" | "APROBADO" | "RECHAZADO",
        errores: (uploaded.differences || []).map((difference) => difference.problema).filter(Boolean),
        firmasDetectadas: (uploaded as any).elementoStatus?.firmas_detectadas ?? 0,
        sellosDetectados: (uploaded as any).elementoStatus?.sellos_detectados ?? 0,
        minFirmas: (uploaded as any).elementoStatus?.min_firmas ?? 0,
        minSellos: (uploaded as any).elementoStatus?.min_sellos ?? 0,
        elementoStatus: (uploaded as any).elementoStatus ?? {},
      }

      setValidationResult(result)

      if (result.estado === "APROBADO") {
        const latestRepoDocs = await refreshRepositoryList()
        const approvedRepo = latestRepoDocs.find((doc: any) => String(doc.nombre_documento || doc.fileName || '').includes(fileName))
        const ruta = approvedRepo?.ruta_repositorio || approvedRepo?.rutaRepositorio || uploaded.fileUrl || null
        if (ruta) setSavedRuta(ruta)
      }

      // Add to history
      const detectedFirmas = (uploaded as any).elementoStatus?.firmas_detectadas ?? 0
      const detectedSellos = (uploaded as any).elementoStatus?.sellos_detectados ?? 0

      const newHistoryItem: DocumentValidationHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: fileName,
        tipo: selectedEstandar,
        tipoDocumento: selectedEstandar,
        eje: selectedEje,
        estandar: selectedEstandar,
        estado: result.estado as "PENDIENTE" | "APROBADO" | "RECHAZADO",
        firmas: detectedFirmas,
        sellos: detectedSellos,
        logo: (uploaded as any).elementoStatus?.logo_detectado ?? true,
        fecha: (uploaded as any).elementoStatus?.fecha_detectada ?? true,
        errores: result.errores,
        fechaValidacion: new Date().toISOString(),
        firmasDetectadas: detectedFirmas,
        sellosDetectados: detectedSellos,
        archivoUrl: uploaded.fileUrl || '',
        timestamp: new Date().toISOString(),
      }

      const updatedHistory = [newHistoryItem, ...validationHistory]
      setValidationHistory(updatedHistory)
      saveValidationHistory(updatedHistory)
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Error al validar",
        description: error instanceof Error ? error.message : "Intenta de nuevo",
      })
    } finally {
      setValidatingDocument(false)
    }
  }

  const handleResetForm = () => {
    setFileName("")
    setSelectedFile(null)
    setValidationResult(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleClearAllDocuments = async () => {
    const confirmed = window.confirm("¿Seguro que deseas borrar todo el historial y el repositorio institucional de este usuario?")
    if (!confirmed) return

    const ok = await clearDocumentHistory()
    if (ok) {
      setValidationHistory([])
      setRepositoryDocs([])
      setSavedRuta(null)
      // Clear local storage cache to avoid stale counts
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('uleam-validation-history')
      }
      setNotice({
        kind: "success",
        title: "Limpieza completa",
        description: "Se eliminaron el historial y los documentos del repositorio.",
      })
      await refreshRepositoryList()
    } else {
      setNotice({
        kind: "error",
        title: "No se pudo limpiar",
        description: "Intenta nuevamente.",
      })
    }
  }

  const getStatusBadgeColor = (estado: "PENDIENTE" | "APROBADO" | "RECHAZADO") => {
    switch (estado) {
      case "APROBADO":
        return "bg-green-100 text-green-800"
      case "RECHAZADO":
        return "bg-red-100 text-red-800"
      case "PENDIENTE":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-slate-100 text-slate-800"
    }
  }

  const getStatusIcon = (estado: "PENDIENTE" | "APROBADO" | "RECHAZADO") => {
    switch (estado) {
      case "APROBADO":
        return <Check className="h-4 w-4" />
      case "RECHAZADO":
        return <X className="h-4 w-4" />
      case "PENDIENTE":
        return <Clock className="h-4 w-4" />
      default:
        return <AlertCircle className="h-4 w-4" />
    }
  }

  if (!session) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <Card className="border-slate-200 bg-white shadow-lg">
          <CardContent className="pt-6 text-center">
            <p className="text-slate-600">Autenticando...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-blue-900 bg-slate-950 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between pl-6 pr-4 py-1.5 sm:pl-8">
          <button
            onClick={() => setCurrentTab("dashboard")}
            className="flex items-center gap-2 text-left text-white hover:text-sky-100"
          >
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-transparent p-0.5 sm:h-12 sm:w-12">
              <Image
                src="/uleam-eloy.png"
                alt="ULEAM"
                width={48}
                height={48}
                className="h-full w-full object-contain"
                priority
              />
            </div>
            <span className="hidden max-w-[16rem] text-xs font-semibold leading-tight sm:inline sm:text-sm">
              Verificación y Cumplimiento de Estándares de Calidad en Documentos ULEAM
            </span>
          </button>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-sm font-medium text-white hover:bg-white/15"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-white">
                  {session?.nombreCompleto.charAt(0).toUpperCase()}
                </div>
                <span className="hidden max-w-[140px] truncate text-xs sm:inline">{session?.nombreCompleto}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-sm font-medium text-slate-900 break-all">{session?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      handleLogout()
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-4 py-8">
        {notice && (
          <div
            className={`mb-6 rounded-lg border p-4 ${
              notice.kind === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : notice.kind === "warning"
                  ? "border-yellow-200 bg-yellow-50 text-yellow-800"
                  : notice.kind === "success"
                    ? "border-green-200 bg-green-50 text-green-800"
                    : "border-blue-200 bg-blue-50 text-blue-800"
            }`}
          >
            <h3 className="font-semibold">{notice.title}</h3>
            <p className="mt-1 text-sm">{notice.description}</p>
          </div>
        )}

        {/* Tabs/Navigation */}
        <div className="mb-6 flex gap-2 border-b border-slate-200">
          <button
            onClick={() => setCurrentTab("dashboard")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "dashboard"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setCurrentTab("validar")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "validar"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Validar Documento
          </button>
          <button
            onClick={() => setCurrentTab("historial")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "historial"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Historial ({validationHistory.length})
          </button>
          <button
            onClick={() => setCurrentTab("repositorio")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "repositorio"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Repositorio Institucional ({repositoryDocs.filter((d) => (d.estado_validacion || d.estado || 'pendiente').toString().toLowerCase() === 'aprobado').length})
          </button>
        </div>

        {/* DASHBOARD TAB */}
        {currentTab === "dashboard" && (
          <div className="space-y-6">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Bienvenido, {session?.nombreCompleto}</CardTitle>
                <CardDescription>Dashboard Institucional para Validación de Documentos</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Tipo de Usuario</h4>
                    <Badge className="mt-2 bg-blue-100 text-blue-800">{session?.userType || "DESCONOCIDO"}</Badge>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Correo Institucional</h4>
                    <p className="mt-2 text-sm text-slate-600 break-all">{session?.email}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Documentos Validados</h4>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{validationHistory.length}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Aprobados</h4>
                    <p className="mt-2 text-2xl font-bold text-green-600">
                      {validationHistory.filter((item) => item.estado === "APROBADO").length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Módulo Institucional de Validación</CardTitle>
                <CardDescription>Valida documentos institucionales de forma rápida</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="border-blue-200 bg-blue-50 cursor-pointer hover:shadow-md transition-all" onClick={() => setCurrentTab("validar")}>
                    <CardContent className="pt-6 text-center">
                      <Upload className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                      <h4 className="font-semibold text-slate-900">Validar Documento</h4>
                      <p className="text-xs text-slate-600 mt-1">Sube y valida un nuevo documento</p>
                    </CardContent>
                  </Card>

                  <Card className="border-slate-200 bg-white">
                    <CardContent className="pt-6 text-center">
                      <FileText className="h-8 w-8 mx-auto mb-2 text-slate-600" />
                      <h4 className="font-semibold text-slate-900">{validationHistory.length} Validaciones</h4>
                      <p className="text-xs text-slate-600 mt-1">Total en el historial</p>
                    </CardContent>
                  </Card>

                  <Card className="border-green-200 bg-green-50">
                    <CardContent className="pt-6 text-center">
                      <Check className="h-8 w-8 mx-auto mb-2 text-green-600" />
                      <h4 className="font-semibold text-slate-900">
                        {validationHistory.filter((item) => item.estado === "APROBADO").length} Aprobados
                      </h4>
                      <p className="text-xs text-slate-600 mt-1">
                        {validationHistory.length > 0
                          ? `${Math.round((validationHistory.filter((item) => item.estado === "APROBADO").length / validationHistory.length) * 100)}% tasa de aprobación`
                          : "Sin validaciones aún"}
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* VALIDAR DOCUMENTO TAB */}
        {currentTab === "validar" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Validar Documento</CardTitle>
                  <CardDescription>Completa los campos para validar un documento</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* File input */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-file">Archivo PDF</Label>
                    <div className="relative">
                      <input
                        ref={fileInputRef}
                        id="doc-file"
                        type="file"
                        accept=".pdf"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-slate-400 hover:bg-slate-50 transition-all"
                      >
                        <Upload className="h-8 w-8 mx-auto mb-2 text-slate-400" />
                        <p className="text-sm font-medium text-slate-900">
                          {fileName || "Selecciona un archivo PDF"}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">o arrastra y suelta</p>
                      </button>
                    </div>
                  </div>

                  {/* Eje selector */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-eje">Eje CAC</Label>
                    <Select
                      value={selectedEje}
                      onValueChange={(value) => {
                        setSelectedEje(value)
                        const ests = getEstandaresForEje(value)
                        if (ests.length > 0) {
                          setSelectedEstandar(ests[0].id)
                          setSelectedEstandarLabel(ests[0].nombre)
                        }
                      }}
                      disabled={loadingStandards}
                    >
                      <SelectTrigger id="doc-eje">
                        <SelectValue placeholder="Selecciona un eje" />
                      </SelectTrigger>
                      <SelectContent>
                        {ejesCatalogo.map((eje) => (
                          <SelectItem key={eje.eje_id} value={eje.eje_id}>
                            {eje.eje_nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Estándar selector */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-estandar">Estándar</Label>
                    <Select
                      value={selectedEstandar}
                      onValueChange={(value) => {
                        setSelectedEstandar(value)
                        const ests = getEstandaresForEje(selectedEje)
                        const found = ests.find(e => e.id === value)
                        if (found) setSelectedEstandarLabel(found.nombre)
                      }}
                      disabled={loadingStandards || !selectedEje}
                    >
                      <SelectTrigger id="doc-estandar">
                        <SelectValue placeholder="Selecciona un estándar" />
                      </SelectTrigger>
                      <SelectContent>
                        {getEstandaresForEje(selectedEje).map((est) => (
                          <SelectItem key={est.id} value={est.id}>
                            {est.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">
                      {selectedEje && selectedEstandarLabel
                        ? `${getEjeNombre(selectedEje)} > ${selectedEstandarLabel}`
                        : 'Selecciona el eje y estándar del documento'}
                    </p>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2">
                    <Button
                      onClick={handleValidateDocument}
                      disabled={!fileName || validatingDocument}
                      className="flex-1 gap-2 bg-slate-900 hover:bg-slate-800"
                    >
                      {validatingDocument ? "Validando..." : "Validar Documento"}
                    </Button>
                    <Button onClick={handleResetForm} variant="outline" className="flex-1">
                      Limpiar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Resultado - Visual */}
            <div className="space-y-4">
              {validatingDocument && (
                <Card className="border-slate-700 bg-slate-800 shadow-lg">
                  <CardContent className="p-8">
                    <div className="flex flex-col items-center gap-4">
                      <div className="h-12 w-12 animate-spin rounded-full border-4 border-sky-400 border-t-transparent" />
                      <p className="text-lg font-semibold text-white">Validando documento...</p>
                      <p className="text-sm text-slate-400">Ejecutando OCR y análisis visual</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {validationResult && !validatingDocument && (
                <Card className="border bg-white shadow-lg overflow-hidden">
                  {/* Header con gradiente */}
                  <div
                    className={`p-6 text-center ${
                      validationResult.estado === "APROBADO"
                        ? "bg-gradient-to-r from-green-600 to-emerald-700"
                        : validationResult.estado === "RECHAZADO"
                          ? "bg-gradient-to-r from-red-600 to-rose-700"
                          : "bg-gradient-to-r from-yellow-500 to-amber-600"
                    }`}
                  >
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20">
                        {validationResult.estado === "APROBADO" ? (
                          <Check className="h-8 w-8 text-white" />
                        ) : validationResult.estado === "RECHAZADO" ? (
                          <X className="h-8 w-8 text-white" />
                        ) : (
                          <Clock className="h-8 w-8 text-white" />
                        )}
                      </div>
                      <p className="text-xl font-bold text-white">
                        {validationResult.estado === "APROBADO"
                          ? "Documento Aprobado"
                          : validationResult.estado === "RECHAZADO"
                            ? "Documento Rechazado"
                            : "Documento Pendiente"}
                      </p>
                    </div>
                  </div>

                  <CardContent className="p-6 space-y-6">
                    {/* Ruta documental */}
                    <div className="flex justify-center gap-2">
                      <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300">
                        {selectedEje ? getEjeNombre(selectedEje) : '—'}
                      </Badge>
                      <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300">
                        {selectedEstandarLabel || '—'}
                      </Badge>
                    </div>

                    {/* Indicadores visuales */}
                    <div className="flex justify-center gap-6">
                      {(validationResult.minFirmas > 0 || validationResult.firmasDetectadas > 0) && (
                        <div className="text-center">
                          <p className={`text-3xl font-bold ${
                            validationResult.firmasDetectadas >= validationResult.minFirmas
                              ? 'text-emerald-600'
                              : 'text-red-600'
                          }`}>
                            {validationResult.firmasDetectadas ?? 0}
                          </p>
                          <p className="text-xs text-slate-500 uppercase tracking-wide mt-1">Firmas</p>
                        </div>
                      )}
                      {(validationResult.minSellos > 0 || validationResult.sellosDetectados > 0) && (
                        <>
                          <div className="w-px bg-slate-200" />
                          <div className="text-center">
                            <p className="text-3xl font-bold text-emerald-600">{validationResult.sellosDetectados}</p>
                            <p className="text-xs text-slate-500 uppercase tracking-wide mt-1">Sellos</p>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Elementos detectados */}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-3 text-center">Elementos detectados</p>
                      <div className="flex flex-wrap justify-center gap-2">
                          {Object.entries(validationResult.elementoStatus || {})
                            .filter(([k]) => {
                              if (k === 'sello' && validationResult.minSellos === 0) return false;
                              if (k === 'firma' && validationResult.minFirmas === 0) return false;
                              return !k.startsWith('_') && !k.startsWith('min_') && k !== 'paginas_sin_logo' && !k.includes('Detectad') && !k.includes('detectad') && k !== 'tipo_pdf' && k !== 'fuente_size_12' && k !== 'espaciado_1_5' && k !== 'margenes_apa' && k !== 'logo_detectado' && k !== 'fecha_detectada' && k !== 'javacom_detectado' && k !== 'firmas_zones';
                            })
                          .map(([el, found]) => (
                            <span
                              key={el}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                                found
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                              }`}
                            >
                              {found
                                ? <Check className="h-3 w-3" />
                                : <X className="h-3 w-3" />
                              }
                              {el}
                            </span>
                          ))}
                      </div>
                    </div>

                    {/* Errores */}
                    {validationResult.errores.length > 0 && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                        <p className="text-xs font-semibold text-red-900 mb-2">Errores encontrados:</p>
                        <ul className="space-y-1">
                          {validationResult.errores.map((error, idx) => (
                            <li key={idx} className="text-xs text-red-700 flex gap-2">
                              <span>•</span>
                              <span>{error}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Botones de acción */}
                    <div className="flex justify-center gap-3 pt-2">
                      {validationResult.estado === "APROBADO" && (
                        <Button
                          onClick={() => setCurrentTab("repositorio")}
                          className="bg-emerald-600 hover:bg-emerald-700 gap-2"
                        >
                          Ir al Repositorio
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        onClick={() => setValidationResult(null)}
                      >
                        {validationResult.estado === "APROBADO" ? "Cerrar" : "Reintentar"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* HISTORIAL TAB */}
        {currentTab === "historial" && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle>Historial de Validaciones</CardTitle>
                  <CardDescription>Registro local de las validaciones realizadas en esta sesión</CardDescription>
                </div>
                {validationHistory.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Buscar archivo..."
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        className="h-8 w-40 rounded-md border border-slate-200 bg-white pl-8 pr-3 text-xs outline-none focus:border-slate-400"
                      />
                    </div>
                    <select
                      value={historyFilter}
                      onChange={(e) => setHistoryFilter(e.target.value as any)}
                      className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs outline-none focus:border-slate-400"
                    >
                      <option value="TODOS">Todos</option>
                      <option value="APROBADO">Aprobados</option>
                      <option value="RECHAZADO">Rechazados</option>
                    </select>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {validationHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-500">Aún no hay validaciones registradas</div>
              ) : (
                <div className="grid gap-2">
                  {(() => {
                    const filtered = validationHistory
                      .filter((item) => historyFilter === 'TODOS' || item.estado === historyFilter)
                      .filter((item) => !historySearch || item.fileName.toLowerCase().includes(historySearch.toLowerCase()))

                    if (filtered.length === 0) return (
                      <div className="text-center py-8 text-sm text-slate-400">
                        {historyFilter !== 'TODOS'
                          ? `No hay documentos ${historyFilter === 'APROBADO' ? 'aprobados' : 'rechazados'}`
                          : 'No se encontraron archivos con ese nombre'}
                      </div>
                    )

                    return filtered.map((item) => {
                      const isExpanded = expandedHistoryId === item.id
                      const fileUrl = item.archivoUrl || null
                      const foundCount = [item.firmasDetectadas || 0, item.sellosDetectados || 0, item.logo ? 1 : 0, item.fecha ? 1 : 0].reduce((a, b) => a + b, 0)
                      return (
                      <div key={item.id} className="border rounded overflow-hidden transition-shadow hover:shadow-sm">
                        <div
                          className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-colors ${
                            item.estado === 'APROBADO' ? 'hover:bg-green-50/50' : 'hover:bg-red-50/50'
                          }`}
                          onClick={() => setExpandedHistoryId(isExpanded ? null : item.id)}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className={`shrink-0 w-2 h-2 rounded-full ${item.estado === 'APROBADO' ? 'bg-green-500' : item.estado === 'RECHAZADO' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-slate-900 truncate flex items-center gap-2">
                                {item.fileName}
                                {item.estado === 'APROBADO' && <Check className="h-3.5 w-3.5 text-green-600 shrink-0" />}
                                {item.estado === 'RECHAZADO' && <X className="h-3.5 w-3.5 text-red-500 shrink-0" />}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {item.eje && getEjeNombre(item.eje)} {item.eje && item.estandar ? '>' : ''} {item.estandar || item.tipoDocumento}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-slate-400 hidden sm:inline">{item.fechaValidacion ? new Date(item.fechaValidacion).toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                            {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t bg-slate-50/80 px-4 py-3 space-y-3">
                            {/* Stats row */}
                            <div className="flex flex-wrap gap-4 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">Firmas:</span>
                                <span className={`font-medium ${(item.firmasDetectadas || 0) > 0 ? 'text-green-700' : 'text-red-600'}`}>{item.firmasDetectadas || 0}</span>
                              </div>
                              {(item.sellosDetectados || 0) > 0 && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-slate-500">Sellos:</span>
                                  <span className="font-medium text-green-700">{item.sellosDetectados}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">Logo:</span>
                                {item.logo ? <Check className="h-3.5 w-3.5 text-green-600" /> : <X className="h-3.5 w-3.5 text-red-500" />}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">Fecha:</span>
                                {item.fecha ? <Check className="h-3.5 w-3.5 text-green-600" /> : <X className="h-3.5 w-3.5 text-red-500" />}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500">Estado:</span>
                                <Badge className={getStatusBadgeColor(item.estado)}>{item.estado}</Badge>
                              </div>
                            </div>

                            {/* Errors list */}
                            {item.errores && item.errores.length > 0 && (
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-red-700">Errores detectados:</p>
                                <ul className="space-y-0.5">
                                  {item.errores.map((err, i) => (
                                    <li key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                                      <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                                      <span>{err}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Actions row */}
                            <div className="flex items-center gap-3 pt-1 border-t border-slate-200">
                              {fileUrl && item.estado === 'APROBADO' && (
                                <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline">
                                  <Eye className="h-3.5 w-3.5" />
                                  Ver PDF
                                </a>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  const updated = validationHistory.filter((h) => h.id !== item.id)
                                  setValidationHistory(updated)
                                  saveValidationHistory(updated)
                                  if (expandedHistoryId === item.id) setExpandedHistoryId(null)
                                }}
                                className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700 hover:underline ml-auto"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Eliminar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      )
                    })
                  })()}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* REPOSITORIO - Árbol dinámico CAC */}
        {currentTab === "repositorio" && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle>Repositorio Institucional</CardTitle>
                  <CardDescription>Explorador de documentos por ejes y estándares CAC</CardDescription>
                </div>
                <Button variant="destructive" onClick={handleClearAllDocuments} className="shrink-0">
                  Borrar todo
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Sidebar tree */}
                <aside className="md:col-span-1 border rounded-lg p-4 bg-slate-50 max-h-[600px] overflow-y-auto">
                  <div className="flex items-center gap-2 mb-4">
                    <Folder className="h-5 w-5 text-slate-700" />
                    <span className="font-semibold text-slate-900">Repositorio CAC</span>
                  </div>
                  <div className="space-y-1">
                    {ejesCatalogo.map((eje) => {
                      const docsInEje = repositoryDocs.filter((d) => {
                        const tipo = String(d.tipo_documento || '')
                        return eje.estandares.some(e => e.id === tipo) && (d.estado_validacion || d.estado) === 'aprobado'
                      })
                      const isSelected = selectedFolder === eje.eje_id
                      return (
                        <div key={eje.eje_id}>
                          <button
                            onClick={() => setSelectedFolder(eje.eje_id)}
                            className={`w-full text-left py-2 px-3 rounded-lg text-sm flex items-center gap-2 transition-colors ${
                              isSelected ? 'bg-white shadow-sm border font-semibold' : 'hover:bg-white/80'
                            }`}
                          >
                            <Folder className={`h-4 w-4 ${ICON_COLOR_EJES[eje.eje_id] || 'text-slate-500'}`} />
                            <span className="flex-1 truncate">{eje.eje_nombre}</span>
                            <span className="text-xs text-slate-400">{docsInEje.length}</span>
                          </button>
                          {isSelected && (
                            <div className="ml-5 mt-1 mb-2 space-y-0.5 border-l-2 border-slate-200 pl-3">
                              {eje.estandares.map((est) => {
                                const docsInEst = docsInEje.filter((d) => String(d.tipo_documento || '') === est.id)
                                return (
                                  <button
                                    key={est.id}
                                    onClick={() => setSelectedFolder(est.id)}
                                    className={`w-full text-left py-1.5 px-2 rounded text-xs flex items-center gap-2 transition-colors ${
                                      selectedFolder === est.id ? 'bg-slate-200 font-semibold' : 'hover:bg-slate-100'
                                    }`}
                                  >
                                    <FileText className="h-3 w-3 text-slate-500" />
                                    <span className="flex-1 truncate">{est.nombre}</span>
                                    <span className="text-xs text-slate-400">{docsInEst.length}</span>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </aside>

                {/* Main explorer pane */}
                <section className="md:col-span-3">
                  {/* Breadcrumbs */}
                  <div className="flex items-center gap-2 text-sm text-slate-600 mb-4 flex-wrap">
                    <span className="text-slate-500">Repositorio CAC</span>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    {(() => {
                      for (const eje of ejesCatalogo) {
                        if (selectedFolder === eje.eje_id) return <span className="font-semibold">{eje.eje_nombre}</span>
                        for (const est of eje.estandares) {
                          if (selectedFolder === est.id) return (
                            <><span className="font-medium">{eje.eje_nombre}</span><ChevronRight className="h-4 w-4 text-slate-400 shrink-0" /><span className="font-semibold">{est.nombre}</span></>
                          )
                        }
                      }
                      return <span className="font-semibold">Todos</span>
                    })()}
                  </div>

                  {/* Files list */}
                  <div className="grid gap-3">
                    {(() => {
                      const filtered = repositoryDocs.filter((d) => {
                        const tipo = String(d.tipo_documento || '')
                        const estado = (d.estado_validacion || d.estado || '').toString().toLowerCase()
                        if (!selectedFolder) return estado === 'aprobado'
                        // Check if it's an eje or an estandar
                        for (const eje of ejesCatalogo) {
                          if (selectedFolder === eje.eje_id) {
                            return eje.estandares.some(e => e.id === tipo) && estado === 'aprobado'
                          }
                          for (const est of eje.estandares) {
                            if (selectedFolder === est.id) return tipo === est.id && estado === 'aprobado'
                          }
                        }
                        return false
                      })

                      return filtered.length === 0 ? (
                        <div className="text-center py-12 text-slate-500">No hay documentos aprobados en esta ubicación</div>
                      ) : (
                        filtered.map((doc) => {
                          const fileUrl = getFileUrl(doc)
                          return (
                          <div key={doc.id} className="flex items-center justify-between gap-4 border rounded p-3 hover:shadow-sm">
                            <div className="flex items-center gap-3 min-w-0">
                              <FileText className="h-6 w-6 text-slate-700 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">{getCleanDocumentName(doc)}</div>
                                <div className="text-xs text-slate-500">{getEjeLabel(doc)} &gt; {getEstandarLabel(doc)}</div>
                                <div className="text-xs text-slate-500">{new Date(doc.fecha_validacion || doc.fecha_subida).toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-4 shrink-0">
                              <div className="text-xs text-slate-600">{doc.firmas_detectadas || 0}f / {doc.sellos_detectados || 0}s</div>
                              <Badge className={getStatusBadgeColor((doc.estado_validacion || 'pendiente').toUpperCase() as any)}>{(doc.estado_validacion || 'pendiente').toUpperCase()}</Badge>
                              {fileUrl && (
                                <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 hover:underline">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Ver
                                </a>
                              )}
                            </div>
                          </div>
                          )
                        })
                      )
                    })()}
                  </div>
                </section>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </main>
  )
}
