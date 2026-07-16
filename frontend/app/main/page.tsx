"use client"

import { useEffect, useState, useRef } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { DashboardCalidadContent } from "@/components/calidad-content"
import ProtectedRoute from "@/components/protected-route"
import { FileText, LogOut, ChevronDown, Upload, Check, X, Clock, AlertCircle, ChevronRight, Trash2, Search, ChevronUp, Eye, Users, Pencil, UserCheck, UserX, Loader2, Plus, Lock, CheckCircle, AlertTriangle, HardDrive } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { uploadDocument, getRepositoryList, clearDocumentHistory, fetchStandards, getValidAccessToken, getUsers, createUser, updateUser, deleteUser, activateUser, changePassword, getSiteConfig, updateSiteConfig } from "@/lib/api"
import type {
  DocumentValidationHistoryItem,
  EjeCAC,
  UserManagement,
  CreateUserPayload,
  UpdateUserPayload,
  UserRole,
} from "@/lib/types"

type SessionState = {
  accessToken: string
  access?: string
  refreshToken: string
  userId: number
  username: string
  email: string
  nombreCompleto: string
  cedula?: string
  mustChangePassword: boolean
  rol?: "administrador" | "asistente_calidad" | "personal"
  permissions?: {
    puede_validar: boolean
    puede_repositorio: boolean
    puede_dashboard_visual: boolean
    puede_gestionar_usuarios: boolean
  }
  isStaff?: boolean
  isSuperuser?: boolean
} | null

type TeacherNotice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
}

type FileEntryStatus = 'pending' | 'validating' | 'approved' | 'rejected' | 'error'

type FileEntry = {
  id: string
  file: File
  name: string
  status: FileEntryStatus
  result?: {
    estado: "PENDIENTE" | "APROBADO" | "RECHAZADO"
    errores: string[]
    firmasDetectadas: number
    sellosDetectados: number
    minFirmas: number
    minSellos: number
    elementoStatus: Record<string, boolean | number | string | null>
    rutaRepositorio?: string | null
  } | null
  error?: string
}

const MAX_FILES = 6

type ValidationTab = "dashboard" | "validar" | "historial" | "calidad" | "gestion"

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

function getUserKey(session: SessionState): string {
  if (!session) return "anonymous"
  return String(session.userId || session.email || "anonymous")
}

function getValidationHistory(userKey?: string): DocumentValidationHistoryItem[] {
  if (typeof window === "undefined") return []
  const key = userKey ? `uleam-validation-history-${userKey}` : "uleam-validation-history"
  const raw = window.localStorage.getItem(key)
  if (!raw) return []
  try {
    return JSON.parse(raw) as DocumentValidationHistoryItem[]
  } catch {
    return []
  }
}

function saveValidationHistory(items: DocumentValidationHistoryItem[], userKey?: string): void {
  if (typeof window === "undefined") return
  const key = userKey ? `uleam-validation-history-${userKey}` : "uleam-validation-history"
  window.localStorage.setItem(key, JSON.stringify(items))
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

  // Multi-file upload state
  const [fileEntries, setFileEntries] = useState<FileEntry[]>([])
  const [expandedFileId, setExpandedFileId] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Validation state
  const [overallValidating, setOverallValidating] = useState(false)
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

  // Validation progress state
  const [validationProgress, setValidationProgress] = useState({ current: 0, total: 0, currentFile: '' })
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [validationSummary, setValidationSummary] = useState<{
    open: boolean
    approved: number
    rejected: number
    errors: number
    total: number
    files: { name: string; status: 'approved' | 'rejected' | 'error'; reason?: string }[]
  }>({ open: false, approved: 0, rejected: 0, errors: 0, total: 0, files: [] })

  // History state
  const [validationHistory, setValidationHistory] = useState<DocumentValidationHistoryItem[]>([])
  const [historyFilter, setHistoryFilter] = useState<'TODOS' | 'APROBADO' | 'RECHAZADO'>('TODOS')
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)
  const [historySearch, setHistorySearch] = useState('')
  // Repository documents fetched from backend (raw shape)
  const [repositoryDocs, setRepositoryDocs] = useState<any[]>([])

  // User management state
  const [gestionUsers, setGestionUsers] = useState<UserManagement[]>([])
  const [gestionLoading, setGestionLoading] = useState(false)
  const [gestionError, setGestionError] = useState("")
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [createUserForm, setCreateUserForm] = useState({ nombres: "", apellidos: "", correo_institucional: "", rol: "personal" as UserRole, cedula: "" })
  const [createUserLoading, setCreateUserLoading] = useState(false)
  const [createUserResult, setCreateUserResult] = useState<{ user: UserManagement; password: string } | null>(null)
  const [editUser, setEditUser] = useState<UserManagement | null>(null)
  const [editUserForm, setEditUserForm] = useState({ nombres: "", apellidos: "", correo_institucional: "", rol: "personal" as UserRole, cedula: "", puede_validar: false, puede_repositorio: false, puede_dashboard_visual: false, puede_gestionar_usuarios: false })

  // Change password modal state
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [changePasswordForm, setChangePasswordForm] = useState({ current_password: "", new_password: "", confirm_password: "" })
  const [changePasswordLoading, setChangePasswordLoading] = useState(false)
  const [changePasswordError, setChangePasswordError] = useState("")

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{ open: boolean; title: string; message: string; onConfirm: (() => Promise<void>) | null; loading: boolean; variant?: "danger" | "warning" | "primary" }>({ open: false, title: "", message: "", onConfirm: null, loading: false })

  // Feedback modal state
  const [feedbackModal, setFeedbackModal] = useState<{ open: boolean; title: string; message: string; type: "success" | "error" }>({ open: false, title: "", message: "", type: "success" })

  // Site config state
  const [storagePath, setStoragePath] = useState("")
  const [configLoading, setConfigLoading] = useState(true)
  const [configSaving, setConfigSaving] = useState(false)
  const [configMessage, setConfigMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Auto-redirect after approved validation
  useEffect(() => {
    if (validationResult?.estado === "APROBADO") {
      const timer = setTimeout(() => router.push("/dashboard"), 4000)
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
    const loadConfig = async () => {
      try {
        const config = await getSiteConfig()
        setStoragePath(config.storage_path)
      } catch {
        setStoragePath("media/repositorio")
      } finally {
        setConfigLoading(false)
      }
    }
    loadConfig()
  }, [])

  const handleSaveConfig = async () => {
    setConfigSaving(true)
    setConfigMessage(null)
    try {
      const result = await updateSiteConfig(storagePath.trim())
      setStoragePath(result.storage_path)
      setConfigMessage({ type: "success", text: "Configuración guardada correctamente" })
    } catch (e: unknown) {
      setConfigMessage({ type: "error", text: e instanceof Error ? e.message : "Error al guardar" })
    } finally {
      setConfigSaving(false)
    }
  }

  useEffect(() => {
    const stored = getStoredSession()
    if (!stored) {
      router.replace("/")
      return
    }

    setSession(stored)
    setValidationHistory(getValidationHistory(getUserKey(stored)))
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

  const getDeletedRepoIds = (userKey?: string): Set<string> => {
    if (typeof window === 'undefined') return new Set()
    const key = userKey ? `uleam-repo-deleted-ids-${userKey}` : 'uleam-repo-deleted-ids'
    const raw = window.localStorage.getItem(key)
    return new Set(raw ? JSON.parse(raw) : [])
  }

  const saveDeletedRepoIds = (ids: Set<string>, userKey?: string) => {
    if (typeof window !== 'undefined') {
      const key = userKey ? `uleam-repo-deleted-ids-${userKey}` : 'uleam-repo-deleted-ids'
      window.localStorage.setItem(key, JSON.stringify([...ids]))
    }
  }

  const refreshRepositoryList = async () => {
    try {
      const docs = await getRepositoryList()
      if (docs && docs.length > 0) {
        setRepositoryDocs(docs)
        return docs
      }
      // Fallback: use approved history from localStorage, minus deleted IDs
      const uk = getUserKey(session)
      const history = getValidationHistory(uk)
      const deletedIds = getDeletedRepoIds(uk)
      if (history && history.length > 0) {
        const mapped = history
          .filter((d) => d.estado === 'APROBADO' && !deletedIds.has(String(d.id)))
          .map((d) => ({
            id: d.id,
            nombre_documento: d.fileName,
            tipo_documento: d.estandar,
            estado_validacion: d.estado.toLowerCase(),
            fecha_validacion: d.fechaValidacion,
            firmas_detectadas: d.firmasDetectadas,
            sellos_detectados: d.sellosDetectados,
            archivo_url: d.archivoUrl || '',
            ruta_repositorio: (d as any).rutaRepositorio || '',
          }))
        setRepositoryDocs(mapped)
        return mapped
      }
      setRepositoryDocs([])
      return []
    } catch (e) {
      console.error('Error fetching repository list', e)
      setRepositoryDocs([])
      return []
    }
  }



  const API_BASE = "http://localhost:8000"

  function getFileUrl(doc: any): string | null {
    const url = doc?.archivo_url || doc?.fileUrl || (doc as any)?.archivoUrl
    if (!url) return null
    if (url.startsWith('http')) return url
    if (doc?.id) return `${API_BASE}/api/repository/file/${doc.id}/`
    return `${API_BASE}/media/${url.replace(/^media\//, '').replace(/^\//, '')}`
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

  const addFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter(f =>
      f.type === "application/pdf" || f.name.toLowerCase().endsWith('.pdf')
    )
    if (fileArray.length === 0) {
      setNotice({ kind: "error", title: "Archivo no válido", description: "Solo se aceptan archivos PDF" })
      return
    }
    setFileEntries(prev => {
      const current = [...prev]
      const pendingCount = current.filter(e => e.status === 'pending').length
      const available = MAX_FILES - pendingCount
      if (available <= 0) {
        setNotice({ kind: "warning", title: "Límite alcanzado", description: `Máximo ${MAX_FILES} archivos. Elimina uno para agregar otro.` })
        return current
      }
      const toAdd = fileArray.slice(0, available)
      setNotice({ kind: "success", title: `${toAdd.length} archivo${toAdd.length !== 1 ? 's' : ''} seleccionado${toAdd.length !== 1 ? 's' : ''}`, description: `${toAdd.length} PDF${toAdd.length !== 1 ? 's' : ''} listo${toAdd.length !== 1 ? 's' : ''} para validar` })
      return [...current, ...toAdd.map(f => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        name: f.name,
        status: 'pending' as FileEntryStatus,
      }))]
    })
  }

  const removeFileEntry = (id: string) => {
    setFileEntries(prev => prev.filter(e => e.id !== id))
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addFiles(event.target.files)
    }
    // Reset so re-selecting same file triggers onChange
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    if (e.dataTransfer.files) {
      addFiles(e.dataTransfer.files)
    }
  }

  const validateSingleFile = async (entryId: string): Promise<DocumentValidationHistoryItem | null> => {
    const entry = fileEntries.find(e => e.id === entryId)
    if (!entry) return null

    setFileEntries(prev => prev.map(e => e.id === entryId ? { ...e, status: 'validating', result: null, error: undefined } : e))

    // Duplicate check
    const duplicate = repositoryDocs.find(
      (doc) =>
        doc.nombre_documento?.toLowerCase() === entry.name.toLowerCase() &&
        doc.tipo_documento === selectedEstandar
    )
    if (duplicate) {
      setFileEntries(prev => prev.map(e => e.id === entryId ? {
        ...e, status: 'error', error: `Ya existe en ${getEjeNombre(selectedEje)} > ${selectedEstandarLabel}`
      } : e))
      return null
    }

    try {
      const uploaded = await uploadDocument(entry.file, selectedEstandar, abortControllerRef.current?.signal)
      if (!uploaded) throw new Error('No se pudo validar el documento en el servidor')

      const result = {
        estado: (uploaded.status || 'pendiente').toUpperCase() as "PENDIENTE" | "APROBADO" | "RECHAZADO",
        errores: (uploaded.differences || []).map((difference: any) => difference.problema).filter(Boolean),
        firmasDetectadas: (uploaded as any).elementoStatus?.firmas_detectadas ?? 0,
        sellosDetectados: (uploaded as any).elementoStatus?.sellos_detectados ?? 0,
        minFirmas: (uploaded as any).elementoStatus?.min_firmas ?? 0,
        minSellos: (uploaded as any).elementoStatus?.min_sellos ?? 0,
        elementoStatus: (uploaded as any).elementoStatus ?? {},
        rutaRepositorio: (uploaded as any).ruta_repositorio || (uploaded as any).rutaRepositorio || null,
      }

      const newStatus = result.estado === 'APROBADO' ? 'approved' as const : 'rejected' as const
      setFileEntries(prev => prev.map(e => e.id === entryId ? { ...e, status: newStatus, result } : e))

      // Show last result in dialog for single-file UX
      if (fileEntries.length === 1) {
        setValidationResult(result)
      }

      // Build history item
      const detectedFirmas = result.firmasDetectadas
      const detectedSellos = result.sellosDetectados

      const newHistoryItem: DocumentValidationHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: entry.name,
        tipo: selectedEstandar,
        tipoDocumento: selectedEstandar,
        eje: selectedEje,
        estandar: selectedEstandar,
        estado: result.estado,
        firmas: detectedFirmas,
        sellos: detectedSellos,
        logo: !!(uploaded as any).elementoStatus?.logo_detectado,
        fecha: !!(uploaded as any).elementoStatus?.fecha_detectada,
        errores: result.errores,
        fechaValidacion: new Date().toISOString(),
        firmasDetectadas: detectedFirmas,
        sellosDetectados: detectedSellos,
        archivoUrl: uploaded.fileUrl || '',
        timestamp: new Date().toISOString(),
      }

      // Use functional setState so each iteration sees latest history
      const uk = getUserKey(session)
      setValidationHistory(prev => {
        const updated = [newHistoryItem, ...prev]
        saveValidationHistory(updated, uk)
        return updated
      })

      return newHistoryItem
    } catch (error: any) {
      if (error?.name === 'AbortError' || error?.message?.includes('abort')) {
        setFileEntries(prev => prev.map(e => e.id === entryId ? { ...e, status: 'pending', error: undefined } : e))
        return null
      }
      setFileEntries(prev => prev.map(e => e.id === entryId ? {
        ...e, status: 'error', error: error instanceof Error ? error.message : 'Error de validación'
      } : e))
      return null
    }
  }

  const handleValidateAll = async () => {
    if (!session?.accessToken) {
      setNotice({ kind: "error", title: "Error de autenticación", description: "Inicia sesión nuevamente" })
      return
    }
    const pending = fileEntries.filter(e => e.status === 'pending')
    if (pending.length === 0) {
      setNotice({ kind: "warning", title: "Sin archivos", description: "Agrega archivos PDF para validar" })
      return
    }

    try {
      abortControllerRef.current = new AbortController()
      setOverallValidating(true)
      setValidationResult(null)
      setValidationProgress({ current: 0, total: pending.length, currentFile: pending[0]?.name || '' })

      const summaryFiles: { name: string; status: 'approved' | 'rejected' | 'error'; reason?: string }[] = []
      let approved = 0
      let rejected = 0
      let errors = 0

      for (let i = 0; i < pending.length; i++) {
        if (abortControllerRef.current?.signal.aborted) break
        setValidationProgress({ current: i, total: pending.length, currentFile: pending[i].name })
        const result = await validateSingleFile(pending[i].id)

        const entry = pending[i]
        if (result) {
          if (result.estado === 'APROBADO') {
            approved++
            summaryFiles.push({ name: entry.name, status: 'approved', reason: `Cumple con todos los requisitos (${result.firmas ?? 0}f / ${result.sellos ?? 0}s)` })
          } else {
            rejected++
            const reasons: string[] = []
            if (result.errores && result.errores.length > 0) reasons.push(result.errores.join(', '))
            summaryFiles.push({ name: entry.name, status: 'rejected', reason: reasons.length > 0 ? reasons.join('; ') : 'No cumple con los requisitos de validación' })
          }
        } else {
          errors++
          const errEntry = fileEntries.find(e => e.id === entry.id)
          summaryFiles.push({ name: entry.name, status: 'error', reason: errEntry?.error || 'Error desconocido' })
        }
      }

      if (fileEntries.length > 1) {
        setValidationSummary({ open: true, approved, rejected, errors, total: pending.length, files: summaryFiles })
      }
    } finally {
      setOverallValidating(false)
      setValidationProgress({ current: 0, total: 0, currentFile: '' })
      abortControllerRef.current = null
      refreshRepositoryList()
    }
  }

  const handleCancelAll = () => {
    setCancelConfirmOpen(true)
  }

  const confirmCancel = () => {
    abortControllerRef.current?.abort()
    setOverallValidating(false)
    setValidationProgress({ current: 0, total: 0, currentFile: '' })
    setCancelConfirmOpen(false)
  }

  const handleResetForm = () => {
    setFileEntries([])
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
        const uk = getUserKey(session)
        window.localStorage.removeItem(`uleam-validation-history-${uk}`)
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

  // ── User management functions ────────────────────────────────
  const ROL_LABELS: Record<UserRole, string> = { administrador: "Administrador", asistente_calidad: "Asistente de Calidad", personal: "Personal" }
  const ROL_BADGE_COLORS: Record<UserRole, string> = { administrador: "bg-red-100 text-red-800", asistente_calidad: "bg-blue-100 text-blue-800", personal: "bg-slate-100 text-slate-700" }

  const loadGestionUsers = async () => {
    setGestionLoading(true)
    setGestionError("")
    try { setGestionUsers(await getUsers()) } catch (e: unknown) { setGestionError(e instanceof Error ? e.message : "Error al cargar usuarios") } finally { setGestionLoading(false) }
  }

  const handleCreateGestionUser = async () => {
    setCreateUserLoading(true)
    setGestionError("")
    try {
      const payload: CreateUserPayload = { nombres: createUserForm.nombres.trim(), apellidos: createUserForm.apellidos.trim(), correo_institucional: createUserForm.correo_institucional.trim().toLowerCase(), rol: createUserForm.rol, cedula: createUserForm.cedula.trim() || undefined }
      const result = await createUser(payload)
      setCreateUserResult({ user: result.usuario, password: result.contrasena_default })
      setCreateUserForm({ nombres: "", apellidos: "", correo_institucional: "", rol: "personal", cedula: "" })
      await loadGestionUsers()
    } catch (e: unknown) { setGestionError(e instanceof Error ? e.message : "Error al crear usuario") } finally { setCreateUserLoading(false) }
  }

  const openEditGestionUser = (u: UserManagement) => {
    setEditUser(u)
    setEditUserForm({ nombres: u.first_name || "", apellidos: u.last_name || "", correo_institucional: u.email || "", rol: u.rol, cedula: u.cedula || "", puede_validar: u.puede_validar, puede_repositorio: u.puede_repositorio, puede_dashboard_visual: u.puede_dashboard_visual, puede_gestionar_usuarios: u.puede_gestionar_usuarios })
  }

  const handleEditGestionUser = async () => {
    if (!editUser) return
    setConfirmModal({ open: true, title: "Confirmar Edición", message: `¿Deseas guardar los cambios de ${editUser.nombre_completo}?`, variant: "primary", loading: false, onConfirm: async () => {
      setConfirmModal(prev => ({ ...prev, loading: true }))
      setGestionError("")
      try {
        const payload: UpdateUserPayload = { nombres: editUserForm.nombres.trim(), apellidos: editUserForm.apellidos.trim(), correo_institucional: editUserForm.correo_institucional.trim() || undefined, rol: editUserForm.rol, cedula: editUserForm.cedula.trim() || undefined, puede_validar: editUserForm.puede_validar, puede_repositorio: editUserForm.puede_repositorio, puede_dashboard_visual: editUserForm.puede_dashboard_visual, puede_gestionar_usuarios: editUserForm.puede_gestionar_usuarios }
        await updateUser(editUser.id, payload)
        setEditUser(null)
        setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
        setFeedbackModal({ open: true, title: "Usuario Actualizado", message: `Los datos de ${editUser.nombre_completo} fueron actualizados correctamente.`, type: "success" })
        await loadGestionUsers()
      } catch (e: unknown) {
        setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
        setFeedbackModal({ open: true, title: "Error", message: e instanceof Error ? e.message : "Error al actualizar usuario", type: "error" })
      }
    } })
  }

  const handleToggleGestionUser = async (u: UserManagement) => {
    setGestionError("")
    if (u.is_active) {
      setConfirmModal({ open: true, title: "Desactivar Usuario", message: `¿Estás seguro de desactivar a ${u.nombre_completo}? No podrá iniciar sesión.`, variant: "danger", loading: false, onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, loading: true }))
        try {
          await deleteUser(u.id)
          setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
          setFeedbackModal({ open: true, title: "Usuario Desactivado", message: `${u.nombre_completo} fue desactivado correctamente.`, type: "success" })
          await loadGestionUsers()
        } catch (e: unknown) {
          setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
          setFeedbackModal({ open: true, title: "Error", message: e instanceof Error ? e.message : "Error al desactivar usuario", type: "error" })
        }
      } })
    } else {
      setConfirmModal({ open: true, title: "Activar Usuario", message: `¿Estás seguro de activar a ${u.nombre_completo}? Podrá iniciar sesión.`, variant: "warning", loading: false, onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, loading: true }))
        try {
          await activateUser(u.id)
          setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
          setFeedbackModal({ open: true, title: "Usuario Activado", message: `${u.nombre_completo} fue activado correctamente.`, type: "success" })
          await loadGestionUsers()
        } catch (e: unknown) {
          setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })
          setFeedbackModal({ open: true, title: "Error", message: e instanceof Error ? e.message : "Error al activar usuario", type: "error" })
        }
      } })
    }
  }

  const handleChangePassword = async () => {
    setChangePasswordError("")
    if (!changePasswordForm.new_password || !changePasswordForm.confirm_password) {
      setChangePasswordError("Ingresa y confirma la nueva contraseña."); return
    }
    if (changePasswordForm.new_password !== changePasswordForm.confirm_password) {
      setChangePasswordError("Las contraseñas no coinciden."); return
    }
    if (changePasswordForm.new_password.length < 6) {
      setChangePasswordError("La contraseña debe tener al menos 6 caracteres."); return
    }
    setChangePasswordLoading(true)
    try {
      const token = await getValidAccessToken()
      await changePassword({ current_password: changePasswordForm.current_password, new_password: changePasswordForm.new_password, confirm_password: changePasswordForm.confirm_password }, token)
      setShowChangePassword(false)
      setChangePasswordForm({ current_password: "", new_password: "", confirm_password: "" })
      // Clear mustChangePassword in session
      setSession(prev => prev ? { ...prev, mustChangePassword: false } : prev)
      if (typeof window !== "undefined") {
        const stored = JSON.parse(window.localStorage.getItem("uleam-session") || "{}")
        stored.mustChangePassword = false
        window.localStorage.setItem("uleam-session", JSON.stringify(stored))
      }
      setFeedbackModal({ open: true, title: "Contraseña Actualizada", message: "Tu contraseña fue cambiada correctamente.", type: "success" })
    } catch (e: unknown) { setChangePasswordError(e instanceof Error ? e.message : "Error al cambiar contraseña") } finally { setChangePasswordLoading(false) }
  }

  const getInitials = (name: string) => name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase()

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
    <ProtectedRoute requiredPermission="puede_validar">
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-blue-900 bg-blue-950 shadow-sm">
        <div className="flex min-h-20 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <button
            onClick={() => setCurrentTab("dashboard")}
            className="flex min-w-0 items-center gap-4 text-left text-white hover:text-sky-100"
          >
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-transparent p-1 sm:h-20 sm:w-20 sm:p-1.5">
              <Image
                src="/uleam-eloy.png"
                alt="ULEAM"
                width={128}
                height={128}
                className="h-full w-auto object-contain"
                priority
              />
            </div>
            <span className="text-base font-bold leading-tight sm:text-xl">
              Panel de Validación ULEAM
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
                    onClick={() => { setShowProfileMenu(false); setShowChangePassword(true); setChangePasswordError(""); setChangePasswordForm({ current_password: "", new_password: "", confirm_password: "" }) }}
                    className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Lock className="h-4 w-4" />
                    Cambiar contraseña
                  </button>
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
            Inicio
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
            onClick={() => router.push("/dashboard")}
            className="px-4 py-2 font-medium text-sm text-slate-600 hover:text-slate-900"
          >
            Repositorio Institucional
          </button>

          {session?.permissions?.puede_dashboard_visual && (
            <button
              onClick={() => setCurrentTab("calidad")}
              className={`px-4 py-2 font-medium text-sm ${
                currentTab === "calidad"
                  ? "border-b-2 border-slate-900 text-slate-900"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Panel Visual
            </button>
          )}
          {session?.permissions?.puede_gestionar_usuarios && (
            <button
              onClick={() => { setCurrentTab("gestion"); loadGestionUsers() }}
              className={`flex items-center gap-1.5 px-4 py-2 font-medium text-sm ${
                currentTab === "gestion"
                  ? "border-b-2 border-slate-900 text-slate-900"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Gestión de Usuarios
            </button>
          )}
        </div>

        {/* DASHBOARD TAB */}
        {currentTab === "dashboard" && (
          <div className="space-y-6">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Bienvenido, {session?.nombreCompleto}</CardTitle>
                <CardDescription>Vista Institucional para Validación de Documentos</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Tipo de Usuario</h4>
                    <Badge className="mt-2 bg-blue-100 text-blue-800">{session?.rol || "Sin rol"}</Badge>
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
          <>
            <div className="max-w-2xl mx-auto">
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Validar Documentos</CardTitle>
                  <CardDescription>Sube hasta {MAX_FILES} archivos PDF y valídalos con un estándar Calidad</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* File input */}
                  <div className="space-y-2">
                    <Label htmlFor="doc-file">Archivos PDF ({fileEntries.filter(e => e.status === 'pending').length}/{MAX_FILES})</Label>
                    <div className="relative">
                      <input
                        ref={fileInputRef}
                        id="doc-file"
                        type="file"
                        accept=".pdf"
                        multiple
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        className={`w-full border-2 border-dashed rounded-lg p-6 text-center transition-all ${
                          isDragging
                            ? "border-blue-500 bg-blue-50"
                            : "border-slate-300 hover:border-slate-400 hover:bg-slate-50"
                        }`}
                      >
                        <Upload className={`h-8 w-8 mx-auto mb-2 ${isDragging ? "text-blue-500" : "text-slate-400"}`} />
                        <p className="text-sm font-medium text-slate-900">
                          {isDragging ? "Suelta los archivos aquí" : "Selecciona archivos PDF"}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">o arrastra y suelta (máx. {MAX_FILES})</p>
                      </button>
                    </div>
                  </div>

                  {/* File list */}
                  {fileEntries.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Archivos seleccionados</p>
                      <div className="space-y-1.5">
                        {fileEntries.map((entry) => {
                          const isExpanded = expandedFileId === entry.id
                          const isDone = entry.status === 'approved' || entry.status === 'rejected' || entry.status === 'error'
                          return (
                          <div key={entry.id} className={`rounded-lg border overflow-hidden transition-colors ${
                            entry.status === 'approved' ? 'border-green-200 bg-green-50' :
                            entry.status === 'rejected' ? 'border-red-200 bg-red-50' :
                            entry.status === 'error' ? 'border-red-300 bg-red-50/50' :
                            entry.status === 'validating' ? 'border-blue-200 bg-blue-50' :
                            'border-slate-200 bg-white'
                          }`}>
                            <div
                              className={`flex items-center gap-3 p-3 ${isDone ? 'cursor-pointer hover:brightness-95' : ''}`}
                              onClick={() => isDone && setExpandedFileId(isExpanded ? null : entry.id)}
                            >
                              <FileText className={`h-5 w-5 shrink-0 ${
                                entry.status === 'approved' ? 'text-green-600' :
                                entry.status === 'rejected' || entry.status === 'error' ? 'text-red-500' :
                                entry.status === 'validating' ? 'text-blue-500' :
                                'text-slate-500'
                              }`} />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-900 truncate">{entry.name}</p>
                                <p className="text-xs text-slate-500">
                                  {entry.status === 'pending' && 'Pendiente'}
                                  {entry.status === 'validating' && 'Validando...'}
                                  {entry.status === 'approved' && `Aprobado — ${entry.result?.firmasDetectadas ?? 0} firmas, ${entry.result?.sellosDetectados ?? 0} sellos`}
                                  {entry.status === 'rejected' && `Rechazado — ${entry.result?.errores?.length ?? 0} error${entry.result?.errores?.length !== 1 ? 'es' : ''}`}
                                  {entry.status === 'error' && entry.error}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {entry.status === 'validating' && (
                                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-400 border-t-transparent" />
                                )}
                                {entry.status === 'approved' && <Check className="h-4 w-4 text-green-600" />}
                                {entry.status === 'rejected' && <X className="h-4 w-4 text-red-500" />}
                                {entry.status === 'error' && <AlertCircle className="h-4 w-4 text-red-500" />}
                                {isDone && (
                                  isExpanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />
                                )}
                                {entry.status === 'pending' && !overallValidating && (
                                  <button onClick={(e) => { e.stopPropagation(); removeFileEntry(entry.id) }} className="text-slate-400 hover:text-red-500 transition-colors" title="Eliminar">
                                    <X className="h-4 w-4" />
                                  </button>
                                )}
                                {isDone && (
                                  <button onClick={(e) => { e.stopPropagation(); removeFileEntry(entry.id) }} className="text-slate-400 hover:text-red-500 transition-colors" title="Eliminar">
                                    <X className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Expanded details */}
                            {isExpanded && entry.result && (
                              <div className="border-t border-inherit px-4 py-3 space-y-3 bg-white/50">
                                {/* Elements row */}
                                <div className="flex flex-wrap gap-4 text-xs">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-500">Firmas:</span>
                                    <span className={`font-medium ${entry.result.firmasDetectadas >= entry.result.minFirmas ? 'text-green-700' : 'text-red-600'}`}>
                                      {entry.result.firmasDetectadas}{entry.result.minFirmas > 0 ? `/${entry.result.minFirmas}` : ''}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-500">Sellos:</span>
                                    <span className={`font-medium ${entry.result.sellosDetectados >= entry.result.minSellos ? 'text-green-700' : 'text-red-600'}`}>
                                      {entry.result.sellosDetectados}{entry.result.minSellos > 0 ? `/${entry.result.minSellos}` : ''}
                                    </span>
                                  </div>
                                  {entry.result.elementoStatus && 'logo_detectado' in entry.result.elementoStatus && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-500">Logo:</span>
                                      {entry.result.elementoStatus.logo_detectado
                                        ? <Check className="h-3.5 w-3.5 text-green-600" />
                                        : <X className="h-3.5 w-3.5 text-red-500" />}
                                    </div>
                                  )}
                                  {entry.result.elementoStatus && 'fecha_detectada' in entry.result.elementoStatus && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-500">Fecha:</span>
                                      {entry.result.elementoStatus.fecha_detectada
                                        ? <Check className="h-3.5 w-3.5 text-green-600" />
                                        : <X className="h-3.5 w-3.5 text-red-500" />}
                                    </div>
                                  )}
                                </div>

                                {/* Element status badges */}
                                {entry.result.elementoStatus && Object.keys(entry.result.elementoStatus).filter(k => {
                                  if (k === 'sello' && entry.result!.minSellos === 0) return false
                                  if (k === 'firma' && entry.result!.minFirmas === 0) return false
                                  return !k.startsWith('_') && !k.startsWith('min_') && k !== 'paginas_sin_logo' && !k.includes('Detectad') && !k.includes('detectad') && k !== 'tipo_pdf' && k !== 'fuente_size_12' && k !== 'espaciado_1_5' && k !== 'margenes_apa' && k !== 'logo_detectado' && k !== 'fecha_detectada' && k !== 'javacom_detectado' && k !== 'firmas_zones'
                                }).length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {Object.entries(entry.result.elementoStatus)
                                      .filter(([k]) => {
                                        if (k === 'sello' && entry.result!.minSellos === 0) return false
                                        if (k === 'firma' && entry.result!.minFirmas === 0) return false
                                        return !k.startsWith('_') && !k.startsWith('min_') && k !== 'paginas_sin_logo' && !k.includes('Detectad') && !k.includes('detectad') && k !== 'tipo_pdf' && k !== 'fuente_size_12' && k !== 'espaciado_1_5' && k !== 'margenes_apa' && k !== 'logo_detectado' && k !== 'fecha_detectada' && k !== 'javacom_detectado' && k !== 'firmas_zones'
                                      })
                                      .map(([el, found]) => (
                                        <span key={el} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                          found ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-red-50 text-red-700 ring-1 ring-red-200'
                                        }`}>
                                          {found ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                                          {el}
                                        </span>
                                      ))}
                                  </div>
                                )}

                                {/* Errors list (for rejected) */}
                                {entry.result.errores.length > 0 && (
                                  <div className="space-y-1">
                                    <p className="text-xs font-medium text-red-700">Errores detectados:</p>
                                    <ul className="space-y-0.5">
                                      {entry.result.errores.map((err, i) => (
                                        <li key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                                          <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                                          <span>{err}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {/* Ruta documental */}
                                <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                                  <span className="font-medium">Ruta:</span>
                                  <span>{getEjeNombre(selectedEje)} &gt; {selectedEstandarLabel || selectedEstandar}</span>
                                </div>
                              </div>
                            )}
                          </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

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
                        : 'Selecciona el eje y estándar de los documentos'}
                    </p>
                  </div>

                  {/* Summary */}
                  {fileEntries.filter(e => e.status !== 'pending').length > 0 && fileEntries.length > 1 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-sm">
                      {fileEntries.filter(e => e.status === 'approved').length > 0 && (
                        <span className="text-green-700 font-medium">{fileEntries.filter(e => e.status === 'approved').length} aprobado{fileEntries.filter(e => e.status === 'approved').length !== 1 ? 's' : ''}</span>
                      )}
                      {fileEntries.filter(e => e.status === 'rejected').length > 0 && (
                        <span className="ml-2 text-red-700 font-medium">{fileEntries.filter(e => e.status === 'rejected').length} rechazado{fileEntries.filter(e => e.status === 'rejected').length !== 1 ? 's' : ''}</span>
                      )}
                      {fileEntries.filter(e => e.status === 'error').length > 0 && (
                        <span className="ml-2 text-amber-700 font-medium">{fileEntries.filter(e => e.status === 'error').length} error{fileEntries.filter(e => e.status === 'error').length !== 1 ? 'es' : ''}</span>
                      )}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2">
                    <Button
                      onClick={handleValidateAll}
                      disabled={fileEntries.filter(e => e.status === 'pending').length === 0 || overallValidating}
                      className="flex-1 gap-2 bg-slate-900 hover:bg-slate-800"
                    >
                      {overallValidating ? (
                        <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> Validando...</>
                      ) : (
                        <>Validar {fileEntries.filter(e => e.status === 'pending').length > 0 ? `(${fileEntries.filter(e => e.status === 'pending').length})` : 'Todo'}</>
                      )}
                    </Button>
                    <Button onClick={handleResetForm} variant="outline" className="flex-1">
                      Limpiar
                    </Button>
                  </div>

                  {overallValidating && (
                    <Button onClick={handleCancelAll} variant="outline" className="w-full gap-2 text-red-600 border-red-300 hover:bg-red-50">
                      <X className="h-4 w-4" />
                      Cancelar validación
                    </Button>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Validation Dialog Modal */}
            <Dialog
              open={overallValidating || validationResult !== null}
              onOpenChange={(open) => {
                if (!open) {
                  if (overallValidating) {
                    handleCancelAll()
                  } else {
                    setValidationResult(null)
                  }
                }
              }}
            >
              <DialogContent
                className="sm:max-w-lg"
                showCloseButton={!overallValidating}
                onInteractOutside={(e) => {
                  if (overallValidating) e.preventDefault()
                }}
              >
                <DialogTitle className="sr-only">Validación de documento</DialogTitle>

                {/* Loading state with progress bar */}
                {overallValidating && (
                  <div className="flex flex-col items-center gap-5 py-6">
                    <div className="relative">
                      <div className="h-16 w-16 animate-spin rounded-full border-4 border-sky-400 border-t-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Upload className="h-6 w-6 text-sky-600" />
                      </div>
                    </div>

                    <div className="w-full text-center space-y-2">
                      <p className="text-lg font-semibold text-slate-900">Validando documento</p>
                      <p className="text-sm text-slate-500 truncate max-w-xs mx-auto">
                        {validationProgress.currentFile || 'Preparando...'}
                      </p>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full space-y-2">
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Progreso</span>
                        <span className="font-medium">{validationProgress.current} de {validationProgress.total}</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-500 to-blue-600 rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${validationProgress.total > 0 ? (validationProgress.current / validationProgress.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Status counters */}
                    <div className="flex gap-4 text-xs">
                      {fileEntries.filter(e => e.status === 'approved').length > 0 && (
                        <span className="flex items-center gap-1 text-emerald-600">
                          <Check className="h-3.5 w-3.5" /> {fileEntries.filter(e => e.status === 'approved').length} aprobado{fileEntries.filter(e => e.status === 'approved').length !== 1 ? 's' : ''}
                        </span>
                      )}
                      {fileEntries.filter(e => e.status === 'rejected').length > 0 && (
                        <span className="flex items-center gap-1 text-red-600">
                          <X className="h-3.5 w-3.5" /> {fileEntries.filter(e => e.status === 'rejected').length} rechazado{fileEntries.filter(e => e.status === 'rejected').length !== 1 ? 's' : ''}
                        </span>
                      )}
                      {fileEntries.filter(e => e.status === 'pending').length > 0 && (
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="h-3.5 w-3.5" /> {fileEntries.filter(e => e.status === 'pending').length} pendiente{fileEntries.filter(e => e.status === 'pending').length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    <Button
                      onClick={handleCancelAll}
                      variant="outline"
                      className="mt-2 gap-2 text-red-600 border-red-300 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" />
                      Cancelar validación
                    </Button>
                  </div>
                )}

                {/* Result state (single-file only) */}
                {validationResult && !overallValidating && (
                  <>
                    {/* Header con gradiente */}
                    <div
                      className={`-mx-6 -mt-6 mb-6 p-6 text-center ${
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

                    <div className="space-y-6">
                      {/* Ruta documental */}
                      <div className="flex justify-center gap-2">
                        <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300">
                          {selectedEje ? getEjeNombre(selectedEje) : '\u2014'}
                        </Badge>
                        <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300">
                          {selectedEstandarLabel || '\u2014'}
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
                                {found ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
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
                                <span className="mr-1">&bull;</span>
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
                            onClick={() => {
                              setValidationResult(null)
                              router.push("/dashboard")
                            }}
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
                          Cerrar
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </DialogContent>
            </Dialog>

            {/* Cancel Confirmation Dialog */}
            <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
              <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
                <DialogTitle>Cancelar validación</DialogTitle>
                <DialogDescription>
                  ¿Estás seguro de que deseas cancelar la validación en curso? Los documentos que no se hayan procesado quedarán pendientes.
                </DialogDescription>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCancelConfirmOpen(false)}>
                    No, continuar
                  </Button>
                  <Button variant="destructive" onClick={confirmCancel}>
                    Sí, cancelar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Multi-file Summary Dialog */}
            <Dialog open={validationSummary.open} onOpenChange={(open) => setValidationSummary(prev => ({ ...prev, open }))}>
              <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()}>
                <DialogTitle>Resumen de validación</DialogTitle>

                <div className="flex flex-col items-center gap-4 py-2">
                  <div className={`flex h-16 w-16 items-center justify-center rounded-full ${
                    validationSummary.rejected === 0 && validationSummary.errors === 0
                      ? 'bg-emerald-100'
                      : 'bg-amber-100'
                  }`}>
                    {validationSummary.rejected === 0 && validationSummary.errors === 0 ? (
                      <CheckCircle className="h-8 w-8 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-8 w-8 text-amber-600" />
                    )}
                  </div>

                  {/* Summary counts */}
                  <div className="w-full grid grid-cols-3 gap-3">
                    <div className="text-center p-3 rounded-lg bg-emerald-50 border border-emerald-100">
                      <p className="text-2xl font-bold text-emerald-600">{validationSummary.approved}</p>
                      <p className="text-xs text-emerald-700 mt-0.5">Aprobados</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-red-50 border border-red-100">
                      <p className="text-2xl font-bold text-red-600">{validationSummary.rejected}</p>
                      <p className="text-xs text-red-700 mt-0.5">Rechazados</p>
                    </div>
                    <div className="text-center p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <p className="text-2xl font-bold text-slate-600">{validationSummary.total}</p>
                      <p className="text-xs text-slate-500 mt-0.5">Total</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full flex">
                      {validationSummary.approved > 0 && (
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(validationSummary.approved / validationSummary.total) * 100}%` }} />
                      )}
                      {validationSummary.rejected > 0 && (
                        <div className="h-full bg-red-500 transition-all" style={{ width: `${(validationSummary.rejected / validationSummary.total) * 100}%` }} />
                      )}
                      {validationSummary.errors > 0 && (
                        <div className="h-full bg-amber-500 transition-all" style={{ width: `${(validationSummary.errors / validationSummary.total) * 100}%` }} />
                      )}
                    </div>
                  </div>

                  {/* Per-file details */}
                  {validationSummary.files.length > 0 && (
                    <div className="w-full space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Detalle por archivo</p>
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {validationSummary.files.map((file, idx) => (
                          <div key={idx} className={`flex items-start gap-3 p-3 rounded-lg border ${
                            file.status === 'approved' ? 'bg-emerald-50/50 border-emerald-100' :
                            file.status === 'rejected' ? 'bg-red-50/50 border-red-100' :
                            'bg-amber-50/50 border-amber-100'
                          }`}>
                            <div className="mt-0.5 shrink-0">
                              {file.status === 'approved' ? (
                                <CheckCircle className="h-4 w-4 text-emerald-500" />
                              ) : file.status === 'rejected' ? (
                                <X className="h-4 w-4 text-red-500" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-amber-500" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                              {file.reason && (
                                <p className={`text-xs mt-0.5 ${
                                  file.status === 'approved' ? 'text-emerald-600' :
                                  file.status === 'rejected' ? 'text-red-600' :
                                  'text-amber-600'
                                }`}>{file.reason}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setValidationSummary(prev => ({ ...prev, open: false }))}>
                    Cerrar
                  </Button>
                  {validationSummary.approved > 0 && (
                    <Button onClick={() => { setValidationSummary(prev => ({ ...prev, open: false })); router.push("/dashboard") }} className="bg-emerald-600 hover:bg-emerald-700 gap-2">
                      Ver Repositorio <ChevronRight className="h-4 w-4" />
                    </Button>
                  )}
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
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
                                  saveValidationHistory(updated, getUserKey(session))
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

        {currentTab === "calidad" && session?.permissions?.puede_dashboard_visual && (
          <div className="pt-4">
            <DashboardCalidadContent allowTeacher />
          </div>
        )}

        {/* GESTION TAB */}
        {currentTab === "gestion" && (
          <div className="space-y-6">
            {gestionError && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {gestionError}
                <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setGestionError("")}>×</Button>
              </div>
            )}

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Usuarios del Sistema</CardTitle>
                    <CardDescription>Administra usuarios, roles y permisos</CardDescription>
                  </div>
                  <Button onClick={() => setShowCreateUser(true)}>
                    <Plus className="mr-2 h-4 w-4" />Nuevo Usuario
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {gestionLoading ? (
                  <div className="flex items-center justify-center py-12 text-slate-500">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />Cargando usuarios...
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Usuario</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Rol</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead>Permisos</TableHead>
                          <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {gestionUsers.length === 0 ? (
                          <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500">No hay usuarios registrados</TableCell></TableRow>
                        ) : (
                          gestionUsers.map((u) => (
                            <TableRow key={u.id} className={!u.is_active ? "opacity-50" : ""}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <Avatar><AvatarFallback>{getInitials(u.nombre_completo)}</AvatarFallback></Avatar>
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">{u.nombre_completo}</div>
                                    {u.cedula && <div className="text-xs text-muted-foreground">CI: {u.cedula}</div>}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="text-sm">{u.email}</TableCell>
                              <TableCell><Badge className={ROL_BADGE_COLORS[u.rol]}>{ROL_LABELS[u.rol]}</Badge></TableCell>
                              <TableCell><Badge variant={u.is_active ? "default" : "destructive"}>{u.is_active ? "Activo" : "Inactivo"}</Badge></TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  {u.puede_validar && <Badge variant="outline" className="text-xs">Validar</Badge>}
                                  {u.puede_repositorio && <Badge variant="outline" className="text-xs">Repositorio</Badge>}
                                  {u.puede_dashboard_visual && <Badge variant="outline" className="text-xs">Dashboard</Badge>}
                                  {u.puede_gestionar_usuarios && <Badge variant="outline" className="text-xs">Gestión</Badge>}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                  <Button variant="ghost" size="sm" onClick={() => openEditGestionUser(u)} title="Editar"><Pencil className="h-4 w-4" /></Button>
                                  <Button variant="ghost" size="sm" onClick={() => handleToggleGestionUser(u)} title={u.is_active ? "Desactivar" : "Activar"}>
                                    {u.is_active ? <UserX className="h-4 w-4 text-red-500" /> : <UserCheck className="h-4 w-4 text-green-500" />}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                       </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {session?.rol === "administrador" && (
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <HardDrive className="h-5 w-5 text-slate-500" />
                  <CardTitle>Configuración de Almacenamiento</CardTitle>
                </div>
                <CardDescription>Ruta donde se almacenan los documentos aprobados del repositorio</CardDescription>
              </CardHeader>
              <CardContent>
                {configLoading ? (
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando configuración...
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium text-slate-700">Ruta de almacenamiento</Label>
                      <Input
                        value={storagePath}
                        onChange={(e) => setStoragePath(e.target.value)}
                        placeholder="media/repositorio"
                        className="mt-1.5 font-mono text-sm"
                      />
                      <p className="text-xs text-slate-400 mt-1.5">
                        Puede usar una ruta local absoluta o relativa al proyecto. Ej: <code className="bg-slate-100 px-1 rounded">/mnt/nas/compartido</code> o <code className="bg-slate-100 px-1 rounded">C:\Repositorio</code>
                      </p>
                    </div>
                    {configMessage && (
                      <div className={`text-sm px-3 py-2 rounded-lg ${
                        configMessage.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
                      }`}>
                        {configMessage.text}
                      </div>
                    )}
                    <Button onClick={handleSaveConfig} disabled={configSaving || !storagePath.trim()} className="bg-slate-900 hover:bg-slate-800 gap-2">
                      {configSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {configSaving ? "Guardando..." : "Guardar configuración"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            )}

          </div>
        )}
      </main>

    {/* Create User Dialog */}
    <Dialog open={showCreateUser} onOpenChange={(v) => { setShowCreateUser(v); if (!v) setCreateUserResult(null) }}>
      <DialogContent className="sm:max-w-lg">
        {createUserResult ? (
          <>
            <DialogHeader>
              <DialogTitle>Usuario Creado</DialogTitle>
              <DialogDescription>Guarda esta contraseña temporal. El usuario deberá cambiarla en su primer ingreso.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Nombre:</span> {createUserResult.user.nombre_completo}</div>
              <div><span className="font-medium">Email:</span> {createUserResult.user.email}</div>
              <div><span className="font-medium">Rol:</span> {ROL_LABELS[createUserResult.user.rol]}</div>
              <div className="rounded-lg bg-yellow-50 border border-yellow-200 p-3">
                <span className="font-medium text-yellow-800">Contraseña temporal:</span>{" "}
                <code className="text-yellow-900 font-mono">{createUserResult.password}</code>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={() => { setCreateUserResult(null); setShowCreateUser(false) }}>Cerrar</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Nuevo Usuario</DialogTitle>
              <DialogDescription>Completa los datos para crear un nuevo usuario.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Nombre *</Label><Input value={createUserForm.nombres} onChange={(e) => setCreateUserForm({ ...createUserForm, nombres: e.target.value })} /></div>
              <div><Label>Apellido *</Label><Input value={createUserForm.apellidos} onChange={(e) => setCreateUserForm({ ...createUserForm, apellidos: e.target.value })} /></div>
              <div className="col-span-2"><Label>Correo Institucional *</Label><Input type="email" value={createUserForm.correo_institucional} onChange={(e) => setCreateUserForm({ ...createUserForm, correo_institucional: e.target.value })} /></div>
              <div>
                <Label>Rol *</Label>
                <Select value={createUserForm.rol} onValueChange={(v) => setCreateUserForm({ ...createUserForm, rol: v as UserRole })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="asistente_calidad">Asistente de Calidad</SelectItem>
                    <SelectItem value="administrador">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Cédula *</Label><Input value={createUserForm.cedula} onChange={(e) => setCreateUserForm({ ...createUserForm, cedula: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateUser(false)}>Cancelar</Button>
              <Button onClick={handleCreateGestionUser} disabled={createUserLoading || !createUserForm.nombres.trim() || !createUserForm.apellidos.trim() || !createUserForm.correo_institucional.trim()}>
                {createUserLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Crear Usuario
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>

    {/* Edit User Dialog */}
    <Dialog open={!!editUser} onOpenChange={(v) => { if (!v) setEditUser(null) }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Usuario</DialogTitle>
          <DialogDescription>Modifica los datos, rol y permisos de {editUser?.nombre_completo}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Nombres</Label><Input value={editUserForm.nombres} onChange={(e) => setEditUserForm({ ...editUserForm, nombres: e.target.value })} /></div>
          <div><Label>Apellidos</Label><Input value={editUserForm.apellidos} onChange={(e) => setEditUserForm({ ...editUserForm, apellidos: e.target.value })} /></div>
          <div className="col-span-2"><Label>Correo Institucional</Label><Input type="email" value={editUserForm.correo_institucional} onChange={(e) => setEditUserForm({ ...editUserForm, correo_institucional: e.target.value })} /></div>
          <div>
            <Label>Rol</Label>
            <Select value={editUserForm.rol} onValueChange={(v) => setEditUserForm({ ...editUserForm, rol: v as UserRole })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="personal">Personal</SelectItem>
                <SelectItem value="asistente_calidad">Asistente de Calidad</SelectItem>
                <SelectItem value="administrador">Administrador</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Cédula</Label><Input value={editUserForm.cedula} onChange={(e) => setEditUserForm({ ...editUserForm, cedula: e.target.value })} /></div>
        </div>
        <div className="mt-2 space-y-3">
          <Label>Permisos</Label>
          <div className="grid grid-cols-2 gap-2">
            {([["puede_validar", "Puede Validar"], ["puede_repositorio", "Puede Repositorio"], ["puede_dashboard_visual", "Puede Dashboard Visual"], ["puede_gestionar_usuarios", "Puede Gestionar Usuarios"]] as const).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between rounded-lg border p-2">
                <span className="text-sm">{label}</span>
                <Switch checked={editUserForm[key]} onCheckedChange={(v) => setEditUserForm({ ...editUserForm, [key]: v })} />
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditUser(null)}>Cancelar</Button>
          <Button onClick={handleEditGestionUser} disabled={!editUserForm.nombres.trim() || !editUserForm.apellidos.trim()}>
            Guardar Cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Change Password Dialog */}
    <Dialog open={showChangePassword} onOpenChange={setShowChangePassword}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cambiar Contraseña</DialogTitle>
          <DialogDescription>Ingresa tu contraseña actual y la nueva contraseña.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><Label>Contraseña actual</Label><Input type="password" value={changePasswordForm.current_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, current_password: e.target.value })} /></div>
          <div><Label>Nueva contraseña</Label><Input type="password" value={changePasswordForm.new_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, new_password: e.target.value })} /></div>
          <div><Label>Confirmar nueva contraseña</Label><Input type="password" value={changePasswordForm.confirm_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, confirm_password: e.target.value })} /></div>
        </div>
        {changePasswordError && <p className="text-sm text-red-600">{changePasswordError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowChangePassword(false)}>Cancelar</Button>
          <Button onClick={handleChangePassword} disabled={changePasswordLoading || !changePasswordForm.current_password || !changePasswordForm.new_password}>
            {changePasswordLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Actualizar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Confirmation Modal */}
    <Dialog open={confirmModal.open} onOpenChange={(v) => { if (!v && !confirmModal.loading) setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false }) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {confirmModal.variant === "danger" ? <AlertTriangle className="h-5 w-5 text-red-600" /> : confirmModal.variant === "warning" ? <AlertTriangle className="h-5 w-5 text-amber-600" /> : <AlertCircle className="h-5 w-5 text-blue-600" />}
            {confirmModal.title}
          </DialogTitle>
          <DialogDescription>{confirmModal.message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setConfirmModal({ open: false, title: "", message: "", onConfirm: null, loading: false })} disabled={confirmModal.loading}>Cancelar</Button>
          <Button
            variant={confirmModal.variant === "danger" ? "destructive" : "default"}
            disabled={confirmModal.loading}
            onClick={() => confirmModal.onConfirm?.()}
          >
            {confirmModal.loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Feedback Modal (Success/Error) */}
    <Dialog open={feedbackModal.open} onOpenChange={(v) => setFeedbackModal(prev => ({ ...prev, open: v }))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {feedbackModal.type === "success" ? <CheckCircle className="h-5 w-5 text-green-600" /> : <AlertTriangle className="h-5 w-5 text-red-600" />}
            {feedbackModal.title}
          </DialogTitle>
          <DialogDescription>{feedbackModal.message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => setFeedbackModal({ open: false, title: "", message: "", type: "success" })}>Aceptar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    </main>
    </ProtectedRoute>
  )
}
