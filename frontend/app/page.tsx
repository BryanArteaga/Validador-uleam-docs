"use client"

import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { CheckCircle2, CircleAlert, Clock3, FileText, KeyRound, LogIn, Upload, UserPlus } from "lucide-react"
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
  password: z.string().min(1, "La contraseña temporal es obligatoria"),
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

export default function HomePage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<"register" | "login">("register")
  const [selectedFormato, setSelectedFormato] = useState<FormatoItem["key"] | null>(null)
  const [notice, setNotice] = useState<AuthNotice | null>({
    kind: "info",
    title: "Bienvenido",
    description: "Registra tu cuenta o inicia sesion para continuar.",
  })
  const [session, setSession] = useState<SessionState>(null)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [uploadingPdf, setUploadingPdf] = useState(false)
  const [generatedCodigoDocumento, setGeneratedCodigoDocumento] = useState<string | null>(null)
  const [generatedPppStatus, setGeneratedPppStatus] = useState<PppReviewState | null>(null)
  const [lastPppReview, setLastPppReview] = useState<{ reason: string; details?: Record<string, string> } | null>(null)
  const [pppUploadHistory, setPppUploadHistory] = useState<PppUploadHistoryItem[]>([])
  const [formatoForm, setFormatoForm] = useState<FormatoFormState>({
    carrera: "TI",
    semestre: 1,
    tipo_practicas: "PPP1",
    celular: "",
    correo_personal: "",
  })
  const scannedPdfInputRef = useRef<HTMLInputElement>(null)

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
      setActiveTab("login")
      setNotice({
        kind: "success",
        title: "Sesión recuperada",
        description: "Tu sesión sigue activa en este navegador.",
      })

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
    if (!generatedCodigoDocumento) {
      setPppUploadHistory([])
      return
    }

    setPppUploadHistory(loadPppUploadHistory(generatedCodigoDocumento))
  }, [generatedCodigoDocumento])

  const handleRegister = async (values: RegisterFormValues) => {
    try {
      setNotice(null)
      const payload: AuthRegisterPayload = {
        nombres: values.nombres.trim(),
        apellidos: values.apellidos.trim(),
        correo_institucional: values.correo_institucional.trim().toLowerCase(),
      }

      const response = await registerUser(payload)

      loginForm.setValue("correo_institucional", response.correo_institucional)
      setActiveTab("login")
      setNotice({
        kind: "success",
        title: "Registro completado",
        description: response.message || "Ya puedes iniciar sesión con la contraseña temporal que se generó.",
      })
      registerForm.reset(defaultRegisterValues)
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo registrar",
        description: error instanceof Error ? error.message : "Ocurrió un error inesperado.",
      })
    }
  }

  const handleLogin = async (values: LoginFormValues) => {
    try {
      setNotice(null)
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
      setSelectedFormato(null)
      setGeneratedCodigoDocumento(null)
      setGeneratedPppStatus(null)
      setLastPppReview(null)
      setPppUploadHistory([])
      if (typeof window !== "undefined") {
        window.localStorage.setItem("uleam-session", JSON.stringify(nextSession))
      }

      if (response.usuario.is_staff || response.usuario.is_superuser) {
        router.replace("/reviewer")
      }

      setNotice({
        kind: response.must_change_password ? "warning" : "success",
        title: response.must_change_password ? "Debes cambiar tu contraseña" : "Inicio de sesión correcto",
        description: response.must_change_password
          ? "En cuanto entres al sistema, cambia la contraseña temporal por una personal."
          : "La sesión quedó iniciada y ya puedes continuar.",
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
    setSelectedFormato(null)
    setGeneratedCodigoDocumento(null)
    setGeneratedPppStatus(null)
    setLastPppReview(null)
    setPppUploadHistory([])
    setActiveTab("login")
    loginForm.reset(defaultLoginValues)
    setNotice({
      kind: "info",
      title: "Sesión cerrada",
      description: "Ahora puedes iniciar sesión con otra cuenta.",
    })
  }

  const submitChangePassword = async () => {
    if (!session?.accessToken) return
    if (!newPasswordInput || !confirmPasswordInput) {
      setNotice({ kind: "error", title: "Campos vacíos", description: "Ingresa y confirma la nueva contraseña." })
      return
    }
    if (newPasswordInput.length < 8) {
      setNotice({ kind: "error", title: "Contraseña débil", description: "La contraseña debe tener al menos 8 caracteres." })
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
      setNotice({ kind: "success", title: "Contraseña actualizada", description: "La contraseña temporal ya fue reemplazada." })
      setShowChangeModal(false)
      setNewPasswordInput("")
      setConfirmPasswordInput("")
    } catch (error) {
      setNotice({ kind: "error", title: "No se pudo cambiar la contraseña", description: error instanceof Error ? error.message : "Revisa los datos e inténtalo otra vez." })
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
        description: result.codigoDocumento
          ? `El formato se descargó correctamente. Código: ${result.codigoDocumento}`
          : "El formato se descargó correctamente.",
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo generar el PDF",
        description: error instanceof Error ? error.message : "Intentalo de nuevo.",
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

  const handleChooseScannedPdf = () => {
    if (!generatedCodigoDocumento || uploadingPdf) return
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

        const nextHistory: PppUploadHistoryItem[] = [
          uploadedItem,
          ...previousHistory,
        ].slice(0, 6)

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

        const nextHistory: PppUploadHistoryItem[] = [
          rejectedItem,
          ...previousHistory,
        ].slice(0, 6)

        savePppUploadHistory(generatedCodigoDocumento, nextHistory)
        return nextHistory
      })
      setNotice({
        kind: "error",
        title: "No se pudo subir el PDF",
        description: error instanceof Error ? error.message : "Inténtalo de nuevo.",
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
    pendiente: "bg-warning text-warning-foreground",
    en_revision: "bg-blue-600 text-white",
    aprobado: "bg-success text-success-foreground",
    rechazado: "bg-destructive text-destructive-foreground",
  }

  const pppWorkflowUnlocked = selectedFormato === "practicas" && Boolean(generatedCodigoDocumento)

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <header className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <h1 className="text-2xl font-semibold text-slate-900">Plataforma de validacion de formatos</h1>
          <p className="mt-1 text-sm text-slate-600">Accede para gestionar solicitudes y formatos institucionales.</p>
        </header>

        <section className="space-y-4">
            {session ? (
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle>Panel de validacion</CardTitle>
                  <CardDescription>Elige un formato para continuar con su flujo.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg border bg-slate-50 p-4">
                    <p className="text-sm text-muted-foreground">Usuario</p>
                    <p className="font-semibold text-foreground">{session.nombreCompleto}</p>
                    <p className="text-sm text-muted-foreground">{session.email}</p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {formatosDisponibles.map((formato) => (
                      <Button
                        key={formato.key}
                        type="button"
                        variant={selectedFormato === formato.key ? "default" : "outline"}
                        className="h-auto justify-start border-slate-300 py-3 text-left"
                        onClick={() => {
                          setSelectedFormato(formato.key)
                          setGeneratedCodigoDocumento(null)
                          setGeneratedPppStatus(null)
                          setNotice({
                            kind: "info",
                            title: "Formato seleccionado",
                            description: formato.nombre,
                          })
                        }}
                      >
                        <div>
                          <p className="font-semibold">{formato.nombre}</p>
                          <p className="text-xs opacity-80">{formato.descripcion}</p>
                        </div>
                      </Button>
                    ))}
                  </div>

                  {selectedFormato && (
                    <div className="space-y-4 rounded-lg border border-slate-200 p-4">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-slate-700" />
                        <p className="font-semibold text-slate-900">
                          {formatosDisponibles.find((item) => item.key === selectedFormato)?.nombre}
                        </p>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label>Nombre completo</Label>
                          <Input value={session.nombreCompleto} readOnly />
                        </div>
                        <div className="space-y-1">
                          <Label>Cedula</Label>
                          <Input value={session.cedula || extractCedulaFromEmail(session.email)} readOnly />
                        </div>
                        <div className="space-y-1">
                          <Label>Fecha</Label>
                          <Input value={new Date().toLocaleDateString("es-EC")} readOnly />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="carrera">Carrera</Label>
                          <select
                            id="carrera"
                            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                            value={formatoForm.carrera}
                            onChange={(e) => setFormatoForm((prev) => ({ ...prev, carrera: e.target.value as FormatoFormState["carrera"] }))}
                          >
                            <option value="TI">Tecnologia de la Informacion</option>
                            <option value="SOFT">Ingenieria en Software</option>
                            <option value="AGRONE">Agronegocios</option>
                            <option value="AGROPE">Ingenieria Agropecuaria</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="semestre">Semestre</Label>
                          <select
                            id="semestre"
                            className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                            value={formatoForm.semestre}
                            onChange={(e) => setFormatoForm((prev) => ({ ...prev, semestre: Number(e.target.value) }))}
                          >
                            {Array.from({ length: 9 }, (_, i) => i + 1).map((num) => (
                              <option key={num} value={num}>
                                {num}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedFormato === "practicas" && (
                          <div className="space-y-1">
                            <Label htmlFor="tipo_practicas">Tipo de practicas</Label>
                            <select
                              id="tipo_practicas"
                              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                              value={formatoForm.tipo_practicas}
                              onChange={(e) => setFormatoForm((prev) => ({ ...prev, tipo_practicas: e.target.value as "PPP1" | "PPP2" }))}
                            >
                              <option value="PPP1">PPP 1</option>
                              <option value="PPP2">PPP 2</option>
                            </select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <Label htmlFor="celular">Celular (opcional)</Label>
                          <Input
                            id="celular"
                            placeholder="Ej: 0999999999"
                            value={formatoForm.celular}
                            onChange={(e) => setFormatoForm((prev) => ({ ...prev, celular: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="correo_personal">Correo personal (opcional)</Label>
                          <Input
                            id="correo_personal"
                            placeholder="Ej: correo@gmail.com"
                            value={formatoForm.correo_personal}
                            onChange={(e) => setFormatoForm((prev) => ({ ...prev, correo_personal: e.target.value }))}
                          />
                        </div>
                      </div>

                      <Button type="button" onClick={handleGenerateSelectedFormat} disabled={generatingPdf} className="bg-slate-900 text-white hover:bg-slate-900">
                        {generatingPdf ? "Generando PDF..." : "Generar PDF"}
                      </Button>

                      {selectedFormato === "practicas" && (
                        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4 shadow-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-slate-900">Subida de PDF escaneado</p>
                              {generatedPppStatus && (
                                <Badge className={pppStatusClassName[generatedPppStatus]}>{pppStatusLabel[generatedPppStatus]}</Badge>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-600">
                              Solo se aceptan archivos PDF. Si es escaneado, debe tener una calidad mínima aproximada de 300 ppp.
                            </p>
                            <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                              <p className="text-xs uppercase tracking-wide text-slate-500">Estado del flujo</p>
                              <p className="mt-1 font-medium text-slate-900">
                                {generatedCodigoDocumento
                                  ? `Documento generado: ${generatedCodigoDocumento}`
                                  : "Genera primero el PDF para habilitar la subida y guardar historial."}
                              </p>
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <Button
                                type="button"
                                variant="outline"
                                className="gap-2 sm:min-w-[220px]"
                                onClick={handleChooseScannedPdf}
                                disabled={!pppWorkflowUnlocked || uploadingPdf}
                              >
                                <Upload className="h-4 w-4" />
                                {uploadingPdf
                                  ? "Subiendo PDF..."
                                  : pppWorkflowUnlocked
                                    ? "Subir PDF escaneado"
                                    : "Genera primero el PDF"}
                              </Button>
                              <input
                                ref={scannedPdfInputRef}
                                type="file"
                                accept="application/pdf,.pdf"
                                className="hidden"
                                onChange={handleScannedPdfSelected}
                              />
                            </div>

                            {pppWorkflowUnlocked && generatedPppStatus && lastPppReview && (
                              <div className="space-y-2 rounded-lg border bg-white p-3 text-sm">
                                <p className="font-semibold text-slate-900">Detalle de estado actual</p>
                                <p className="text-slate-700">{lastPppReview.reason}</p>
                                {lastPppReview.details && Object.keys(lastPppReview.details).length > 0 && (
                                  <div className="grid gap-2 sm:grid-cols-2">
                                    {Object.entries(lastPppReview.details).map(([key, value]) => (
                                      <div key={key} className="rounded border bg-slate-50 px-2 py-1">
                                        <p className="text-[11px] uppercase text-slate-500">{key}</p>
                                        <p className="text-xs text-slate-800 break-words">{value}</p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <Clock3 className="h-4 w-4 text-slate-700" />
                                <p className="text-sm font-semibold text-slate-900">Historial de subidas</p>
                              </div>
                              <Badge variant="outline" className="border-slate-300 text-slate-700">
                                {pppUploadHistory.length}
                              </Badge>
                            </div>

                            <div className="mt-4 max-h-[320px] space-y-3 overflow-y-auto pr-1">
                              {!pppWorkflowUnlocked ? (
                                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                                  El historial se activa cuando generas el PDF de prácticas.
                                </div>
                              ) : pppUploadHistory.length === 0 ? (
                                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                                  Aún no hay subidas registradas para este documento.
                                </div>
                              ) : (
                                pppUploadHistory.map((item) => (
                                  <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="break-words font-medium text-slate-900">{item.fileName}</p>
                                        <p className="break-words text-[11px] text-slate-500">{item.codigoDocumento}</p>
                                      </div>
                                      <Badge className={pppStatusClassName[item.status]}>{pppStatusLabel[item.status]}</Badge>
                                    </div>
                                    <p className="mt-2 break-words text-xs text-slate-600">{item.reason}</p>
                                    <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-500">
                                      {new Date(item.createdAt).toLocaleString("es-EC")}
                                    </p>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      )}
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
        </section>
      </div>
      {notice && (
        <div className="pointer-events-none fixed right-4 top-4 z-50 w-full max-w-sm">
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
      {showChangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md p-4">
            <Card>
              <CardHeader>
                <CardTitle>Cambiar contraseña</CardTitle>
                <CardDescription>Ingresa una nueva contraseña para reemplazar la temporal.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="new_password">Nueva contraseña</Label>
                    <Input id="new_password" type="password" value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm_password">Confirmar contraseña</Label>
                    <Input id="confirm_password" type="password" value={confirmPasswordInput} onChange={(e) => setConfirmPasswordInput(e.target.value)} />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={() => { setShowChangeModal(false); setNewPasswordInput(""); setConfirmPasswordInput("") }}>
                      Cancelar
                    </Button>
                    <Button onClick={submitChangePassword} disabled={changingPassword}>
                      {changingPassword ? "Cambiando..." : "Cambiar contraseña"}
                    </Button>
                  </div>
                </div>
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

