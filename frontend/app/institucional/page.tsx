"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import ProtectedRoute from "@/components/protected-route"
import { ChevronDown, CheckCircle2, CircleAlert, FileText, LogOut, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  validateInstitucionalDocument,
  loadInstitucionalHistory,
  addToHistory,
  clearHistory as clearHistoryStorage,
} from "@/lib/institucional"
import type { InstitucionalDocumentRecord, InstitucionalValidationRequest } from "@/lib/types"

type SessionState = {
  accessToken: string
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

type AuthNotice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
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

export default function InstitucionalPage() {
  const router = useRouter()
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(null)

  const [tipoDocumento, setTipoDocumento] = useState<"memorando" | "horario_docente">("memorando")
  const [firmasDetectadas, setFirmasDetectadas] = useState(0)
  const [sellosDetectados, setSellosDetectados] = useState(0)
  const [logoDetectado, setLogoDetectado] = useState(false)
  const [fechaDetectada, setFechaDetectada] = useState(false)

  const [validando, setValidando] = useState(false)
  const [resultado, setResultado] = useState<{ estado: "APROBADO" | "RECHAZADO"; errores: string[] } | null>(null)
  const [historial, setHistorial] = useState<InstitucionalDocumentRecord[]>([])
  const [detalleItem, setDetalleItem] = useState<InstitucionalDocumentRecord | null>(null)

  useEffect(() => {
    const stored = getStoredSession()
    if (!stored) {
      router.replace("/")
      return
    }
    setSession(stored)
    setHistorial(loadInstitucionalHistory(stored.email))
  }, [router])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleValidate = async () => {
    if (!session?.email) return

    try {
      setValidando(true)
      const payload: InstitucionalValidationRequest = {
        tipo_documento: tipoDocumento,
        firmas_detectadas: firmasDetectadas,
        sellos_detectados: sellosDetectados,
        logo_detectado: logoDetectado,
        fecha_detectada: fechaDetectada,
      }

      const response = await validateInstitucionalDocument(payload)

      const registro: InstitucionalDocumentRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tipo: tipoDocumento,
        firmas: firmasDetectadas,
        sellos: sellosDetectados,
        logo: logoDetectado,
        fecha: fechaDetectada,
        estado: response.estado === "APROBADO" ? "APROBADO" : "RECHAZADO",
        errores: response.errores,
        timestamp: new Date().toISOString(),
      }

      setResultado({ estado: response.estado === "APROBADO" ? "APROBADO" : "RECHAZADO", errores: response.errores })
      setHistorial(addToHistory(session.email, registro))

      setNotice({
        kind: response.estado === "APROBADO" ? "success" : "error",
        title: response.estado === "APROBADO" ? "Documento aprobado" : "Documento rechazado",
        description: response.errores.length > 0 ? response.errores[0] : "Validación completada",
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "Error en validación",
        description: error instanceof Error ? error.message : "Error inesperado",
      })
    } finally {
      setValidando(false)
    }
  }

  const handleLimpiarHistorial = () => {
    if (!session?.email) return
    clearHistoryStorage(session.email)
    setHistorial([])
    setNotice({
      kind: "info",
      title: "Historial limpiado",
      description: "Se eliminaron todos los registros del historial",
    })
  }

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession(null)
    router.replace("/")
    setNotice({
      kind: "info",
      title: "Sesión cerrada",
      description: "Hasta pronto",
    })
  }

  if (!session) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <p className="text-slate-600">Cargando...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <ProtectedRoute requiredPermission="puede_validar">
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-2 flex items-center justify-between px-0 py-4">
          <button
            onClick={() => router.push("/")}
            className="flex items-center gap-2 text-xl font-bold text-slate-900 hover:text-slate-700"
          >
            <div className="rounded-lg bg-slate-900 p-2 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <span className="hidden sm:inline">Validación Institucional</span>
          </button>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">
                  {session.nombreCompleto.charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline max-w-[150px] truncate">{session.nombreCompleto}</span>
                <ChevronDown className="h-4 w-4" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-sm font-medium text-slate-900 break-all">{session.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      handleLogout()
                      setShowProfileMenu(false)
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

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Panel de validación institucional</h1>
          <p className="mt-2 text-slate-600">Valida documentos institucionales con detección de elementos</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle>Validar documento</CardTitle>
              <CardDescription>Ingresa los elementos detectados y valida el documento</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="tipo">Tipo de documento</Label>
                <select
                  id="tipo"
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                  value={tipoDocumento}
                  onChange={(e) => setTipoDocumento(e.target.value as "memorando" | "horario_docente")}
                >
                  <option value="memorando">Memorando</option>
                  <option value="horario_docente">Horario Docente</option>
                </select>
              </div>

              <Separator />

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Firmas detectadas: {firmasDetectadas}</Label>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    value={firmasDetectadas}
                    onChange={(e) => setFirmasDetectadas(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label>Sellos detectados: {sellosDetectados}</Label>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="5"
                    value={sellosDetectados}
                    onChange={(e) => setSellosDetectados(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <input
                    id="logo"
                    type="checkbox"
                    checked={logoDetectado}
                    onChange={(e) => setLogoDetectado(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <Label htmlFor="logo" className="cursor-pointer">
                    Logo ULEAM detectado
                  </Label>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    id="fecha"
                    type="checkbox"
                    checked={fechaDetectada}
                    onChange={(e) => setFechaDetectada(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <Label htmlFor="fecha" className="cursor-pointer">
                    Fecha detectada
                  </Label>
                </div>
              </div>

              <Button
                onClick={handleValidate}
                disabled={validando}
                className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
              >
                {validando ? "Validando..." : "Validar documento"}
              </Button>

              {resultado && (
                <div
                  className={`rounded-lg p-4 border ${
                    resultado.estado === "APROBADO"
                      ? "border-green-200 bg-green-50"
                      : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {resultado.estado === "APROBADO" ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <CircleAlert className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">
                        ✅ {resultado.estado === "APROBADO" ? "Documento aprobado" : "❌ Documento rechazado"}
                      </p>
                      {resultado.errores.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {resultado.errores.map((error, i) => (
                            <li key={i} className="text-sm text-slate-700">
                              • {error}
                            </li>
                          ))}
                        </ul>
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
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLimpiarHistorial}
                  disabled={historial.length === 0}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
              {historial.length === 0 ? (
                <p className="text-sm text-slate-600 text-center py-8">Sin validaciones aún</p>
              ) : (
                historial.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50 transition"
                    onClick={() => setDetalleItem(item)}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{item.tipo}</p>
                        <p className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleString("es-EC")}</p>
                      </div>
                      <Badge className={item.estado === "APROBADO" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                        {item.estado}
                      </Badge>
                    </div>
                    {item.errores && item.errores.length > 0 && (
                      <p className="text-xs text-slate-600">{item.errores[0]}</p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {detalleItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Detalles de validación</CardTitle>
              <CardDescription>{detalleItem.tipo}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">Estado</p>
                  <Badge className={detalleItem.estado === "APROBADO" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                    {detalleItem.estado}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Fecha</p>
                  <p className="text-sm text-slate-900">{new Date(detalleItem.timestamp).toLocaleString("es-EC")}</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">Elementos detectados</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded bg-slate-50 p-2">
                    <p className="text-xs text-slate-600">Firmas</p>
                    <p className="text-lg font-bold text-slate-900">{detalleItem.firmas}</p>
                  </div>
                  <div className="rounded bg-slate-50 p-2">
                    <p className="text-xs text-slate-600">Sellos</p>
                    <p className="text-lg font-bold text-slate-900">{detalleItem.sellos}</p>
                  </div>
                  <div className="rounded bg-slate-50 p-2">
                    <p className="text-xs text-slate-600">Logo</p>
                    <p className="text-lg font-bold text-slate-900">{detalleItem.logo ? "✓" : "✗"}</p>
                  </div>
                  <div className="rounded bg-slate-50 p-2">
                    <p className="text-xs text-slate-600">Fecha</p>
                    <p className="text-lg font-bold text-slate-900">{detalleItem.fecha ? "✓" : "✗"}</p>
                  </div>
                </div>
              </div>

              {detalleItem.errores && detalleItem.errores.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">Errores encontrados</p>
                    <ul className="space-y-1">
                      {detalleItem.errores.map((error, i) => (
                        <li key={i} className="text-sm text-red-700">
                          • {error}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}

              <div className="flex justify-end pt-4">
                <Button onClick={() => setDetalleItem(null)} className="bg-slate-900 hover:bg-slate-800">
                  Cerrar
                </Button>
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
    </ProtectedRoute>
  )
}
