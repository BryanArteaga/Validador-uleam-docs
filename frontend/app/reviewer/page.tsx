"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, FileText, MailWarning, ShieldCheck, XCircle } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import type { PppReviewQueueItem } from "@/lib/types"
import { getPppReviewQueue, submitPppReviewDecision } from "@/lib/api"

type ReviewerSession = {
  accessToken: string
  nombreCompleto: string
  email: string
  isStaff?: boolean
  isSuperuser?: boolean
}

type Notice = {
  kind: "success" | "error" | "info"
  title: string
  description: string
}

function readSession(): ReviewerSession | null {
  if (typeof window === "undefined") return null

  const raw = window.localStorage.getItem("uleam-session")
  if (!raw) return null

  try {
    const stored = JSON.parse(raw) as ReviewerSession & { access?: string }
    const accessToken = stored.accessToken || stored.access
    if (!accessToken) return null

    return {
      accessToken,
      nombreCompleto: stored.nombreCompleto,
      email: stored.email,
      isStaff: stored.isStaff,
      isSuperuser: stored.isSuperuser,
    }
  } catch {
    return null
  }
}

function formatDateTime(value: string | null): string {
  if (!value) return "Pendiente"
  return new Date(value).toLocaleString("es-EC")
}

function stateBadgeLabel(state: string): string {
  if (state === "en_revision") return "EN REVISIÓN"
  if (state === "aprobado") return "APROBADO"
  if (state.startsWith("rechazado")) return "RECHAZADO"
  return state.toUpperCase()
}

function stateBadgeClass(state: string): string {
  if (state === "en_revision") return "bg-blue-600 text-white"
  if (state === "aprobado") return "bg-emerald-600 text-white"
  if (state.startsWith("rechazado")) return "bg-red-600 text-white"
  return "bg-slate-200 text-slate-900"
}

export default function ReviewerPage() {
  const router = useRouter()
  const [session, setSession] = useState<ReviewerSession | null>(null)
  const [items, setItems] = useState<PppReviewQueueItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [processingCodigo, setProcessingCodigo] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({})

  const stats = useMemo(() => {
    return {
      total: items.length,
      withPdf: items.filter((item) => Boolean(item.pdf_escaneado_url)).length,
      waiting: items.filter((item) => item.estado === "en_revision").length,
    }
  }, [items])

  useEffect(() => {
    const stored = readSession()
    if (!stored) {
      router.replace("/")
      return
    }

    if (!stored.isStaff && !stored.isSuperuser) {
      setSession(null)
      setNotice({
        kind: "error",
        title: "Acceso restringido",
        description: "Esta pantalla es solo para el encargado de revisión.",
      })
      setLoading(false)
      return
    }

    setSession(stored)
  }, [router])

  useEffect(() => {
    if (!session?.accessToken) return

    const loadQueue = async () => {
      try {
        setRefreshing(true)
        const response = await getPppReviewQueue(session.accessToken)
        setItems(response.items)
      } catch (error) {
        setNotice({
          kind: "error",
          title: "No se pudo cargar la cola",
          description: error instanceof Error ? error.message : "Intenta recargar la página.",
        })
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    }

    loadQueue()
  }, [session])

  const reloadQueue = async () => {
    if (!session?.accessToken) return
    try {
      setRefreshing(true)
      const response = await getPppReviewQueue(session.accessToken)
      setItems(response.items)
      setNotice({
        kind: "success",
        title: "Cola actualizada",
        description: `Se cargaron ${response.total} documentos en revisión.`,
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo actualizar",
        description: error instanceof Error ? error.message : "Error inesperado.",
      })
    } finally {
      setRefreshing(false)
    }
  }

  const handleDecision = async (codigo: string, accion: "aprobar" | "rechazar") => {
    if (!session?.accessToken) return

    const motivo_rechazo = rejectReasons[codigo]?.trim() || ""
    if (accion === "rechazar" && !motivo_rechazo) {
      setNotice({
        kind: "error",
        title: "Falta el motivo",
        description: "Escribe el motivo antes de rechazar el documento.",
      })
      return
    }

    try {
      setProcessingCodigo(codigo)
      const response = await submitPppReviewDecision(
        {
          codigo_documento: codigo,
          accion,
          motivo_rechazo: accion === "rechazar" ? motivo_rechazo : undefined,
        },
        session.accessToken,
      )

      setItems((previousItems) => previousItems.filter((item) => item.codigo !== codigo))
      setRejectReasons((previous) => {
        const next = { ...previous }
        delete next[codigo]
        return next
      })
      setNotice({
        kind: "success",
        title: response.estado === "aprobado" ? "Documento aprobado" : "Documento rechazado",
        description: response.message,
      })
    } catch (error) {
      setNotice({
        kind: "error",
        title: "No se pudo completar la revisión",
        description: error instanceof Error ? error.message : "Revisa los datos e inténtalo de nuevo.",
      })
    } finally {
      setProcessingCodigo(null)
    }
  }

  if (loading && !session) {
    return (
      <main className="min-h-screen bg-slate-950 px-4 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          <Card className="border-slate-800 bg-slate-900/80 text-white shadow-2xl">
            <CardHeader>
              <CardTitle>Preparando panel de revisión</CardTitle>
              <CardDescription className="text-slate-300">Cargando credenciales y cola de documentos...</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </main>
    )
  }

  if (!session) {
    return (
      <main className="min-h-screen bg-slate-950 px-4 py-10 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-center">
          <Card className="max-w-xl border-slate-800 bg-slate-900/80 text-white shadow-2xl">
            <CardHeader>
              <CardTitle>Acceso restringido</CardTitle>
              <CardDescription className="text-slate-300">
                Debes iniciar sesión con una cuenta autorizada para revisar documentos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => router.push("/")} className="gap-2 bg-white text-slate-900 hover:bg-slate-100">
                <ArrowLeft className="h-4 w-4" />
                Ir al inicio
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.12),_transparent_35%),linear-gradient(180deg,_#f8fafc_0%,_#eff6ff_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xl shadow-slate-200/70">
          <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="p-6 sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Panel de revisión institucional
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Revisión de formatos PPP
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
                Aprueba o rechaza formatos con trazabilidad y notificación automática por correo al estudiante.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-slate-500">En revisión</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-950">{stats.waiting}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-slate-500">Con PDF</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-950">{stats.withPdf}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs uppercase tracking-wide text-slate-500">Total cola</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-950">{stats.total}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-950 p-6 text-white lg:border-l lg:border-t-0 sm:p-8">
              <p className="text-xs uppercase tracking-[0.25em] text-sky-300">Sesión activa</p>
              <p className="mt-3 text-2xl font-semibold">{session.nombreCompleto}</p>
              <p className="mt-1 text-sm text-slate-300">{session.email}</p>
              <div className="mt-6 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  <span>Validación de PDF y firma en el backend</span>
                </div>
                <div className="flex items-center gap-2">
                  <MailWarning className="h-4 w-4 text-amber-300" />
                  <span>Notificación por correo al aprobar o rechazar</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock3 className="h-4 w-4 text-sky-300" />
                  <span>Cola actualizada en tiempo real manual</span>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="secondary" onClick={reloadQueue} disabled={refreshing} className="gap-2">
                  <FileText className="h-4 w-4" />
                  {refreshing ? "Actualizando..." : "Actualizar cola"}
                </Button>
                <Button variant="outline" onClick={() => router.push("/")} className="gap-2 bg-transparent text-white hover:bg-white/10 hover:text-white">
                  <ArrowLeft className="h-4 w-4" />
                  Volver al inicio
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {items.length === 0 ? (
            <Card className="lg:col-span-2 border-slate-200 bg-white shadow-sm">
              <CardContent className="flex min-h-[240px] flex-col items-center justify-center text-center">
                <ShieldCheck className="h-12 w-12 text-slate-400" />
                <h2 className="mt-4 text-xl font-semibold text-slate-950">No hay documentos en revisión</h2>
                <p className="mt-2 max-w-md text-sm text-slate-600">
                  Cuando un estudiante cargue correctamente su PDF escaneado, aparecerá aquí para que puedas aprobarlo o rechazarlo.
                </p>
              </CardContent>
            </Card>
          ) : (
            items.map((item) => (
              <Card key={item.codigo} className="border-slate-200 bg-white shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-slate-950">{item.nombre_estudiante}</CardTitle>
                      <CardDescription>{item.codigo}</CardDescription>
                    </div>
                    <Badge className={stateBadgeClass(item.estado)}>{stateBadgeLabel(item.estado)}</Badge>
                  </div>
                  <p className="text-sm text-slate-600">{item.carrera} · Semestre {item.semestre} · {item.tipo_practicas}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Correo institucional</p>
                      <p className="mt-1 break-words text-sm font-medium text-slate-900">{item.email_institucional}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Correo personal</p>
                      <p className="mt-1 break-words text-sm font-medium text-slate-900">{item.correo_personal || "No registrado"}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Fecha de generación</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{formatDateTime(item.fecha_generacion)}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs uppercase tracking-wide text-slate-500">Fecha de escaneo</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{formatDateTime(item.fecha_escaneado)}</p>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label htmlFor={`reason-${item.codigo}`} className="text-sm font-medium text-slate-800">
                      Motivo de rechazo
                    </Label>
                    <textarea
                      id={`reason-${item.codigo}`}
                      rows={4}
                      value={rejectReasons[item.codigo] || item.motivo_rechazo || ""}
                      onChange={(event) => setRejectReasons((previous) => ({ ...previous, [item.codigo]: event.target.value }))}
                      placeholder="Describe por qué se rechaza el documento si aplica."
                      className="min-h-[96px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
                    />
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      onClick={() => handleDecision(item.codigo, "aprobar")}
                      disabled={processingCodigo === item.codigo}
                      className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Aprobar
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => handleDecision(item.codigo, "rechazar")}
                      disabled={processingCodigo === item.codigo}
                      className="gap-2"
                    >
                      <XCircle className="h-4 w-4" />
                      Rechazar
                    </Button>
                  </div>

                  {item.pdf_original_url && (
                    <a
                      href={item.pdf_original_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium text-sky-700 hover:text-sky-800"
                    >
                      <FileText className="h-4 w-4" />
                      Ver PDF generado
                    </a>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {notice && (
          <div
            className={
              notice.kind === "error"
                ? "rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 shadow-sm"
                : notice.kind === "success"
                  ? "rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 shadow-sm"
                  : "rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-900 shadow-sm"
            }
          >
            <div className="flex items-start gap-3">
              {notice.kind === "error" ? (
                <AlertCircle className="mt-0.5 h-5 w-5" />
              ) : notice.kind === "success" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5" />
              ) : (
                <Clock3 className="mt-0.5 h-5 w-5" />
              )}
              <div>
                <p className="font-semibold">{notice.title}</p>
                <p className="text-sm opacity-90">{notice.description}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
