"use client"

import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ChevronDown, CheckCircle2, CircleAlert, FileText, LogOut, Upload, UserPlus, LogIn, Search, Eye, EyeOff } from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { changePassword, generateFormatPdf, loginUser, registerUser, uploadScannedPppPdf } from "@/lib/api"
import type { AuthLoginPayload, AuthRegisterPayload, GenerateFormatPayload, PppReviewState } from "@/lib/types"

const institutionalStudentEmailPattern = /^e\d+@live\.uleam\.edu\.ec$/i
const institutionalReviewerEmailPattern = /^[a-záéíóúüñ.\-]+@uleam\.edu\.ec$/i
const namePattern = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\-\s]+$/

const registerSchema = z.object({
  nombres: z.string().min(2, "Los nombres son obligatorios").regex(namePattern, "Los nombres no pueden contener números"),
  apellidos: z.string().min(2, "Los apellidos son obligatorios").regex(namePattern, "Los apellidos no pueden contener números"),
  correo_institucional: z.string().regex(institutionalStudentEmailPattern, "Debe usar el formato e<cedula>@live.uleam.edu.ec"),
})

const loginSchema = z.object({
  correo_institucional: z
    .string()
    .regex(
      new RegExp(`${institutionalStudentEmailPattern.source}|${institutionalReviewerEmailPattern.source}`, "i"),
      "Debe usar un correo institucional ULEAM válido",
    ),
  password: z.string().min(1, "La contraseña es obligatoria"),
})

type RegisterFormValues = z.infer<typeof registerSchema>
type LoginFormValues = z.infer<typeof loginSchema>

type AuthNotice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
}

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

type FormatoFormState = {
  carrera: "TI" | "SOFT" | "AGRONE" | "AGROPE"
  semestre: number
  tipo_practicas: "PPP1" | "PPP2"
  celular: string
  correo_personal: string
}

type FormatoItem = {
  key: "practicas" | "vinculacion" | "investigacion" | "rubrica"
  nombre: string
  descripcion: string
}

type PppUploadHistoryStatus = PppReviewState | "generado"

type PppDocumentRegistryItem = {
  id: string
  codigoDocumento: string
  fileName: string
  createdAt: string
  status: PppUploadHistoryStatus
  reason: string
  details?: Record<string, string>
  uploadedAt?: string
  lastUpdatedAt: string
}

type PppUploadHistoryItem = {
  id: string
  createdAt: string
  fileName: string
  codigoDocumento: string
  status: PppUploadHistoryStatus
  reason: string
  details?: Record<string, string>
}

type ScreenType = "auth" | "rol-selection" | "dashboard" | "generar" | "subir"

const defaultRegisterValues: RegisterFormValues = {
  nombres: "",
  apellidos: "",
  correo_institucional: "",
}

const defaultLoginValues: LoginFormValues = {
  correo_institucional: "",
  password: "",
}

const formatosDisponibles: FormatoItem[] = [
  {
    key: "practicas",
    nombre: "Solicitud de practicas pre profesionales",
    descripcion: "Formato de solicitud para practicas pre profesionales.",
  },
  {
    key: "vinculacion",
    nombre: "Solicitud de vinculacion",
    descripcion: "Formato de solicitud para vinculacion con la sociedad.",
  },
  {
    key: "investigacion",
    nombre: "Solicitud de investigacion",
    descripcion: "Formato de solicitud para actividades de investigacion.",
  },
  {
    key: "rubrica",
    nombre: "Rubrica del silabo",
    descripcion: "Formato de rubrica para revision del silabo.",
  },
]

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

function extractCedulaFromEmail(email: string): string {
  const match = (email || "").toLowerCase().match(/^e(\d+)@live\.uleam\.edu\.ec$/)
  return match?.[1] || ""
}

function isStudentEmail(email: string): boolean {
  return institutionalStudentEmailPattern.test(email)
}

function getStorageScopeIdentifier(sessionEmail?: string | null): string {
  return (sessionEmail || "anonymous").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")
}

function getGeneratedCodeStorageKey(sessionEmail?: string | null): string {
  return `uleam-last-generated-ppp-code-${getStorageScopeIdentifier(sessionEmail)}`
}

function getPppRegistryStorageKey(sessionEmail: string | undefined | null): string {
  return `uleam-ppp-registry-${getStorageScopeIdentifier(sessionEmail)}`
}

function loadPppDocumentRegistry(sessionEmail: string | undefined | null): PppDocumentRegistryItem[] {
  if (typeof window === "undefined") return []
  const raw = window.localStorage.getItem(getPppRegistryStorageKey(sessionEmail))
  if (!raw) return []
  try {
    return JSON.parse(raw) as PppDocumentRegistryItem[]
  } catch {
    return []
  }
}

function savePppDocumentRegistry(sessionEmail: string | undefined | null, registry: PppDocumentRegistryItem[]): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(getPppRegistryStorageKey(sessionEmail), JSON.stringify(registry))
}

function getStoredGeneratedCodigoDocumento(sessionEmail?: string | null): string | null {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(getGeneratedCodeStorageKey(sessionEmail))
}

function saveStoredGeneratedCodigoDocumento(sessionEmail: string | undefined | null, codigoDocumento: string | null): void {
  if (typeof window === "undefined") return
  const storageKey = getGeneratedCodeStorageKey(sessionEmail)
  if (codigoDocumento) {
    window.localStorage.setItem(storageKey, codigoDocumento)
    return
  }
  window.localStorage.removeItem(storageKey)
}

function upsertPppDocumentRegistryItem(
  sessionEmail: string | undefined | null,
  item: PppDocumentRegistryItem,
): PppDocumentRegistryItem[] {
  const currentRegistry = loadPppDocumentRegistry(sessionEmail)
  const nextRegistry = currentRegistry.some((entry) => entry.codigoDocumento === item.codigoDocumento)
    ? currentRegistry.map((entry) => (entry.codigoDocumento === item.codigoDocumento ? { ...entry, ...item } : entry))
    : [item, ...currentRegistry]
  savePppDocumentRegistry(sessionEmail, nextRegistry)
  return nextRegistry
}

export default function HomePage() {
  const router = useRouter()
  const [currentScreen, setCurrentScreen] = useState<ScreenType>("auth")
  const [isAuthTab, setIsAuthTab] = useState<"register" | "login">("login")
  const [notice, setNotice] = useState<AuthNotice | null>(null)
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showChangeModal, setShowChangeModal] = useState(false)
  const [showRolSelectionModal, setShowRolSelectionModal] = useState(false)
  const [selectingRol, setSelectingRol] = useState(false)

  const [selectedFormato, setSelectedFormato] = useState<FormatoItem["key"] | null>(null)
  const [formatoForm, setFormatoForm] = useState<FormatoFormState>({
    carrera: "TI",
    semestre: 1,
    tipo_practicas: "PPP1",
    celular: "",
    correo_personal: "",
  })
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [generatedCodigoDocumento, setGeneratedCodigoDocumento] = useState<string | null>(null)

  const [uploadingPdf, setUploadingPdf] = useState(false)
  const [generatedPppStatus, setGeneratedPppStatus] = useState<PppReviewState | null>(null)
  const [lastPppReview, setLastPppReview] = useState<{ reason: string; details?: Record<string, string> } | null>(null)
  const [pppUploadHistory, setPppUploadHistory] = useState<PppDocumentRegistryItem[]>([])
  const [downloadPopup, setDownloadPopup] = useState<{ fileName: string; codigoDocumento: string } | null>(null)
  const [historyDetailItem, setHistoryDetailItem] = useState<PppDocumentRegistryItem | null>(null)
  const [searchFormato, setSearchFormato] = useState("")
  const scannedPdfInputRef = useRef<HTMLInputElement>(null)

  const [newPasswordInput, setNewPasswordInput] = useState("")
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("")
  const [changingPassword, setChangingPassword] = useState(false)

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: defaultRegisterValues,
    mode: "onChange",
  })

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: defaultLoginValues,
    mode: "onChange",
  })

  useEffect(() => {
    const stored = getStoredSession()
    if (stored) {
      setSession(stored)
      if (stored.institucionalRole === "docente") {
        router.replace("/institucional")
      } else if (stored.isStaff || stored.isSuperuser) {
        router.replace("/reviewer")
      } else {
        setCurrentScreen("dashboard")
      }
    }
  }, [router])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!downloadPopup) return
    const timer = window.setTimeout(() => setDownloadPopup(null), 2200)
    return () => window.clearTimeout(timer)
  }, [downloadPopup])

  useEffect(() => {
    if (!session?.email) return
    const storedCodigo = getStoredGeneratedCodigoDocumento(session.email)
    if (storedCodigo) {
      setGeneratedCodigoDocumento(storedCodigo)
    }
    setPppUploadHistory(loadPppDocumentRegistry(session.email))
  }, [session?.email])

  const handleRegister = async (values: RegisterFormValues) => {
    try {
      const payload: AuthRegisterPayload = {
        nombres: values.nombres.trim(),
        apellidos: values.apellidos.trim(),
        correo_institucional: values.correo_institucional.trim().toLowerCase(),
      }
      const response = await registerUser(payload)
      loginForm.setValue("correo_institucional", response.correo_institucional)
      setIsAuthTab("login")
      setNotice({
        kind: "success",
        title: "Registro completado",
        description: "Ya puedes iniciar sesión con la contraseña temporal.",
      })
      registerForm.reset(defaultRegisterValues)
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo registrar",
        description: error instanceof Error ? error.message : "Error inesperado.",
      })
    }
  }

  const handleLogin = async (values: LoginFormValues) => {
    try {
      const payload: AuthLoginPayload = {
        correo_institucional: values.correo_institucional.trim().toLowerCase(),
        password: values.password,
      }
      const response = await loginUser(payload)
      
      const backendRole = response.usuario.role || response.usuario.user_role || ""
      // Detectar rol institucional desde backend con fallback compatible
      let userRole: "student" | "teacher" | "calidad" = "student"
      const userType = response.usuario.user_type || "DESCONOCIDO"
      if (backendRole === "calidad") {
        userRole = "calidad"
      } else if (backendRole === "docente" || userType === "DOCENTE") {
        userRole = "teacher"
      } else if (backendRole === "estudiante" || userType === "ESTUDIANTE") {
        userRole = "student"
      }
      
      const nextSession: SessionState = {
        accessToken: response.tokens.access,
        access: response.tokens.access,
        refreshToken: response.tokens.refresh,
        username: response.usuario.username,
        email: response.usuario.email,
        nombreCompleto: response.usuario.nombre_completo,
        cedula: response.usuario.cedula || extractCedulaFromEmail(response.usuario.email),
        mustChangePassword: response.must_change_password,
        isStaff: response.usuario.is_staff,
        isSuperuser: response.usuario.is_superuser,
        userType: userType,
        userRole: userRole,
        role: userRole,
      }
      setSession(nextSession)
      if (typeof window !== "undefined") {
        window.localStorage.setItem("uleam-session", JSON.stringify(nextSession))
      }
      
      // Redireccionar según el tipo de usuario
      if (response.usuario.is_staff || response.usuario.is_superuser) {
        router.replace("/reviewer")
      } else if (userRole === "calidad") {
        router.replace("/dashboard-calidad")
      } else if (userRole === "teacher") {
        router.replace("/teacher-dashboard")
      } else {
        // Estudiante - dashboard actual
        setCurrentScreen("dashboard")
      }
      
      setNotice({
        kind: response.must_change_password ? "warning" : "success",
        title: response.must_change_password ? "Cambia tu contraseña" : "Sesión iniciada",
        description: response.must_change_password
          ? "Cambia la contraseña temporal en el perfil."
          : "Bienvenido al sistema.",
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo iniciar sesión",
        description: error instanceof Error ? error.message : "Credenciales inválidas.",
      })
    }
  }

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession(null)
    setGeneratedCodigoDocumento(null)
    setPppUploadHistory([])
    setCurrentScreen("auth")
    setIsAuthTab("login")
    loginForm.reset(defaultLoginValues)
    setShowProfileMenu(false)
    setNotice({
      kind: "info",
      title: "Sesión cerrada",
      description: "Hasta pronto.",
    })
  }

  const handleChangePassword = async () => {
    if (!session?.accessToken) return
    setShowChangeModal(true)
  }

  const handleRolSelection = async (rol: "revisor" | "docente") => {
    if (!session) return
    setSelectingRol(true)
    try {
      const updatedSession: SessionState = {
        ...session,
        institucionalRole: rol,
      }
      setSession(updatedSession)
      if (typeof window !== "undefined") {
        window.localStorage.setItem("uleam-session", JSON.stringify(updatedSession))
      }

      setShowRolSelectionModal(false)

      if (rol === "revisor") {
        router.replace("/reviewer")
      } else {
        setCurrentScreen("dashboard")
        setNotice({
          kind: "success",
          title: "Módulo institucional",
          description: "Accediendo al panel de validación de documentos.",
        })
      }
    } finally {
      setSelectingRol(false)
    }
  }

  const submitChangePassword = async () => {
    if (!session?.accessToken) return
    if (!newPasswordInput || !confirmPasswordInput) {
      setNotice({ kind: "error", title: "Campos vacíos", description: "Ingresa y confirma la nueva contraseña." })
      return
    }
    if (newPasswordInput.length < 8) {
      setNotice({ kind: "error", title: "Contraseña débil", description: "Mínimo 8 caracteres." })
      return
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setNotice({ kind: "error", title: "No coinciden", description: "Las contraseñas no coinciden." })
      return
    }

    try {
      setChangingPassword(true)
      await changePassword(
        {
          current_password: loginForm.getValues("password"),
          new_password: newPasswordInput,
          confirm_password: confirmPasswordInput,
        },
        session.accessToken,
      )
      const updatedSession = { ...session, mustChangePassword: false }
      setSession(updatedSession)
      window.localStorage.setItem("uleam-session", JSON.stringify(updatedSession))
      setNotice({ kind: "success", title: "Contraseña actualizada", description: "Se cambió correctamente." })
      setShowChangeModal(false)
      setNewPasswordInput("")
      setConfirmPasswordInput("")
    } catch (error) {
      setNotice({ kind: "error", title: "No se pudo cambiar", description: error instanceof Error ? error.message : "Intenta de nuevo." })
    } finally {
      setChangingPassword(false)
    }
  }

  const handleGenerateSelectedFormat = async () => {
    if (!session?.accessToken || !selectedFormato) return

    try {
      setGeneratingPdf(true)
      const payload: GenerateFormatPayload = {
        formato: selectedFormato,
        carrera: formatoForm.carrera,
        semestre: formatoForm.semestre,
        tipo_practicas: selectedFormato === "practicas" ? formatoForm.tipo_practicas : undefined,
        celular: formatoForm.celular.trim(),
        correo_personal: formatoForm.correo_personal.trim().toLowerCase(),
      }

      const result = await generateFormatPdf(payload, session.accessToken)
      const url = window.URL.createObjectURL(result.blob)
      const link = document.createElement("a")
      const fecha = new Date().toISOString().slice(0, 10)
      const generatedFileName = `${selectedFormato}-${session.cedula || "usuario"}-${fecha}.pdf`
      const codigoDocumentoGenerado = result.codigoDocumento
      if (!codigoDocumentoGenerado) {
        throw new Error("No se pudo obtener el código del documento generado.")
      }
      link.href = url
      link.download = generatedFileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setDownloadPopup({
        fileName: generatedFileName,
        codigoDocumento: codigoDocumentoGenerado,
      })

      setGeneratedCodigoDocumento(codigoDocumentoGenerado)
      saveStoredGeneratedCodigoDocumento(session.email, codigoDocumentoGenerado)
      setGeneratedPppStatus("pendiente")
      setLastPppReview(null)

      if (codigoDocumentoGenerado) {
        const generatedHistoryItem: PppDocumentRegistryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          fileName: `${selectedFormato}-${session.cedula || "usuario"}-${fecha}.pdf`,
          codigoDocumento: codigoDocumentoGenerado,
          status: "generado",
          reason: "PDF generado, pendiente de subida",
          lastUpdatedAt: new Date().toISOString(),
        }
        setPppUploadHistory(upsertPppDocumentRegistryItem(session.email, generatedHistoryItem))
      }

      setNotice({
        kind: "success",
        title: "PDF generado",
        description: `Código: ${codigoDocumentoGenerado}`,
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo generar el PDF",
        description: error instanceof Error ? error.message : "Intenta de nuevo.",
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

  const handleChooseScannedPdf = () => {
    if (!generatedCodigoDocumento || uploadingPdf) return
    scannedPdfInputRef.current?.click()
  }

  const handleClearHistory = () => {
    if (!session?.email) return
    savePppDocumentRegistry(session.email, [])
    setPppUploadHistory([])
    setNotice({
      kind: "info",
      title: "Historial limpiado",
      description: "Se eliminaron los registros visibles del historial.",
    })
  }

  const handleOpenHistoryDetails = (item: PppDocumentRegistryItem) => {
    setHistoryDetailItem(item)
  }

  const handleCancelHistoryItem = (item: PppDocumentRegistryItem) => {
    if (!session?.email || item.status !== "en_revision") return

    const updatedItem: PppDocumentRegistryItem = {
      ...item,
      status: "generado",
      reason: "Solicitud cancelada. Puedes subir el PDF nuevamente.",
      details: undefined,
      uploadedAt: undefined,
      lastUpdatedAt: new Date().toISOString(),
    }

    setPppUploadHistory(upsertPppDocumentRegistryItem(session.email, updatedItem))
    if (generatedCodigoDocumento === item.codigoDocumento) {
      setGeneratedPppStatus(null)
      setLastPppReview(null)
    }
    setNotice({
      kind: "warning",
      title: "Solicitud cancelada",
      description: "El documento volvió a estado generado y puede subirse otra vez.",
    })
  }

  const handleScannedPdfSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file || !generatedCodigoDocumento || !session?.accessToken) return

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setNotice({
        kind: "error",
        title: "Formato inválido",
        description: "Solo se aceptan archivos PDF.",
      })
      return
    }

    try {
      setUploadingPdf(true)
      const response = await uploadScannedPppPdf(file, generatedCodigoDocumento, session.accessToken)
      const normalizedStatus: PppReviewState = response.estado === "en_revision" ? "en_revision" : response.estado === "aprobado" ? "aprobado" : response.estado.startsWith("rechazado") ? "rechazado" : "pendiente"
      setGeneratedPppStatus(normalizedStatus)
      setLastPppReview({ reason: response.reason || response.message, details: response.details })
      const uploadedItem: PppDocumentRegistryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        fileName: file.name,
        codigoDocumento: generatedCodigoDocumento,
        status: normalizedStatus,
        reason: response.reason || response.message,
        details: response.details,
        uploadedAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
      }
      setPppUploadHistory(upsertPppDocumentRegistryItem(session.email, uploadedItem))
      setNotice({
        kind: normalizedStatus === "rechazado" ? "error" : "success",
        title: normalizedStatus === "rechazado" ? "PDF rechazado" : "PDF recibido",
        description: response.reason || response.message,
      })
    } catch (error) {
      setGeneratedPppStatus("rechazado")
      const reason = error instanceof Error ? error.message : "No se pudo subir el PDF"
      setLastPppReview({ reason })
      const rejectedItem: PppUploadHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        fileName: file.name,
        codigoDocumento: generatedCodigoDocumento,
        status: "rechazado",
        reason,
      }
      setPppUploadHistory(
        upsertPppDocumentRegistryItem(session.email, {
          ...rejectedItem,
          uploadedAt: new Date().toISOString(),
          lastUpdatedAt: new Date().toISOString(),
        }),
      )
      setNotice({
        kind: "error",
        title: "No se pudo subir el PDF",
        description: error instanceof Error ? error.message : "Intenta de nuevo.",
      })
    } finally {
      setUploadingPdf(false)
    }
  }

  const pppStatusLabel: Record<PppReviewState, string> = {
    pendiente: "PENDIENTE",
    en_revision: "EN REVISIÓN",
    aprobado: "APROBADO",
    rechazado: "RECHAZADO",
  }

  const pppStatusClassName: Record<PppReviewState, string> = {
    pendiente: "bg-yellow-100 text-yellow-800",
    en_revision: "bg-blue-100 text-blue-800",
    aprobado: "bg-green-100 text-green-800",
    rechazado: "bg-red-100 text-red-800",
  }

  const pppHistoryStatusLabel: Record<PppUploadHistoryStatus, string> = {
    generado: "GENERADO",
    pendiente: "PENDIENTE",
    en_revision: "EN REVISIÓN",
    aprobado: "APROBADO",
    rechazado: "RECHAZADO",
  }

  const pppHistoryStatusClassName: Record<PppUploadHistoryStatus, string> = {
    generado: "bg-slate-100 text-slate-700",
    pendiente: "bg-yellow-100 text-yellow-800",
    en_revision: "bg-blue-100 text-blue-800",
    aprobado: "bg-green-100 text-green-800",
    rechazado: "bg-red-100 text-red-800",
  }

  const canViewHistoryDetails = (item: PppDocumentRegistryItem) => item.status !== "generado"

  const canCancelHistoryItem = (item: PppDocumentRegistryItem) => item.status === "en_revision"

  const Header = () => (
    <header className="border-b border-blue-900 bg-slate-950 shadow-sm">
      <div className="mx-2 flex items-center justify-between px-0 py-4">
        <button
          onClick={() => {
            setCurrentScreen("dashboard")
            setSelectedFormato(null)
            setSearchFormato("")
          }}
          className="flex items-center gap-3 text-xl font-bold text-white hover:text-sky-100"
        >
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg bg-transparent p-1.5">
            <Image
              src="/uleam-eloy.png"
              alt="ULEAM"
              width={80}
              height={80}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          <span className="hidden sm:inline">Formatos ULEAM</span>
        </button>

        <div className="flex items-center gap-4">
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/15"
            >
              <div className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold text-white">
                {session?.nombreCompleto.charAt(0).toUpperCase()}
              </div>
              <span className="hidden max-w-[150px] truncate sm:inline">{session?.nombreCompleto}</span>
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
                    handleChangePassword()
                    setShowProfileMenu(false)
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  Cambiar contraseña
                </button>
                <Separator className="my-1" />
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
  )

  if (currentScreen === "auth") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-8">
        <div className="w-full max-w-md">
          <Card className="border-slate-200 bg-white shadow-lg">
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="rounded-lg bg-slate-900 p-3 text-white">
                  <FileText className="h-8 w-8" />
                </div>
              </div>
              <CardTitle className="text-3xl">Formatos ULEAM</CardTitle>
              <CardDescription>Gestión de solicitudes y documentos</CardDescription>
            </CardHeader>

            <CardContent>
              {isAuthTab === "login" ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login_correo">Correo institucional</Label>
                    <Input
                      id="login_correo"
                      autoComplete="off"
                      placeholder="e1234567890@live.uleam.edu.ec"
                      {...loginForm.register("correo_institucional")}
                    />
                    {loginForm.formState.errors.correo_institucional && (
                      <p className="text-xs text-red-600">{loginForm.formState.errors.correo_institucional.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Contraseña</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Ingresa tu contraseña"
                        {...loginForm.register("password")}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            loginForm.handleSubmit(handleLogin)()
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-xs text-red-600">{loginForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <Button type="button" onClick={loginForm.handleSubmit(handleLogin)} className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
                    <LogIn className="h-4 w-4" />
                    Iniciar sesión
                  </Button>

                  <button
                    type="button"
                    onClick={() => setIsAuthTab("register")}
                    className="w-full text-sm text-slate-600 hover:text-slate-900 underline"
                  >
                    ¿No tienes cuenta? Regístrate aquí
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="nombres">Nombres</Label>
                      <Input
                        id="nombres"
                        autoComplete="off"
                        placeholder="Juan Carlos"
                        {...registerForm.register("nombres")}
                      />
                      {registerForm.formState.errors.nombres && (
                        <p className="text-xs text-red-600">{registerForm.formState.errors.nombres.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="apellidos">Apellidos</Label>
                      <Input
                        id="apellidos"
                        autoComplete="off"
                        placeholder="González López"
                        {...registerForm.register("apellidos")}
                      />
                      {registerForm.formState.errors.apellidos && (
                        <p className="text-xs text-red-600">{registerForm.formState.errors.apellidos.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="correo_institucional">Correo institucional</Label>
                    <Input
                      id="correo_institucional"
                      autoComplete="off"
                      placeholder="e1234567890@live.uleam.edu.ec"
                      {...registerForm.register("correo_institucional")}
                    />
                    {registerForm.formState.errors.correo_institucional && (
                      <p className="text-xs text-red-600">{registerForm.formState.errors.correo_institucional.message}</p>
                    )}
                  </div>

                  <Button type="button" onClick={registerForm.handleSubmit(handleRegister)} className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
                    <UserPlus className="h-4 w-4" />
                    Registrarse
                  </Button>

                  <button
                    type="button"
                    onClick={() => setIsAuthTab("login")}
                    className="w-full text-sm text-slate-600 hover:text-slate-900 underline"
                  >
                    ¿Ya tienes cuenta? Inicia sesión
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {notice && (
          <div className="fixed right-4 top-4 z-50 w-full max-w-sm">
            <div
              className={
                notice.kind === "error"
                  ? "rounded-lg border border-red-300 bg-red-50 p-3 shadow-sm"
                  : notice.kind === "warning"
                    ? "rounded-lg border border-amber-300 bg-amber-50 p-3 shadow-sm"
                    : "rounded-lg border border-emerald-300 bg-emerald-50 p-3 shadow-sm"
              }
            >
              <div className="flex items-start gap-2">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-xs text-slate-600">{notice.description}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    )
  }

  if (currentScreen === "dashboard") {
    return (
      <main className="min-h-screen bg-slate-50">
        <Header />

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">Panel de estudiante</h1>
            <p className="mt-2 text-slate-600">Elige qué deseas hacer con tus formatos</p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 mb-8">
            <Card
              className="cursor-pointer border-2 border-slate-200 hover:border-slate-900 hover:shadow-md transition-all"
              onClick={() => {
                setCurrentScreen("generar")
                setSelectedFormato(null)
                setSearchFormato("")
              }}
            >
              <CardContent className="pt-6">
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="rounded-lg bg-blue-100 p-4 text-blue-600">
                    <FileText className="h-8 w-8" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Generar PDF</h2>
                    <p className="mt-1 text-sm text-slate-600">Crea nuevos formatos con tus datos</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card
              className="cursor-pointer border-2 border-slate-200 hover:border-slate-900 hover:shadow-md transition-all"
              onClick={() => {
                setCurrentScreen("subir")
                setGeneratedPppStatus(null)
              }}
            >
              <CardContent className="pt-6">
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="rounded-lg bg-green-100 p-4 text-green-600">
                    <Upload className="h-8 w-8" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Subir PDF</h2>
                    <p className="mt-1 text-sm text-slate-600">Sube PDFs escaneados para revisión</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {notice && (
          <div className="fixed right-4 top-4 z-50 w-full max-w-sm">
            <div
              className={
                notice.kind === "error"
                  ? "rounded-lg border border-red-300 bg-red-50 p-3 shadow-sm"
                  : notice.kind === "warning"
                    ? "rounded-lg border border-amber-300 bg-amber-50 p-3 shadow-sm"
                    : "rounded-lg border border-emerald-300 bg-emerald-50 p-3 shadow-sm"
              }
            >
              <div className="flex items-start gap-2">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-xs text-slate-600">{notice.description}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    )
  }

  if (currentScreen === "generar") {
    const filteredFormatos = formatosDisponibles.filter((f) =>
      f.nombre.toLowerCase().includes(searchFormato.toLowerCase())
    )

    return (
      <main className="min-h-screen bg-slate-50">
        <Header />

        <div className="mx-5 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">Generar PDF</h1>
            <p className="mt-2 text-slate-600">Selecciona un formato y completa los datos</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Seleccionar formato</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Buscar formato..."
                    className="pl-10"
                    value={searchFormato}
                    onChange={(e) => setSearchFormato(e.target.value)}
                  />
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {filteredFormatos.map((formato) => (
                    <button
                      key={formato.key}
                      onClick={() => setSelectedFormato(formato.key)}
                      className={`w-full p-4 rounded-lg border-2 text-left transition-all ${
                        selectedFormato === formato.key
                          ? "border-slate-900 bg-slate-50"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{formato.nombre}</p>
                      <p className="text-sm text-slate-600 mt-1">{formato.descripcion}</p>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {selectedFormato && (
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Datos del formato</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Nombre</Label>
                    <Input value={session?.nombreCompleto} disabled />
                  </div>

                  <div className="space-y-2">
                    <Label>Cédula</Label>
                    <Input value={session?.cedula || extractCedulaFromEmail(session?.email || "")} disabled />
                  </div>

                  <div className="space-y-2">
                    <Label>Carrera</Label>
                    <select
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                      value={formatoForm.carrera}
                      onChange={(e) =>
                        setFormatoForm((prev) => ({ ...prev, carrera: e.target.value as FormatoFormState["carrera"] }))
                      }
                    >
                      <option value="TI">Tecnología de la Información</option>
                      <option value="SOFT">Ingeniería en Software</option>
                      <option value="AGRONE">Agronegocios</option>
                      <option value="AGROPE">Ingeniería Agropecuaria</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label>Semestre</Label>
                    <select
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                      value={formatoForm.semestre}
                      onChange={(e) =>
                        setFormatoForm((prev) => ({ ...prev, semestre: Number(e.target.value) }))
                      }
                    >
                      {Array.from({ length: 9 }, (_, i) => i + 1).map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedFormato === "practicas" && (
                    <div className="space-y-2">
                      <Label>Tipo de prácticas</Label>
                      <select
                        className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                        value={formatoForm.tipo_practicas}
                        onChange={(e) =>
                          setFormatoForm((prev) => ({
                            ...prev,
                            tipo_practicas: e.target.value as "PPP1" | "PPP2",
                          }))
                        }
                      >
                        <option value="PPP1">PPP 1</option>
                        <option value="PPP2">PPP 2</option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Celular (opcional)</Label>
                    <Input
                      placeholder="0999999999"
                      value={formatoForm.celular}
                      onChange={(e) =>
                        setFormatoForm((prev) => ({ ...prev, celular: e.target.value }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Correo personal (opcional)</Label>
                    <Input
                      type="email"
                      placeholder="correo@gmail.com"
                      value={formatoForm.correo_personal}
                      onChange={(e) =>
                        setFormatoForm((prev) => ({ ...prev, correo_personal: e.target.value }))
                      }
                    />
                  </div>

                  <Button
                    onClick={handleGenerateSelectedFormat}
                    disabled={generatingPdf}
                    className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
                  >
                    <FileText className="h-4 w-4" />
                    {generatingPdf ? "Generando..." : "Generar PDF"}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>

        </div>

        {downloadPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4">
            <Card className="w-full max-w-md border-emerald-200 bg-emerald-50 shadow-2xl">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-emerald-900">PDF descargándose</p>
                    <p className="mt-1 text-sm text-emerald-800">Código: {downloadPopup.codigoDocumento}</p>
                    <p className="mt-2 text-sm text-emerald-700">{downloadPopup.fileName}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {notice && (
          <div className="fixed right-4 top-4 z-50 w-full max-w-sm">
            <div
              className={
                notice.kind === "error"
                  ? "rounded-lg border border-red-300 bg-red-50 p-3 shadow-sm"
                  : notice.kind === "warning"
                    ? "rounded-lg border border-amber-300 bg-amber-50 p-3 shadow-sm"
                    : "rounded-lg border border-emerald-300 bg-emerald-50 p-3 shadow-sm"
              }
            >
              <div className="flex items-start gap-2">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-xs text-slate-600">{notice.description}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    )
  }

  if (currentScreen === "subir") {
    return (
      <main className="min-h-screen bg-slate-50">
        <Header />

        <div className="mx-5 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">Subir PDF</h1>
            <p className="mt-2 text-slate-600">Carga tu documento escaneado para revisión</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Cargar documento</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="rounded-lg border-2 border-dashed border-slate-300 p-8 text-center">
                  <Upload className="h-12 w-12 text-slate-400 mx-auto mb-3" />
                  <p className="font-semibold text-slate-900 mb-1">Selecciona un PDF</p>
                  <p className="text-sm text-slate-600 mb-4">Mínimo 300 ppp si es escaneado</p>

                  <Button
                    onClick={handleChooseScannedPdf}
                    disabled={!generatedCodigoDocumento || uploadingPdf}
                    className="gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    {uploadingPdf ? "Subiendo..." : "Seleccionar archivo"}
                  </Button>

                  <input
                    ref={scannedPdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={handleScannedPdfSelected}
                  />

                  {!generatedCodigoDocumento && (
                    <p className="text-xs text-amber-700 mt-4 bg-amber-50 p-3 rounded">
                      Debes generar un PDF primero en la sección "Generar PDF"
                    </p>
                  )}
                </div>

                {generatedPppStatus && lastPppReview && (
                  <div className={`rounded-lg p-4 ${
                    generatedPppStatus === "rechazado"
                      ? "border border-red-200 bg-red-50"
                      : generatedPppStatus === "aprobado"
                        ? "border border-green-200 bg-green-50"
                        : "border border-blue-200 bg-blue-50"
                  }`}>
                    <div className="flex items-start gap-3">
                      {generatedPppStatus === "rechazado" ? (
                        <CircleAlert className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">
                          {generatedPppStatus === "rechazado" ? "Documento rechazado" : "En revisión"}
                        </p>
                        <p className="text-sm text-slate-700 mt-1">{lastPppReview.reason}</p>
                        {lastPppReview.details && Object.keys(lastPppReview.details).length > 0 && (
                          <div className="mt-3 space-y-2">
                            {Object.entries(lastPppReview.details).map(([key, value]) => (
                              <div key={key} className="flex gap-2 text-xs">
                                <span className="font-medium text-slate-700 min-w-[80px]">{key}:</span>
                                <span className="text-slate-600">{value}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>Historial</CardTitle>
                  <Button variant="outline" size="sm" onClick={handleClearHistory} disabled={pppUploadHistory.length === 0}>
                    Limpiar historial
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
                {pppUploadHistory.length === 0 ? (
                  <p className="text-sm text-slate-600 text-center py-8">Sin subidas aún</p>
                ) : (
                  pppUploadHistory.map((item) => (
                    <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 break-all">{item.fileName}</p>
                          <p className="mt-1 text-xs text-slate-500 break-all">{item.codigoDocumento}</p>
                        </div>
                        <Badge className={pppHistoryStatusClassName[item.status]}>{pppHistoryStatusLabel[item.status]}</Badge>
                      </div>
                      <p className="text-xs text-slate-600">{item.reason}</p>
                      <p className="text-xs text-slate-500 mt-2">
                        {new Date(item.createdAt).toLocaleString("es-EC")}
                      </p>
                      {canViewHistoryDetails(item) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleOpenHistoryDetails(item)}>
                            Ver detalles del documento
                          </Button>
                          {canCancelHistoryItem(item) && (
                            <Button variant="outline" size="sm" onClick={() => handleCancelHistoryItem(item)}>
                              Cancelar solicitud
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {notice && (
          <div className="fixed right-4 top-4 z-50 w-full max-w-sm">
            <div
              className={
                notice.kind === "error"
                  ? "rounded-lg border border-red-300 bg-red-50 p-3 shadow-sm"
                  : notice.kind === "warning"
                    ? "rounded-lg border border-amber-300 bg-amber-50 p-3 shadow-sm"
                    : "rounded-lg border border-emerald-300 bg-emerald-50 p-3 shadow-sm"
              }
            >
              <div className="flex items-start gap-2">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-xs text-slate-600">{notice.description}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {historyDetailItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <Card className="w-full max-w-lg">
              <CardHeader>
                <CardTitle>Detalles del documento</CardTitle>
                <CardDescription>{historyDetailItem.fileName}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Código</p>
                    <p className="break-all text-sm text-slate-900">{historyDetailItem.codigoDocumento}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Estado</p>
                    <Badge className={pppHistoryStatusClassName[historyDetailItem.status]}>{pppHistoryStatusLabel[historyDetailItem.status]}</Badge>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Creado</p>
                    <p className="text-sm text-slate-900">{new Date(historyDetailItem.createdAt).toLocaleString("es-EC")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Última actualización</p>
                    <p className="text-sm text-slate-900">{new Date(historyDetailItem.lastUpdatedAt).toLocaleString("es-EC")}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500">Motivo / resultado</p>
                  <p className="text-sm text-slate-900">{historyDetailItem.reason}</p>
                </div>

                {historyDetailItem.details && Object.keys(historyDetailItem.details).length > 0 && (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {Object.entries(historyDetailItem.details).map(([key, value]) => (
                      <div key={key} className="flex gap-3 text-xs">
                        <span className="min-w-[120px] font-medium text-slate-700">{key}</span>
                        <span className="text-slate-600">{value}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end">
                  <Button onClick={() => setHistoryDetailItem(null)} className="bg-slate-900 hover:bg-slate-800">
                    Cerrar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    )
  }

  if (showChangeModal) {
    return (
      <>
        <main className="min-h-screen bg-slate-50 opacity-50" />
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Cambiar contraseña</CardTitle>
              <CardDescription>Ingresa una nueva contraseña personal</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new_password">Nueva contraseña</Label>
                <Input
                  id="new_password"
                  type="password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm_password">Confirmar contraseña</Label>
                <Input
                  id="confirm_password"
                  type="password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowChangeModal(false)
                    setNewPasswordInput("")
                    setConfirmPasswordInput("")
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={submitChangePassword}
                  disabled={changingPassword}
                  className="bg-slate-900 hover:bg-slate-800"
                >
                  {changingPassword ? "Cambiando..." : "Cambiar"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </>
    )
  }

  if (showRolSelectionModal) {
    return (
      <>
        <main className="min-h-screen bg-slate-50 opacity-50" />
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">¿Cuál es tu rol?</CardTitle>
              <CardDescription>Selecciona cómo deseas usar el sistema</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                onClick={() => handleRolSelection("revisor")}
                disabled={selectingRol}
                className="w-full h-auto py-4 gap-3 bg-blue-600 hover:bg-blue-700"
              >
                <div className="text-left">
                  <p className="font-semibold">Revisor de documentos</p>
                  <p className="text-xs opacity-90">Accede al panel de revisión de documentos PPP</p>
                </div>
              </Button>

              <Button
                onClick={() => handleRolSelection("docente")}
                disabled={selectingRol}
                className="w-full h-auto py-4 gap-3 bg-purple-600 hover:bg-purple-700"
              >
                <div className="text-left">
                  <p className="font-semibold">Validación Institucional</p>
                  <p className="text-xs opacity-90">Valida documentos institucionales (memorandos, horarios)</p>
                </div>
              </Button>

              {selectingRol && (
                <p className="text-center text-sm text-slate-600">Cargando...</p>
              )}
            </CardContent>
          </Card>
        </div>
      </>
    )
  }
}
