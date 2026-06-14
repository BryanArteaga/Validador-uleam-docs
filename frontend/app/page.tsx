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
import { changePassword, loginUser, registerUser } from "@/lib/api"
import type { AuthLoginPayload, AuthRegisterPayload } from "@/lib/types"

const institutionalStudentEmailPattern = /^e\d+@live\.uleam\.edu\.ec$/i
const institutionalReviewerEmailPattern = /^[a-záéíóúüñ.\-]+@uleam\.edu\.ec$/i
const namePattern = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\-\s]+$/

const registerSchema = z.object({
  nombres: z.string().min(2, "Los nombres son obligatorios").regex(namePattern, "Los nombres no pueden contener números"),
  apellidos: z.string().min(2, "Los apellidos son obligatorios").regex(namePattern, "Los apellidos no pueden contener números"),
  correo_institucional: z.string().regex(institutionalStudentEmailPattern, "Debe usar el formato e<cédula>@live.uleam.edu.ec"),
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
  institucionalRole?: "docente" | "revisor"
} | null

// Student-specific types removed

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

// formatosDisponibles removed (student flow)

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

// PPP storage helpers removed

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
  const [showPassword, setShowPassword] = useState(false)

  // Student-specific state removed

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
      } else if (stored.userRole === "student") {
        window.localStorage.removeItem("uleam-session")
        setSession(null)
        setCurrentScreen("auth")
      } else {
        setCurrentScreen("auth")
      }
    }
  }, [router])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  // download popup effect removed (student flow)

  // student-specific session effects removed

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
        window.localStorage.removeItem("uleam-session")
        setSession(null)
        setNotice({
          kind: "error",
          title: "Usuario no encontrado",
          description: "No existe una cuenta asociada a este correo institucional.",
        })
        return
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
    // cleared session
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

  // Student handlers removed

  // PPP UI helpers removed

  // student history helpers removed

  const Header = () => (
    <header className="border-b border-blue-900 bg-slate-950 shadow-sm">
      <div className="mx-2 flex items-center justify-between px-0 py-4">
        <button
          onClick={() => {
            router.replace("/")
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
      <main className="min-h-screen bg-slate-50">
        <Header />

        <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md items-center justify-center px-4 py-12 sm:px-6">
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
