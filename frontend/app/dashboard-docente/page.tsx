"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { ChevronDown, CheckCircle2, CircleAlert, FileText, LogOut, Upload, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  validateInstitucionalDocument,
  loadInstitucionalHistory,
  addToHistory,
  clearHistory as clearHistoryStorage,
} from "@/lib/institucional"
import type { InstitucionalDocumentRecord } from "@/lib/types"

type AuthNotice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
}

interface DocumentoValidado extends InstitucionalDocumentRecord {
  nombreArchivo?: string
}

export default function DashboardDocentePage() {
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [notice, setNotice] = useState<AuthNotice | null>(null)

  const [tipoDocumento, setTipoDocumento] = useState<"memorando" | "horario_docente">("memorando")
  const [archivoSeleccionado, setArchivoSeleccionado] = useState<File | null>(null)
  const [validando, setValidando] = useState(false)
  const [resultado, setResultado] = useState<{ estado: "APROBADO" | "RECHAZADO"; errores: string[]; firmas: number; sellos: number; logo: boolean; fecha: boolean } | null>(null)
  const [historial, setHistorial] = useState<DocumentoValidado[]>([])
  const [detalleItem, setDetalleItem] = useState<DocumentoValidado | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setHistorial(loadInstitucionalHistory("docente@uleam.edu.ec"))
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleArchivoSeleccionado = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.includes("pdf") && !file.type.includes("image")) {
      setNotice({
        kind: "error",
        title: "Formato inválido",
        description: "Solo se aceptan PDF e imágenes",
      })
      return
    }

    setArchivoSeleccionado(file)
    setNotice({
      kind: "info",
      title: "Archivo seleccionado",
      description: file.name,
    })
  }

  const handleValidate = async () => {
    if (!archivoSeleccionado) {
      setNotice({
        kind: "error",
        title: "Sin archivo",
        description: "Selecciona un documento para validar",
      })
      return
    }

    try {
      setValidando(true)

      // Simular detección de elementos (en producción sería OCR real)
      const firmas = Math.floor(Math.random() * 4)
      const sellos = Math.floor(Math.random() * 3)
      const logo = Math.random() > 0.3
      const fecha = Math.random() > 0.2

      const payload = {
        tipo_documento: tipoDocumento,
        firmas_detectadas: firmas,
        sellos_detectados: sellos,
        logo_detectado: logo,
        fecha_detectada: fecha,
      }

      const response = await validateInstitucionalDocument(payload)

      const registro: DocumentoValidado = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tipo: tipoDocumento,
        firmas,
        sellos,
        logo,
        fecha,
        estado: response.estado === "APROBADO" ? "APROBADO" : "RECHAZADO",
        errores: response.errores,
        timestamp: new Date().toISOString(),
        nombreArchivo: archivoSeleccionado.name,
      }

      setResultado({
        estado: response.estado === "APROBADO" ? "APROBADO" : "RECHAZADO",
        errores: response.errores,
        firmas,
        sellos,
        logo,
        fecha,
      })
      setHistorial(addToHistory("docente@uleam.edu.ec", registro))

      setNotice({
        kind: response.estado === "APROBADO" ? "success" : "error",
        title: response.estado === "APROBADO" ? "✔️ Documento aprobado" : "❌ Documento rechazado",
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
    clearHistoryStorage("docente@uleam.edu.ec")
    setHistorial([])
    setNotice({
      kind: "info",
      title: "Historial limpiado",
      description: "Se eliminaron todos los registros",
    })
  }

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    window.location.href = "/"
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-2 flex items-center justify-between px-0 py-4">
          <button
            onClick={() => window.location.href = "/"}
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
                <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold">D</div>
                <span className="hidden sm:inline max-w-[150px] truncate">Dr. Manuel Martinez</span>
                <ChevronDown className="h-4 w-4" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-sm font-medium text-slate-900 break-all">docente@uleam.edu.ec</p>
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
          <p className="mt-2 text-slate-600">Valida documentos institucionales (memorandos, horarios, etc)</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <CardTitle>Validar documento</CardTitle>
              <CardDescription>Sube un PDF o imagen y selecciona el tipo de documento</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Upload Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border-2 border-dashed border-slate-300 p-8 text-center cursor-pointer hover:border-slate-400 transition"
              >
                <Upload className="h-12 w-12 text-slate-400 mx-auto mb-3" />
                <p className="font-semibold text-slate-900 mb-1">Selecciona un documento</p>
                <p className="text-sm text-slate-600 mb-4">PDF o imágenes</p>
                <Button variant="outline" size="sm">
                  Seleccionar archivo
                </Button>
                {archivoSeleccionado && (
                  <p className="text-sm text-green-600 mt-2">✓ {archivoSeleccionado.name}</p>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleArchivoSeleccionado}
                  className="hidden"
                />
              </div>

              <Separator />

              {/* Tipo Documento */}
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

              {/* Validate Button */}
              <Button
                onClick={handleValidate}
                disabled={validando || !archivoSeleccionado}
                className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
              >
                {validando ? "Validando..." : "Validar documento"}
              </Button>

              {/* Results */}
              {resultado && (
                <div
                  className={`rounded-lg p-4 border ${
                    resultado.estado === "APROBADO"
                      ? "border-green-200 bg-green-50"
                      : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex items-start gap-3 mb-4">
                    {resultado.estado === "APROBADO" ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <CircleAlert className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    )}
                    <p className="font-semibold text-slate-900">
                      {resultado.estado === "APROBADO"
                        ? "✔️ Documento aprobado"
                        : "❌ Documento rechazado"}
                    </p>
                  </div>

                  <Separator className="mb-4" />

                  {/* Detection Results */}
                  <div className="space-y-3">
                    <div className="text-sm">
                      <p className="font-medium text-slate-900">Firmas detectadas: {resultado.firmas}</p>
                    </div>
                    <div className="text-sm">
                      <p className="font-medium text-slate-900">Sellos detectados: {resultado.sellos}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={resultado.logo}
                        disabled
                        className="rounded"
                      />
                      <p className="text-sm font-medium text-slate-900">Logo ULEAM detectado</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={resultado.fecha}
                        disabled
                        className="rounded"
                      />
                      <p className="text-sm font-medium text-slate-900">Fecha detectada</p>
                    </div>
                  </div>

                  {resultado.errores.length > 0 && (
                    <>
                      <Separator className="my-3" />
                      <div>
                        <p className="text-sm font-medium text-slate-900 mb-2">Errores encontrados:</p>
                        <ul className="space-y-1">
                          {resultado.errores.map((error, i) => (
                            <li key={i} className="text-sm text-red-700">
                              • {error}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Historial */}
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
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 truncate">{item.nombreArchivo || item.tipo}</p>
                        <p className="text-xs text-slate-500">{new Date(item.timestamp).toLocaleString("es-EC")}</p>
                      </div>
                      <Badge
                        className={
                          item.estado === "APROBADO"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }
                      >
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

      {/* Detail Modal */}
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
                  <Badge
                    className={
                      detalleItem.estado === "APROBADO"
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }
                  >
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
                <div className="space-y-2">
                  <p className="text-sm text-slate-900">Firmas: <span className="font-semibold">{detalleItem.firmas}</span></p>
                  <p className="text-sm text-slate-900">Sellos: <span className="font-semibold">{detalleItem.sellos}</span></p>
                  <p className="text-sm text-slate-900">Logo ULEAM: <span className="font-semibold">{detalleItem.logo ? "✓ Detectado" : "✗ No detectado"}</span></p>
                  <p className="text-sm text-slate-900">Fecha: <span className="font-semibold">{detalleItem.fecha ? "✓ Detectada" : "✗ No detectada"}</span></p>
                </div>
              </div>

              {detalleItem.errores && detalleItem.errores.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">Errores</p>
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

      {/* Notifications */}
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
