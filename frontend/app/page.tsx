"use client"

import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { BookMarked, CheckCircle2, ClipboardCopy, GraduationCap, KeyRound, MailCheck, ShieldCheck, Sparkles, UserPlus, LogIn, CircleAlert } from "lucide-react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { changePassword, loginUser, registerUser } from "@/lib/api"
import type { AuthLoginPayload, AuthRegisterPayload } from "@/lib/types"

const institutionalEmailPattern = /^e\d+@live\.uleam\.edu\.ec$/i
const namePattern = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'\-\s]+$/

const registerSchema = z.object({
  nombres: z.string().min(2, "Los nombres son obligatorios").regex(namePattern, "Los nombres no pueden contener números"),
  apellidos: z.string().min(2, "Los apellidos son obligatorios").regex(namePattern, "Los apellidos no pueden contener números"),
  correo_institucional: z.string().regex(institutionalEmailPattern, "Debe usar el formato e<cedula>@live.uleam.edu.ec"),
  celular: z.string().min(7, "El celular es obligatorio"),
  correo_personal: z.string().email("Ingresa un correo personal válido"),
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
  refreshToken: string
  username: string
  email: string
  nombreCompleto: string
  mustChangePassword: boolean
} | null

const defaultRegisterValues: RegisterFormValues = {
  nombres: "",
  apellidos: "",
  correo_institucional: "",
  celular: "",
  correo_personal: "",
}

const defaultLoginValues: LoginFormValues = {
  correo_institucional: "",
  password: "",
}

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

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"register" | "login">("register")
  const [notice, setNotice] = useState<AuthNotice | null>({
    kind: "info",
    title: "Acceso institucional ULEAM",
    description: "Primero registra tu cuenta con el correo institucional; después inicia sesión con la contraseña temporal que se generó.",
  })
  const [session, setSession] = useState<SessionState>(null)
  const [registerSuccessPassword, setRegisterSuccessPassword] = useState("")
  const [copyFeedback, setCopyFeedback] = useState("")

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
        description: "Tu sesión sigue activa en este navegador. Puedes continuar con el flujo de solicitud cuando esté listo.",
      })
    }
  }, [])

  const authStats = useMemo(() => {
    return [
      { label: "Validación", value: "Nombres, apellidos y dominio institucional" },
      { label: "Registro", value: "Contraseña temporal y aviso de cambio" },
      { label: "Sesión", value: "JWT con expiración independiente" },
    ]
  }, [])

  const handleRegister = async (values: RegisterFormValues) => {
    try {
      setNotice(null)
      const payload: AuthRegisterPayload = {
        nombres: values.nombres.trim(),
        apellidos: values.apellidos.trim(),
        correo_institucional: values.correo_institucional.trim().toLowerCase(),
        celular: values.celular.trim(),
        correo_personal: values.correo_personal.trim().toLowerCase(),
      }

      const response = await registerUser(payload)

      setRegisterSuccessPassword(response.temporary_password)
      loginForm.setValue("correo_institucional", response.correo_institucional)
      loginForm.setValue("password", response.temporary_password)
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
        refreshToken: response.tokens.refresh,
        username: response.usuario.username,
        email: response.usuario.email,
        nombreCompleto: response.usuario.nombre_completo,
        mustChangePassword: response.must_change_password,
      }

      setSession(nextSession)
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

  const handleCopyTempPassword = async () => {
    if (!registerSuccessPassword) return
    try {
      await navigator.clipboard.writeText(registerSuccessPassword)
      setCopyFeedback("Contraseña temporal copiada")
      window.setTimeout(() => setCopyFeedback(""), 2200)
    } catch {
      setCopyFeedback("No se pudo copiar")
      window.setTimeout(() => setCopyFeedback(""), 2200)
    }
  }

  const handleChangePassword = async () => {
    if (!session?.accessToken) return

    const newPassword = window.prompt("Ingresa la nueva contraseña")
    if (!newPassword) return
    const confirmPassword = window.prompt("Confirma la nueva contraseña")
    if (!confirmPassword) return

    try {
      await changePassword(
        {
          current_password: loginForm.getValues("password"),
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        session.accessToken,
      )

      const updatedSession = { ...session, mustChangePassword: false }
      setSession(updatedSession)
      window.localStorage.setItem("uleam-session", JSON.stringify(updatedSession))
      setNotice({
        kind: "success",
        title: "Contraseña actualizada",
        description: "La contraseña temporal ya fue reemplazada por una nueva.",
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo cambiar la contraseña",
        description: error instanceof Error ? error.message : "Revisa los datos e inténtalo otra vez.",
      })
    }
  }

  return (
    <main className="min-h-screen relative overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(13,148,136,0.16),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(2,132,199,0.16),_transparent_25%),linear-gradient(180deg,_rgba(250,250,249,1)_0%,_rgba(244,247,249,1)_100%)]">
      <div className="absolute inset-0 opacity-60 pointer-events-none">
        <div className="absolute -left-28 top-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute right-0 top-52 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-emerald-300/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">ULEAM</p>
            <h1 className="text-xl font-semibold text-foreground">Acceso a Prácticas Preprofesionales</h1>
          </div>
        </div>

        <div className="grid flex-1 items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="space-y-6">
            <div className="max-w-2xl space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-4 py-2 text-sm text-muted-foreground shadow-sm backdrop-blur">
                <Sparkles className="h-4 w-4 text-accent" />
                Registro, acceso y validación para documentos PPP
              </div>

              <div className="space-y-4">
                <h2 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
                  Primero registras tu cuenta, luego inicias sesión con la contraseña temporal.
                </h2>
                <p className="max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
                  El sistema valida nombres, apellidos y el dominio institucional e[numero de cédula]@live.uleam.edu.ec. Al registrarte recibirás una contraseña temporal y, al ingresar, se te pedirá cambiarla.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {authStats.map((item) => (
                <Card key={item.label} className="border-border/60 bg-background/80 backdrop-blur">
                  <CardContent className="p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      {item.label === "Validación" && <ShieldCheck className="h-5 w-5" />}
                      {item.label === "Registro" && <MailCheck className="h-5 w-5" />}
                      {item.label === "Sesión" && <KeyRound className="h-5 w-5" />}
                    </div>
                    <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">{item.value}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="border-primary/20 bg-card/80 shadow-xl shadow-primary/5 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <BookMarked className="h-5 w-5 text-primary" />
                  Flujo recomendado
                </CardTitle>
                <CardDescription>
                  El login queda listo ahora; después conectamos la generación de solicitudes.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                {[
                  "1. Registro con datos obligatorios",
                  "2. Inicio de sesión con credenciales temporales",
                  "3. Cambio de contraseña al primer acceso",
                ].map((step) => (
                  <div key={step} className="rounded-xl border border-border bg-background/70 p-4 text-sm text-foreground">
                    {step}
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>

          <section className="space-y-4">
            {notice && (
              <Card
                className={
                  notice.kind === "error"
                    ? "border-destructive/40 bg-destructive/5"
                    : notice.kind === "warning"
                      ? "border-warning/40 bg-warning/10"
                      : "border-primary/20 bg-primary/5"
                }
              >
                <CardContent className="flex gap-3 p-4">
                  <div className="mt-0.5">
                    {notice.kind === "error" ? (
                      <CircleAlert className="h-5 w-5 text-destructive" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">{notice.title}</p>
                    <p className="text-sm text-muted-foreground">{notice.description}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {session ? (
              <Card className="border-emerald-500/20 bg-background/90 shadow-xl shadow-emerald-500/5 backdrop-blur">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Sesión iniciada
                  </CardTitle>
                  <CardDescription>
                    Ya tienes acceso al sistema. El siguiente paso será la pantalla principal de solicitudes.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl border border-border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Usuario</p>
                    <p className="font-semibold text-foreground">{session.nombreCompleto}</p>
                    <p className="text-sm text-muted-foreground">{session.email}</p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button onClick={handleChangePassword} className="gap-2">
                      <KeyRound className="h-4 w-4" />
                      Cambiar contraseña
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        window.localStorage.removeItem("uleam-session")
                        setSession(null)
                        setNotice({
                          kind: "info",
                          title: "Sesión cerrada",
                          description: "Puedes volver a iniciar sesión cuando quieras.",
                        })
                      }}
                    >
                      Cerrar sesión
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "register" | "login") } className="space-y-4">
                <TabsList className="grid w-full grid-cols-2 bg-background/80 p-1 backdrop-blur">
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
                  <Card className="border-border/60 bg-card/90 shadow-xl shadow-primary/5 backdrop-blur">
                    <CardHeader>
                      <CardTitle className="text-2xl">Crear cuenta</CardTitle>
                      <CardDescription>
                        Todos los campos son obligatorios. El correo debe ser institucional y el sistema extraerá la cédula desde ahí.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="nombres">Nombres</Label>
                            <Input id="nombres" placeholder="Bryan Steven" {...registerForm.register("nombres")} />
                            {registerForm.formState.errors.nombres && (
                              <p className="text-sm text-destructive">{registerForm.formState.errors.nombres.message}</p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="apellidos">Apellidos</Label>
                            <Input id="apellidos" placeholder="Arteaga Santana" {...registerForm.register("apellidos")} />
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

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor="celular">Celular</Label>
                            <Input id="celular" placeholder="0999999999" {...registerForm.register("celular")} />
                            {registerForm.formState.errors.celular && (
                              <p className="text-sm text-destructive">{registerForm.formState.errors.celular.message}</p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="correo_personal">Correo personal</Label>
                            <Input id="correo_personal" placeholder="tucorreo@gmail.com" {...registerForm.register("correo_personal")} />
                            {registerForm.formState.errors.correo_personal && (
                              <p className="text-sm text-destructive">{registerForm.formState.errors.correo_personal.message}</p>
                            )}
                          </div>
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
                  <Card className="border-border/60 bg-card/90 shadow-xl shadow-primary/5 backdrop-blur">
                    <CardHeader>
                      <CardTitle className="text-2xl">Iniciar sesión</CardTitle>
                      <CardDescription>
                        Usa el correo institucional y la contraseña temporal generada después del registro.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {registerSuccessPassword && (
                        <div className="rounded-xl border border-amber-400/30 bg-amber-50 p-4 text-sm text-amber-950">
                          <div className="flex items-center gap-2 font-semibold">
                            <ClipboardCopy className="h-4 w-4" />
                            Contraseña temporal preparada
                          </div>
                          <p className="mt-1">
                            {registerSuccessPassword}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={handleCopyTempPassword}>
                              Copiar contraseña
                            </Button>
                            <span className="text-xs text-amber-800">{copyFeedback}</span>
                          </div>
                        </div>
                      )}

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
                      </form>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
