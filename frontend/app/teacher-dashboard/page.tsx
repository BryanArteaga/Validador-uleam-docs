"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { FileText, LogOut, ChevronDown, Upload, Check, X, Clock, AlertCircle, Folder, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { uploadDocument, getRepositoryList } from "@/lib/api"
import type {
  TipoDocumento,
  DocumentValidationHistoryItem,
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
  userRole?: "student" | "teacher"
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

const DOCUMENT_TYPES: { value: TipoDocumento; label: string }[] = [
  { value: "memorando", label: "Memorando" },
  { value: "horario_docente", label: "Horario Docente" },
  { value: "calendario_actividades", label: "Calendario de Actividades" },
]

const DOCUMENT_TYPE_DEFAULTS: Record<TipoDocumento, {
  firmasDetectadas: number
  sellosDetectados: number
  logoDetectado: boolean
  fechaDetectada: boolean
}> = {
  memorando: {
    firmasDetectadas: 1,
    sellosDetectados: 0,
    logoDetectado: true,
    fechaDetectada: true,
  },
  horario_docente: {
    firmasDetectadas: 3,
    sellosDetectados: 2,
    logoDetectado: true,
    fechaDetectada: true,
  },
  calendario_actividades: {
    firmasDetectadas: 3,
    sellosDetectados: 0,
    logoDetectado: true,
    fechaDetectada: true,
  },
}

export default function TeacherDashboardPage() {
  const router = useRouter()
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [notice, setNotice] = useState<TeacherNotice | null>(null)
  const [currentTab, setCurrentTab] = useState<ValidationTab>("dashboard")

  // Validation form state
  const [selectedDocType, setSelectedDocType] = useState<TipoDocumento>("memorando")
  const [firmasDetectadas, setFirmasDetectadas] = useState<number>(0)
  const [sellosDetectados, setSellosDetectados] = useState<number>(0)
  const [logoDetectado, setLogoDetectado] = useState<boolean>(false)
  const [fechaDetectada, setFechaDetectada] = useState<boolean>(false)
  const [fileName, setFileName] = useState<string>("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Validation result state
  const [validatingDocument, setValidatingDocument] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"
    errores: string[]
  } | null>(null)
  const [savedRuta, setSavedRuta] = useState<string | null>(null)

  // History state
  const [validationHistory, setValidationHistory] = useState<DocumentValidationHistoryItem[]>([])
  // Repository documents fetched from backend (raw shape)
  const [repositoryDocs, setRepositoryDocs] = useState<any[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>('Memorandos')

  const applyDefaultsForType = (type: TipoDocumento) => {
    const defaults = DOCUMENT_TYPE_DEFAULTS[type]
    setFirmasDetectadas(defaults.firmasDetectadas)
    setSellosDetectados(defaults.sellosDetectados)
    setLogoDetectado(defaults.logoDetectado)
    setFechaDetectada(defaults.fechaDetectada)
  }

  useEffect(() => {
    const stored = getStoredSession()
    if (!stored) {
      router.replace("/")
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
      await refreshRepositoryList(stored.accessToken)
    })()
  }, [router])

  useEffect(() => {
    applyDefaultsForType(selectedDocType)
  }, [selectedDocType])

  const refreshRepositoryList = async (accessToken: string) => {
    try {
      const docs = await getRepositoryList(accessToken)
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
      const mapped = validationHistory.map((d) => ({
        id: d.id,
        nombre_documento: d.fileName,
        tipo_documento: d.tipoDocumento,
        estado_validacion: d.estado.toLowerCase(),
        fecha_validacion: d.fechaValidacion,
        firmas_detectadas: d.firmasDetectadas,
        sellos_detectados: d.sellosDetectados,
        ruta_repositorio: (d as any).rutaRepositorio || '',
      }))
      setRepositoryDocs(mapped)
    }
  }, [validationHistory])

  function isInSelectedFolder(doc: any, folder: string) {
    if (!doc) return false
    const tipo = doc.tipo_documento
    const estado = (doc.estado_validacion || doc.estado || '').toString().toLowerCase()
    const filename = (doc.nombre_documento || doc.fileName || '').toString().toLowerCase()

    if (folder === 'Memorandos') {
      return (tipo === 'memorando' || filename.includes('memorando')) && estado === 'aprobado'
    }

    if (folder === 'Horarios Docente') {
      return (tipo === 'horario_docente' || filename.includes('horario')) && estado === 'aprobado'
    }

    if (folder === 'Calendario de Actividades') {
      // Accept explicit tipo or infer from filename/ruta if misclassified
      return (tipo === 'calendario_actividades' || filename.includes('calendario')) && estado === 'aprobado'
    }
    return false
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
      applyDefaultsForType(selectedDocType)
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

      const uploaded = await uploadDocument(selectedFile, selectedDocType)

      if (!uploaded) {
        throw new Error('No se pudo validar el documento en el servidor')
      }

      const result = {
        estado: (uploaded.status || 'pendiente').toUpperCase() as "PENDIENTE" | "APROBADO" | "RECHAZADO",
        errores: uploaded.rejectionReason
          ? [uploaded.rejectionReason]
          : (uploaded.differences || []).map((difference) => difference.problema).filter(Boolean),
      }

      setValidationResult(result)

      if (result.estado === "APROBADO") {
        const latestRepoDocs = await refreshRepositoryList(session.accessToken)
        const approvedRepo = latestRepoDocs.find((doc: any) => String(doc.nombre_documento || doc.fileName || '').includes(fileName))
        const ruta = approvedRepo?.ruta_repositorio || approvedRepo?.rutaRepositorio || uploaded.fileUrl || null
        if (ruta) setSavedRuta(ruta)
        setCurrentTab("repositorio")
      }

      // Add to history
      const newHistoryItem: DocumentValidationHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: fileName,
        tipoDocumento: selectedDocType,
        estado: result.estado as "PENDIENTE" | "APROBADO" | "RECHAZADO",
        errores: result.errores,
        fechaValidacion: new Date().toISOString(),
        firmasDetectadas: firmasDetectadas,
        sellosDetectados: sellosDetectados,
      }

      const updatedHistory = [newHistoryItem, ...validationHistory]
      setValidationHistory(updatedHistory)
      saveValidationHistory(updatedHistory)

      setNotice({
        kind: result.estado === "APROBADO" ? "success" : "error",
        title:
          result.estado === "APROBADO"
            ? "Documento Aprobado ✓"
            : result.estado === "RECHAZADO"
              ? "Documento Rechazado ✗"
              : "Documento Pendiente",
        description: result.errores.length > 0 ? result.errores[0] : "Validación completada",
      })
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
    setFirmasDetectadas(0)
    setSellosDetectados(0)
    setLogoDetectado(false)
    setFechaDetectada(false)
    setValidationResult(null)
    applyDefaultsForType(selectedDocType)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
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
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex items-center justify-between px-4 py-4 max-w-7xl">
          <button
            onClick={() => setCurrentTab("dashboard")}
            className="flex items-center gap-2 text-xl font-bold text-slate-900 hover:text-slate-700"
          >
            <div className="rounded-lg bg-slate-900 p-2 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <span className="hidden sm:inline">Formatos ULEAM - Docente</span>
          </button>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
                  {session?.nombreCompleto.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline max-w-[150px] truncate">{session?.nombreCompleto}</span>
                <ChevronDown className="h-4 w-4" />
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
            Repositorio Institucional ({repositoryDocs.length})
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

                  {/* Document type */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-type">Tipo de Documento</Label>
                    <Select value={selectedDocType} onValueChange={(value) => setSelectedDocType(value as TipoDocumento)}>
                      <SelectTrigger id="doc-type">
                        <SelectValue placeholder="Selecciona un tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        {DOCUMENT_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-500">
                      Los valores de firmas, sellos y checks se ajustan automáticamente según el tipo seleccionado.
                    </p>
                  </div>

                  {/* Firmas detectadas */}
                  <div className="space-y-2">
                    <Label htmlFor="firmas">Firmas Detectadas</Label>
                    <Input
                      id="firmas"
                      type="number"
                      min="0"
                      value={firmasDetectadas}
                      onChange={(e) => setFirmasDetectadas(parseInt(e.target.value) || 0)}
                      readOnly
                      placeholder="Ej: 2"
                    />
                    <p className="text-xs text-slate-500">Cantidad de firmas encontradas en el documento</p>
                  </div>

                  {/* Sellos detectados */}
                  <div className="space-y-2">
                    <Label htmlFor="sellos">Sellos Detectados</Label>
                    <Input
                      id="sellos"
                      type="number"
                      min="0"
                      value={sellosDetectados}
                      onChange={(e) => setSellosDetectados(parseInt(e.target.value) || 0)}
                      readOnly
                      placeholder="Ej: 1"
                    />
                    <p className="text-xs text-slate-500">Cantidad de sellos encontrados en el documento</p>
                  </div>

                  {/* Checkboxes */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <input
                        id="logo"
                        type="checkbox"
                        checked={logoDetectado}
                        onChange={(e) => setLogoDetectado(e.target.checked)}
                        disabled
                        className="rounded border-slate-300"
                      />
                      <Label htmlFor="logo" className="font-normal cursor-pointer">
                        Logo detectado
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="fecha"
                        type="checkbox"
                        checked={fechaDetectada}
                        onChange={(e) => setFechaDetectada(e.target.checked)}
                        disabled
                        className="rounded border-slate-300"
                      />
                      <Label htmlFor="fecha" className="font-normal cursor-pointer">
                        Fecha detectada
                      </Label>
                    </div>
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

            {/* Resultado */}
            <div>
              {validationResult && (
                <Card
                  className={`border-slate-200 bg-white shadow-sm ${
                    validationResult.estado === "APROBADO"
                      ? "border-l-4 border-l-green-500"
                      : validationResult.estado === "RECHAZADO"
                        ? "border-l-4 border-l-red-500"
                        : "border-l-4 border-l-yellow-500"
                  }`}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {getStatusIcon(validationResult.estado)}
                      {validationResult.estado}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Archivo</p>
                      <p className="text-xs text-slate-600 break-all">{fileName}</p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">Tipo</p>
                      <p className="text-xs text-slate-600">
                        {DOCUMENT_TYPES.find((t) => t.value === selectedDocType)?.label}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-600">Firmas</p>
                        <p className="text-lg font-bold text-slate-900">{firmasDetectadas}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-600">Sellos</p>
                        <p className="text-lg font-bold text-slate-900">{sellosDetectados}</p>
                      </div>
                    </div>

                    {validationResult.errores.length > 0 && (
                      <div>
                        <p className="text-sm font-semibold text-red-900 mb-2">Errores encontrados:</p>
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
                    {savedRuta && (
                      <div>
                        <p className="text-sm font-semibold text-slate-900">Guardado en:</p>
                        <p className="text-xs text-slate-600 break-all">{savedRuta}</p>
                      </div>
                    )}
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
              <CardTitle>Historial de Validaciones</CardTitle>
              <CardDescription>Registro local de las validaciones realizadas en esta sesión</CardDescription>
            </CardHeader>
            <CardContent>
              {validationHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-500">Aún no hay validaciones registradas</div>
              ) : (
                <div className="grid gap-3">
                  {validationHistory.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 border rounded p-3 hover:shadow-sm">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{item.fileName}</div>
                        <div className="text-xs text-slate-500">{item.tipoDocumento}</div>
                      </div>
                      <Badge className={getStatusBadgeColor(item.estado)}>{item.estado}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* REPOSITORIO - Explorador visual */}
        {currentTab === "repositorio" && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle>Repositorio Institucional</CardTitle>
              <CardDescription>Explorador de archivos aprobados guardados en el backend</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Sidebar tree */}
                <aside className="md:col-span-1 border rounded-lg p-4 bg-slate-50">
                  <div className="flex items-center gap-2 mb-3">
                    <Folder className="h-5 w-5 text-slate-700" />
                    <span className="font-semibold text-slate-900">Repositorio Institucional</span>
                  </div>
                  <div className="pl-4">
                    <div className="flex items-center gap-2 text-sm text-slate-700 font-medium">Docentes</div>
                    <div className="mt-2 pl-4">
                      <button
                        onClick={() => setSelectedFolder('Memorandos')}
                        className={`w-full text-left py-2 px-2 rounded hover:bg-slate-100 ${selectedFolder === 'Memorandos' ? 'bg-slate-100 font-semibold' : ''}`}
                      >
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-slate-600" />
                          <span>Memorandos</span>
                        </div>
                      </button>
                      <button
                        onClick={() => setSelectedFolder('Horarios Docente')}
                        className={`w-full text-left py-2 px-2 rounded hover:bg-slate-100 ${selectedFolder === 'Horarios Docente' ? 'bg-slate-100 font-semibold' : ''}`}
                      >
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-slate-600" />
                          <span>Horarios Docente</span>
                        </div>
                      </button>
                      <button
                        onClick={() => setSelectedFolder('Calendario de Actividades')}
                        className={`w-full text-left py-2 px-2 rounded hover:bg-slate-100 ${selectedFolder === 'Calendario de Actividades' ? 'bg-slate-100 font-semibold' : ''}`}
                      >
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-slate-600" />
                          <span>Calendario de Actividades</span>
                        </div>
                      </button>
                    </div>
                  </div>
                </aside>

                {/* Main explorer pane */}
                <section className="md:col-span-3">
                  {/* Breadcrumbs */}
                  <div className="flex items-center gap-2 text-sm text-slate-600 mb-4">
                    <span className="text-slate-500">Repositorio Institucional</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                    <span className="font-medium">Docentes</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                    <span className="truncate max-w-xs font-semibold">{session.nombreCompleto}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                    <span className="text-slate-700">{selectedFolder}</span>
                  </div>

                  {/* Files list */}
                  <div className="grid gap-3">
                    {repositoryDocs.filter((d) => isInSelectedFolder(d, selectedFolder)).length === 0 ? (
                      <div className="text-center py-12 text-slate-500">No hay documentos aprobados en esta carpeta</div>
                    ) : (
                      repositoryDocs
                        .filter((d) => isInSelectedFolder(d, selectedFolder))
                        .map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between gap-4 border rounded p-3 hover:shadow-sm">
                            <div className="flex items-center gap-3">
                              <FileText className="h-6 w-6 text-slate-700" />
                              <div>
                                <div className="text-sm font-medium text-slate-900">{doc.nombre_documento}</div>
                                <div className="text-xs text-slate-500">{new Date(doc.fecha_validacion || doc.fecha_subida).toLocaleString('es-ES')}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <div className="text-xs text-slate-600">{doc.firmas_detectadas}/{doc.sellos_detectados}</div>
                              <Badge className={getStatusBadgeColor((doc.estado_validacion || 'pendiente').toUpperCase() as any)}>{(doc.estado_validacion || 'pendiente').toUpperCase()}</Badge>
                              <Check className="h-4 w-4 text-green-600" />
                            </div>
                          </div>
                        ))
                    )}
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
