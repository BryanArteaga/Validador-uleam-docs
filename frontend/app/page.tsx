"use client"

import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { ChevronDown, CheckCircle2, CircleAlert, FileText, LogOut, Upload, UserPlus, LogIn, Search } from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { changePassword, generateFormatPdf, loginUser, registerUser, resendTemporaryPassword, downloadTemplateWithData } from "@/lib/api"
import type { AuthLoginPayload, AuthRegisterPayload, GenerateFormatPayload } from "@/lib/types"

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

type PppUploadHistoryItem = {
  id: string
  createdAt: string
  fileName: string
  codigoDocumento: string
  status: PppReviewState
  reason: string
  details?: Record<string, string>
}

type ScreenType = "auth" | "dashboard" | "generar" | "subir"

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

function getPppHistoryStorageKey(codigoDocumento: string): string {
  return `uleam-ppp-upload-history-${codigoDocumento}`
}

function loadPppUploadHistory(codigoDocumento: string): PppUploadHistoryItem[] {
  if (typeof window === "undefined") return []
  const raw = window.localStorage.getItem(getPppHistoryStorageKey(codigoDocumento))
  if (!raw) return []
  try {
    return JSON.parse(raw) as PppUploadHistoryItem[]
  } catch {
    return []
  }
}

function savePppUploadHistory(codigoDocumento: string, history: PppUploadHistoryItem[]): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(getPppHistoryStorageKey(codigoDocumento), JSON.stringify(history))
}

function getStoredGeneratedCodigoDocumento(): string | null {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem("uleam-last-generated-ppp-code")
}

function saveStoredGeneratedCodigoDocumento(codigoDocumento: string | null): void {
  if (typeof window === "undefined") return
  if (codigoDocumento) {
    window.localStorage.setItem("uleam-last-generated-ppp-code", codigoDocumento)
    return
  }
  window.localStorage.removeItem("uleam-last-generated-ppp-code")
}

export default function HomePage() {
  const router = useRouter()
  const [currentScreen, setCurrentScreen] = useState<ScreenType>("auth")
  const [isAuthTab, setIsAuthTab] = useState<"register" | "login">("login")
  const [notice, setNotice] = useState<AuthNotice | null>(null)
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showChangeModal, setShowChangeModal] = useState(false)

  const [selectedFormato, setSelectedFormato] = useState<FormatoItem["key"] | null>(null)
  const [formatoForm, setFormatoForm] = useState<FormatoFormState>({
    carrera: "TI",
    semestre: 1,
    tipo_practicas: "PPP1",
    celular: "",
    correo_personal: "",
  })
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [generatedCodigoDocumento, setGeneratedCodigoDocumento] = useState<string | null>(() => getStoredGeneratedCodigoDocumento())

  const [uploadingPdf, setUploadingPdf] = useState(false)
  const [generatedPppStatus, setGeneratedPppStatus] = useState<PppReviewState | null>(null)
  const [lastPppReview, setLastPppReview] = useState<{ reason: string; details?: Record<string, string> } | null>(null)
  const [pppUploadHistory, setPppUploadHistory] = useState<PppUploadHistoryItem[]>([])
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
      setCurrentScreen("dashboard")
      if (stored.isStaff || stored.isSuperuser) {
        router.replace("/reviewer")
      }
    }
  }, [router])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (currentScreen === "subir" && generatedCodigoDocumento) {
      setPppUploadHistory(loadPppUploadHistory(generatedCodigoDocumento))
    }
  }, [currentScreen, generatedCodigoDocumento])

  useEffect(() => {
    if (currentScreen === "subir" && !generatedCodigoDocumento) {
      const storedCodigo = getStoredGeneratedCodigoDocumento()
      if (storedCodigo) {
        setGeneratedCodigoDocumento(storedCodigo)
      }
    }
  }, [currentScreen, generatedCodigoDocumento])

  useEffect(() => {
    saveStoredGeneratedCodigoDocumento(generatedCodigoDocumento)
  }, [generatedCodigoDocumento])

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
        description: "Ya puedes iniciar sesión con la contraseña.",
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
      }
      setSession(nextSession)
      if (typeof window !== "undefined") {
        window.localStorage.setItem("uleam-session", JSON.stringify(nextSession))
      }
      if (response.usuario.is_staff || response.usuario.is_superuser) {
        router.replace("/reviewer")
      }
      setCurrentScreen("dashboard")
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

  const handleChangePassword = async () => {
    // abrir modal en lugar de usar prompt
    if (!session?.accessToken) return
    setShowChangeModal(true)
  }

  const [showChangeModal, setShowChangeModal] = useState(false)
  const [newPasswordInput, setNewPasswordInput] = useState("")
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("")
  const [changingPassword, setChangingPassword] = useState(false)
  const [showResendModal, setShowResendModal] = useState(false)
  const [resendEmail, setResendEmail] = useState("")
  const [resendingPassword, setResendingPassword] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession(null)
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

  const handleResendPassword = async () => {
    if (!resendEmail.trim()) {
      setNotice({ kind: "error", title: "Campo requerido", description: "Ingresa tu correo institucional." })
      return
    }

    try {
      setResendingPassword(true)
      await resendTemporaryPassword(resendEmail.trim().toLowerCase())

      setNotice({
        kind: "success",
        title: "Contraseña reenviada",
        description: "Se ha enviado una nueva contraseña temporal a tu correo institucional.",
      })

      // Iniciar cooldown de 5 minutos
      setResendCooldown(300)
      setResendEmail("")
      setShowResendModal(false)

      // Decremento del contador cada segundo
      const interval = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo reenviar la contraseña"
      setNotice({ kind: "error", title: "Error al reenviar", description: message })
    } finally {
      setResendingPassword(false)
    }
  }

  const handleDownloadTemplate = async (templateName: string) => {
    if (!session?.accessToken) {
      setNotice({ kind: "error", title: "Error", description: "Debes iniciar sesión primero" })
      return
    }

    try {
      setDownloadingTemplate(true)
      await downloadTemplateWithData(templateName, session.accessToken)
      setNotice({
        kind: "success",
        title: "Descargado",
        description: `El formato ${templateName} se ha descargado con tus datos pre-llenados.`,
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Error al descargar",
        description: error instanceof Error ? error.message : "No se pudo descargar el formato",
      })
    } finally {
      setDownloadingTemplate(false)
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
      link.href = url
      link.download = `${selectedFormato}-${session.cedula || "usuario"}-${fecha}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setGeneratedCodigoDocumento(result.codigoDocumento)
      setGeneratedPppStatus("pendiente")
      setLastPppReview(null)

      setNotice({
        kind: "success",
        title: "PDF generado",
        description: `Código: ${result.codigoDocumento}`,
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
    if (!generatedCodigoDocumento) {
      setNotice({
        kind: "warning",
        title: "Falta el código del documento",
        description: "Primero genera el PDF para obtener el código de revisión.",
      })
      return
    }
    if (uploadingPdf) return
    scannedPdfInputRef.current?.click()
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
      setPppUploadHistory((previousHistory) => {
        const uploadedItem: PppUploadHistoryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          fileName: file.name,
          codigoDocumento: generatedCodigoDocumento,
          status: normalizedStatus,
          reason: response.reason || response.message,
          details: response.details,
        }
        const nextHistory: PppUploadHistoryItem[] = [uploadedItem, ...previousHistory].slice(0, 6)
        savePppUploadHistory(generatedCodigoDocumento, nextHistory)
        return nextHistory
      })
      setNotice({
        kind: normalizedStatus === "rechazado" ? "error" : "success",
        title: normalizedStatus === "rechazado" ? "PDF rechazado" : "PDF recibido",
        description: response.reason || response.message,
      })
    } catch (error) {
      setGeneratedPppStatus("rechazado")
      const reason = error instanceof Error ? error.message : "No se pudo subir el PDF"
      setLastPppReview({ reason })
      setPppUploadHistory((previousHistory) => {
        const rejectedItem: PppUploadHistoryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          fileName: file.name,
          codigoDocumento: generatedCodigoDocumento,
          status: "rechazado",
          reason,
        }
        const nextHistory: PppUploadHistoryItem[] = [rejectedItem, ...previousHistory].slice(0, 6)
        savePppUploadHistory(generatedCodigoDocumento, nextHistory)
        return nextHistory
      })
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

  const Header = () => (
    <header className="border-b border-slate-200 bg-white shadow-sm">
      <div className="flex w-full items-center justify-between px-4 py-4 sm:px-6">
        <button
          onClick={() => {
            setCurrentScreen("dashboard")
            setSelectedFormato(null)
            setSearchFormato("")
          }}
          className="flex items-center gap-2 text-xl font-bold text-slate-900 hover:text-slate-700"
        >
          <div className="rounded-lg bg-slate-900 p-2 text-white">
            <FileText className="h-5 w-5" />
          </div>
          <span className="hidden sm:inline">Formatos ULEAM</span>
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
                <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login_correo">Correo institucional</Label>
                    <Input
                      id="login_correo"
                      placeholder="e1234567890@live.uleam.edu.ec"
                      {...loginForm.register("correo_institucional")}
                    />
                    {loginForm.formState.errors.correo_institucional && (
                      <p className="text-xs text-red-600">{loginForm.formState.errors.correo_institucional.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Contraseña</Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder="Ingresa tu contraseña"
                      {...loginForm.register("password")}
                    />
                    {loginForm.formState.errors.password && (
                      <p className="text-xs text-red-600">{loginForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <Button type="submit" className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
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
                </form>
              ) : (
                <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="nombres">Nombres</Label>
                      <Input
                        id="nombres"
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
                      placeholder="e1234567890@live.uleam.edu.ec"
                      {...registerForm.register("correo_institucional")}
                    />
                    {registerForm.formState.errors.correo_institucional && (
                      <p className="text-xs text-red-600">{registerForm.formState.errors.correo_institucional.message}</p>
                    )}
                  </div>

                  <Button type="submit" className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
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
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {notice && (
          <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
            <div
              className={
                notice.kind === "error"
                  ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-red-300 bg-red-50 p-4 shadow-2xl"
                  : notice.kind === "warning"
                    ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-2xl"
                    : "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-2xl"
              }
            >
              <div className="flex items-start gap-3">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-5 w-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-sm text-slate-700">{notice.description}</p>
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

        <div className="w-full px-4 py-4 sm:px-6">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900">Bienvenido, {session?.nombreCompleto || "usuario"}</h1>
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
          <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
            <div
              className={
                notice.kind === "error"
                  ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-red-300 bg-red-50 p-4 shadow-2xl"
                  : notice.kind === "warning"
                    ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-2xl"
                    : "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-2xl"
              }
            >
              <div className="flex items-start gap-3">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-5 w-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-sm text-slate-700">{notice.description}</p>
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

        <div className="w-full px-4 py-4 sm:px-6">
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

                  <div className="flex flex-wrap gap-3">
                    <Button onClick={handleChangePassword} className="gap-2">
                      <KeyRound className="h-4 w-4" />
                      Cambiar contraseña
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleDownloadTemplate('PAT-04-F-002-Propuesta.html')}
                      disabled={downloadingTemplate}
                      className="gap-2"
                    >
                      <FileText className="h-4 w-4" />
                      {downloadingTemplate ? "Descargando..." : "Descargar Propuesta PAT-04"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleLogout}
                    >
                      Cerrar sesión
                    </Button>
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
            ) : (
              <div className="space-y-4">
                <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "register" | "login")} className="space-y-4">
                  <TabsList className="grid w-full grid-cols-2 border border-slate-200 bg-white">
                  <TabsTrigger value="register" className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    Registro
                  </TabsTrigger>
                  <TabsTrigger value="login" className="gap-2">
                    <LogIn className="h-4 w-4" />
                    Inicio de sesión
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="register">
                  <Card className="border-slate-200 bg-white shadow-sm">
                    <CardHeader>
                      <CardTitle className="text-2xl">Registro</CardTitle>
                      <CardDescription>
                        Ingresa tus datos institucionales.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="nombres">Nombres</Label>
                            <Input id="nombres" placeholder="Ej: Juan Carlos" {...registerForm.register("nombres")} />
                            {registerForm.formState.errors.nombres && (
                              <p className="text-sm text-destructive">{registerForm.formState.errors.nombres.message}</p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="apellidos">Apellidos</Label>
                            <Input id="apellidos" placeholder="Ej: González López" {...registerForm.register("apellidos")} />
                            {registerForm.formState.errors.apellidos && (
                              <p className="text-sm text-destructive">{registerForm.formState.errors.apellidos.message}</p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="correo_institucional">Correo institucional</Label>
                          <Input id="correo_institucional" placeholder="e1234567890@live.uleam.edu.ec" {...registerForm.register("correo_institucional")} />
                          {registerForm.formState.errors.correo_institucional && (
                            <p className="text-sm text-destructive">{registerForm.formState.errors.correo_institucional.message}</p>
                          )}
                        </div>



                        <Button type="submit" className="w-full gap-2">
                          <UserPlus className="h-4 w-4" />
                          Registrar usuario
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="login">
                  <Card className="border-slate-200 bg-white shadow-sm">
                    <CardHeader>
                      <CardTitle className="text-2xl">Iniciar sesión</CardTitle>
                      <CardDescription>
                        Usa el correo institucional y la contraseña temporal que recibiste por correo.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="login_correo">Correo institucional</Label>
                          <Input id="login_correo" placeholder="e1234567890@live.uleam.edu.ec" {...loginForm.register("correo_institucional")} />
                          {loginForm.formState.errors.correo_institucional && (
                            <p className="text-sm text-destructive">{loginForm.formState.errors.correo_institucional.message}</p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="password">Contraseña temporal</Label>
                          <Input id="password" type="password" placeholder="Ingresa tu contraseña temporal" {...loginForm.register("password")} />
                          {loginForm.formState.errors.password && (
                            <p className="text-sm text-destructive">{loginForm.formState.errors.password.message}</p>
                          )}
                        </div>

                        <Button type="submit" className="w-full gap-2">
                          <LogIn className="h-4 w-4" />
                          Iniciar sesión
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="w-full"
                          onClick={() => {
                            setShowResendModal(true)
                            setResendEmail(loginForm.getValues("correo_institucional"))
                          }}
                        >
                          ¿No recibiste la contraseña? Reenviarla
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </TabsContent>
                </Tabs>
              </div>
            )}
          </div>

          {generatedCodigoDocumento && (
            <Card className="mt-6 border-green-200 bg-green-50">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-green-900">PDF generado correctamente</p>
                    <p className="text-sm text-green-800 mt-1">Código: {generatedCodigoDocumento}</p>
                    <p className="text-sm text-green-700 mt-2">Ahora puedes ir a "Subir PDF" para cargar tu documento escaneado.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {notice && (
          <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
            <div
              className={
                notice.kind === "error"
                  ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-red-300 bg-red-50 p-4 shadow-2xl"
                  : notice.kind === "warning"
                    ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-2xl"
                    : "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-2xl"
              }
            >
              <div className="flex items-start gap-3">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-5 w-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-sm text-slate-700">{notice.description}</p>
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

        <div className="w-full px-4 py-4 sm:px-6">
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
                <CardTitle>Historial</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
                {pppUploadHistory.length === 0 ? (
                  <p className="text-sm text-slate-600 text-center py-8">Sin subidas aún</p>
                ) : (
                  pppUploadHistory.map((item) => (
                    <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <p className="text-sm font-medium text-slate-900 break-all">{item.fileName}</p>
                        <Badge className={pppStatusClassName[item.status]}>
                          {pppStatusLabel[item.status]}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600">{item.reason}</p>
                      <p className="text-xs text-slate-500 mt-2">
                        {new Date(item.createdAt).toLocaleString("es-EC")}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
      {showResendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md p-4">
            <Card>
              <CardHeader>
                <CardTitle>Reenviar contraseña temporal</CardTitle>
                <CardDescription>Te enviaremos una nueva contraseña temporal al correo institucional.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="resend_email">Correo institucional</Label>
                    <Input
                      id="resend_email"
                      placeholder="e1234567890@live.uleam.edu.ec"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      disabled={resendCooldown > 0}
                    />
                  </div>

                  {resendCooldown > 0 && (
                    <p className="text-sm text-amber-600">
                      Puedes reenviar en {Math.floor(resendCooldown / 60)}:{String(resendCooldown % 60).padStart(2, "0")}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowResendModal(false)
                        setResendEmail("")
                      }}
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleResendPassword}
                      disabled={resendingPassword || resendCooldown > 0 || !resendEmail.trim()}
                    >
                      {resendingPassword ? "Reenviando..." : "Reenviar"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  )
}

        {notice && (
          <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
            <div
              className={
                notice.kind === "error"
                  ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-red-300 bg-red-50 p-4 shadow-2xl"
                  : notice.kind === "warning"
                    ? "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-2xl"
                    : "w-full max-w-md animate-in fade-in slide-in-from-top-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-2xl"
              }
            >
              <div className="flex items-start gap-3">
                {notice.kind === "error" ? (
                  <CircleAlert className="mt-0.5 h-5 w-5 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900">{notice.title}</p>
                  <p className="text-sm text-slate-700">{notice.description}</p>
                </div>
              </div>
            </div>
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
}
