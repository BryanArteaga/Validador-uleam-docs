"use client"

import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircle2, CircleAlert, FileText, KeyRound, LogIn, UserPlus } from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { changePassword, generateFormatPdf, loginUser, registerUser, resendTemporaryPassword, downloadTemplateWithData } from "@/lib/api"
import type { AuthLoginPayload, AuthRegisterPayload, GenerateFormatPayload } from "@/lib/types"

const institutionalEmailPattern = /^e\d+@live\.uleam\.edu\.ec$/i
const namePattern = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\-\s]+$/

const registerSchema = z.object({
  nombres: z.string().min(2, "Los nombres son obligatorios").regex(namePattern, "Los nombres no pueden contener números"),
  apellidos: z.string().min(2, "Los apellidos son obligatorios").regex(namePattern, "Los apellidos no pueden contener números"),
  correo_institucional: z.string().regex(institutionalEmailPattern, "Debe usar el formato e<cedula>@live.uleam.edu.ec"),
})

const loginSchema = z.object({
  correo_institucional: z.string().regex(institutionalEmailPattern, "Debe usar el correo institucional ULEAM"),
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

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"register" | "login">("register")
  const [selectedFormato, setSelectedFormato] = useState<FormatoItem["key"] | null>(null)
  const [notice, setNotice] = useState<AuthNotice | null>({
    kind: "info",
    title: "Bienvenido",
    description: "Registra tu cuenta o inicia sesion para continuar.",
  })
  const [session, setSession] = useState<SessionState>(null)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [formatoForm, setFormatoForm] = useState<FormatoFormState>({
    carrera: "TI",
    semestre: 1,
    tipo_practicas: "PPP1",
    celular: "",
    correo_personal: "",
  })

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
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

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
      }

      setSession(nextSession)
      setSelectedFormato(null)
      if (typeof window !== "undefined") {
        window.localStorage.setItem("uleam-session", JSON.stringify(nextSession))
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

      const blob = await generateFormatPdf(payload, session.accessToken)
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      const fecha = new Date().toISOString().slice(0, 10)
      link.href = url
      link.download = `${selectedFormato}-${session.cedula || "usuario"}-${fecha}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setNotice({
        kind: "success",
        title: "PDF generado",
        description: "El formato se descargo correctamente.",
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

