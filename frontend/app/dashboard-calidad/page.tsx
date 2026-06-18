"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Database,
  FileCheck2,
  FileStack,
  Gauge,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ShieldAlert,
  TrendingUp,
  Users,
  ClipboardList,
  ChevronDown,
  Folder,
  ChevronRight,
  FileText,
  XCircle,
  Eye,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarInset,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

// ── Types ──────────────────────────────────────────────────
type PeriodKey = "semana" | "mes" | "año"
type SectionId = "dashboard" | "repositorio"

type QualitySession = {
  username?: string
  nombreCompleto?: string
  role?: string
  userRole?: string
  userType?: string
  isStaff?: boolean
  isSuperuser?: boolean
} | null

// ── Mock data ──────────────────────────────────────────────
const EJES_CAC = [
  { id: "curriculo", label: "Currículo", color: "#1d4ed8" },
  { id: "docencia", label: "Docencia", color: "#0f766e" },
  { id: "investigacion", label: "Investigación", color: "#7c3aed" },
  { id: "vinculacion", label: "Vinculación", color: "#f59e0b" },
  { id: "funciones", label: "Funciones", color: "#ef4444" },
]

const DOCUMENTOS_MOCK = [
  { id: 1, nombre: "syllabus-programacion.pdf", usuario: "Dr. Andrés Mendoza", facultad: "Ingeniería", eje: "curriculo", estado: "aprobado", fecha: "Hoy, 11:32", archivo_url: null },
  { id: 2, nombre: "plan-tutorias-2026.pdf", usuario: "MSc. Laura Chávez", facultad: "Educación", eje: "docencia", estado: "aprobado", fecha: "Hoy, 10:15", archivo_url: null },
  { id: 3, nombre: "informe-investigacion.pdf", usuario: "PhD. Carlos Vera", facultad: "Ingeniería", eje: "investigacion", estado: "rechazado", fecha: "Hoy, 09:45", archivo_url: null },
  { id: 4, nombre: "proyecto-vinculacion.pdf", usuario: "MSc. Ana Ruiz", facultad: "Administración", eje: "vinculacion", estado: "pendiente", fecha: "Ayer, 16:30", archivo_url: null },
  { id: 5, nombre: "malla-curricular-2026.pdf", usuario: "Dr. Pedro Sánchez", facultad: "Derecho", eje: "curriculo", estado: "aprobado", fecha: "Ayer, 14:20", archivo_url: null },
  { id: 6, nombre: "evaluacion-desempeno.pdf", usuario: "MSc. Rosa Flores", facultad: "Salud", eje: "docencia", estado: "rechazado", fecha: "Ayer, 11:10", archivo_url: null },
  { id: 7, nombre: "convenio-movilidad.pdf", usuario: "PhD. Marco Torres", facultad: "Educación", eje: "funciones", estado: "aprobado", fecha: "Ayer, 09:00", archivo_url: null },
  { id: 8, nombre: "perfil-egreso-ingenieria.pdf", usuario: "Dr. Andrés Mendoza", facultad: "Ingeniería", eje: "curriculo", estado: "rechazado", fecha: "26/05/2026", archivo_url: null },
  { id: 9, nombre: "practicas-preprofesionales.pdf", usuario: "MSc. Laura Chávez", facultad: "Educación", eje: "vinculacion", estado: "aprobado", fecha: "25/05/2026", archivo_url: null },
  { id: 10, nombre: "etica-transparencia.pdf", usuario: "Dr. Carlos Vera", facultad: "Ingeniería", eje: "funciones", estado: "aprobado", fecha: "24/05/2026", archivo_url: null },
  { id: 11, nombre: "tac-herramientas.pdf", usuario: "MSc. Ana Ruiz", facultad: "Administración", eje: "curriculo", estado: "pendiente", fecha: "23/05/2026", archivo_url: null },
  { id: 12, nombre: "seguimiento-graduados.pdf", usuario: "PhD. Rosa Flores", facultad: "Salud", eje: "docencia", estado: "aprobado", fecha: "22/05/2026", archivo_url: null },
]

const CARPETAS_REPO = [
  { id: "curriculo", label: "Currículo", subs: ["Perfil de Egreso", "Proyecto Curricular", "Malla Curricular", "Syllabus", "Metodología", "Prácticas Formativas", "TAC"] },
  { id: "docencia", label: "Docencia", subs: ["Afinidad", "Titularidad", "Evaluación", "Tutorías", "Habilidades Blandas", "Seguimiento", "Graduados"] },
  { id: "investigacion", label: "Investigación", subs: ["Gestión", "Producción", "Interdisciplinariedad"] },
  { id: "vinculacion", label: "Vinculación", subs: ["Planificación", "Transferencia", "Prácticas"] },
  { id: "funciones", label: "Funciones", subs: ["Planificación", "Calidad", "Ética", "Internacionalización", "Infraestructura"] },
]

const CHART_CONFIG: ChartConfig = {
  documentos: { label: "Documentos", color: "hsl(221 83% 53%)" },
  aprobados: { label: "Aprobados", color: "hsl(142 72% 29%)" },
  rechazados: { label: "Rechazados", color: "hsl(0 84% 60%)" },
}

// ── Helpers ─────────────────────────────────────────────────
function getStoredSession(): QualitySession {
  if (typeof window === "undefined") return null
  try {
    return JSON.parse(window.localStorage.getItem("uleam-session") || "null")
  } catch {
    return null
  }
}

function formatNum(n: number) { return new Intl.NumberFormat("es-EC").format(n) }

function getStatusBadge(estado: string) {
  switch (estado) {
    case "aprobado": return { label: "Aprobado", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" }
    case "rechazado": return { label: "Rechazado", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300" }
    default: return { label: "Pendiente", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" }
  }
}

// ── Page Component ──────────────────────────────────────────
function DashboardCalidadContent() {
  const router = useRouter()
  const [session, setSession] = useState<QualitySession>(null)
  const [period, setPeriod] = useState<PeriodKey>("mes")
  const [activeSection, setActiveSection] = useState<SectionId>("dashboard")
  const [topFolder, setTopFolder] = useState(CARPETAS_REPO[0].label)
  const [subFolder, setSubFolder] = useState(CARPETAS_REPO[0].subs[0])

  useEffect(() => {
    const stored = getStoredSession()
    const role = stored?.role || stored?.userRole
    if (!stored || role !== "calidad") { router.replace("/"); return }
    setSession(stored)
  }, [router])

  // ── Derived stats ──
  const docs = DOCUMENTOS_MOCK
  const total = docs.length
  const aprobados = docs.filter(d => d.estado === "aprobado").length
  const rechazados = docs.filter(d => d.estado === "rechazado").length
  const pendientes = docs.filter(d => d.estado === "pendiente").length
  const tasaAprobacion = total ? Math.round(aprobados / total * 100) : 0

  const docsPorEje = EJES_CAC.map(eje => {
    const d = docs.filter(x => x.eje === eje.id)
    return {
      ...eje,
      total: d.length,
      aprobados: d.filter(x => x.estado === "aprobado").length,
      rechazados: d.filter(x => x.estado === "rechazado").length,
      pendientes: d.filter(x => x.estado === "pendiente").length,
    }
  })

  const docsPorUsuario = Object.entries(
    docs.reduce((acc, d) => {
      acc[d.usuario] = (acc[d.usuario] || 0) + 1
      return acc
    }, {} as Record<string, number>)
  ).sort((a, b) => b[1] - a[1])

  const activities = docs.slice(0, 8)

  // ── Repo filtered docs ──
  const repoDocs = docs.filter(d => {
    const folderData = CARPETAS_REPO.find(f => f.label === topFolder)
    return folderData && d.eje === folderData.id
  })

  const userLabel = session?.nombreCompleto || session?.username || "Calidad ULEAM"
  const initials = userLabel.split(" ").filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join("") || "CA"

  if (!session) return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50">
      <Card className="border-slate-200 shadow-sm"><CardContent className="px-6 py-5 text-center"><p className="text-slate-600">Autenticando...</p></CardContent></Card>
    </main>
  )

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <SidebarProvider defaultOpen>
        <Sidebar className="border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <SidebarContent>
            <SidebarGroup className="p-4 pb-2">
              <div className="space-y-1 px-1 py-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-500">Calidad ULEAM</p>
                <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">Panel de validación</p>
              </div>
            </SidebarGroup>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {[
                    { id: "dashboard" as SectionId, label: "Dashboard", icon: LayoutDashboard },
                    { id: "repositorio" as SectionId, label: "Repositorio", icon: Folder },
                  ].map(item => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={activeSection === item.id}
                        onClick={() => {
                          setActiveSection(item.id)
                          document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }}
                        className={cn("justify-start rounded-xl px-3 py-2.5", activeSection === item.id && "shadow-sm")}
                      >
                        <item.icon /><span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset>
          {/* ── HEADER ── */}
          <header className="border-b border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="lg:hidden" />
                <Image src="/uleam.png" alt="ULEAM" width={44} height={44} className="object-contain" priority />
                <div>
                  <h1 className="text-lg font-semibold tracking-tight">Validación Documental</h1>
                  <p className="text-xs text-muted-foreground">Sistema de Aseguramiento de Calidad ULEAM</p>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
                    <Avatar className="size-8"><AvatarFallback className="bg-primary/10 text-xs font-semibold">{initials}</AvatarFallback></Avatar>
                    <span className="hidden sm:inline font-medium">{userLabel}</span>
                    <ChevronDown className="size-4 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => { window.localStorage.removeItem("uleam-session"); router.replace("/") }} className="text-destructive">
                    <LogOut className="mr-2 size-4" /> Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main id="dashboard" className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
            {/* ── METRICS ── */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { title: "Procesados", value: formatNum(total), subtitle: "Documentos totales", icon: FileStack, color: "text-blue-600" },
                { title: "Aprobados", value: formatNum(aprobados), subtitle: `${tasaAprobacion}% del total`, icon: CheckCircle2, color: "text-emerald-600" },
                { title: "Rechazados", value: formatNum(rechazados), subtitle: `${100 - tasaAprobacion}% del total`, icon: XCircle, color: "text-rose-600" },
                { title: "Usuarios activos", value: formatNum(docsPorUsuario.length), subtitle: "Docentes que subieron docs", icon: Users, color: "text-violet-600" },
              ].map(m => (
                <Card key={m.title} className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm text-muted-foreground">{m.title}</p>
                        <p className="text-2xl font-semibold tracking-tight">{m.value}</p>
                        <p className="text-xs text-muted-foreground">{m.subtitle}</p>
                      </div>
                      <div className={cn("flex size-10 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800", m.color)}>
                        <m.icon className="size-5" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* ── PERIOD SELECTOR ── */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Checklist CAC por eje</h2>
                <p className="text-sm text-muted-foreground">Documentos agrupados por eje de aseguramiento de calidad</p>
              </div>
              <Tabs value={period} onValueChange={v => setPeriod(v as PeriodKey)}>
                <TabsList className="grid w-[260px] grid-cols-3 rounded-full">
                  <TabsTrigger value="semana" className="rounded-full">Semana</TabsTrigger>
                  <TabsTrigger value="mes" className="rounded-full">Mes</TabsTrigger>
                  <TabsTrigger value="año" className="rounded-full">Año</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* ── CHART BY EJE ── */}
            <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
              <CardContent className="p-5">
                <ChartContainer config={CHART_CONFIG} className="h-[280px] w-full">
                  <BarChart data={docsPorEje} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={13} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} />
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <Bar dataKey="total" radius={[8, 8, 0, 0]} name="documentos">
                      {docsPorEje.map(e => <Cell key={e.id} fill={e.color} />)}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* ── EJE CARDS ── */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {docsPorEje.map(eje => (
                <Card key={eje.id} className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                  <CardHeader className="pb-2 pt-4">
                    <div className="flex items-center gap-2">
                      <div className="size-3 rounded-full" style={{ backgroundColor: eje.color }} />
                      <CardTitle className="text-sm">{eje.label}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-semibold">{eje.total}</span></div>
                      <div className="flex justify-between"><span className="text-emerald-600">Aprobados</span><span>{eje.aprobados}</span></div>
                      <div className="flex justify-between"><span className="text-rose-600">Rechazados</span><span>{eje.rechazados}</span></div>
                      <div className="flex justify-between"><span className="text-amber-600">Pendientes</span><span>{eje.pendientes}</span></div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* ── TWO-COLUMN: PIE + ACTIVITY ── */}
            <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
              <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                <CardHeader className="pb-3 pt-4">
                  <CardTitle className="flex items-center gap-2 text-base"><PieChart className="size-4" /> Distribución general</CardTitle>
                </CardHeader>
                <CardContent>
                  <ChartContainer config={CHART_CONFIG} className="h-[200px] w-full">
                    <PieChart>
                      <Pie data={[
                        { name: "Aprobados", value: aprobados, fill: "#16a34a" },
                        { name: "Rechazados", value: rechazados, fill: "#dc2626" },
                        { name: "Pendientes", value: pendientes, fill: "#f59e0b" },
                      ]} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={4}>
                        {[0,1,2].map(i => <Cell key={i} fill={["#16a34a","#dc2626","#f59e0b"][i]} />)}
                      </Pie>
                      <ChartLegend content={<ChartLegendContent />} />
                    </PieChart>
                  </ChartContainer>
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                <CardHeader className="pb-3 pt-4">
                  <CardTitle className="flex items-center gap-2 text-base"><ClipboardList className="size-4" /> Actividad reciente</CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 dark:bg-slate-900/60">
                          <TableHead>Documento</TableHead>
                          <TableHead>Usuario</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="text-right">Fecha</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activities.map(row => (
                          <TableRow key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                            <TableCell className="font-medium text-sm">{row.nombre}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{row.usuario}</TableCell>
                            <TableCell><Badge className={cn("capitalize", getStatusBadge(row.estado).cls)}>{getStatusBadge(row.estado).label}</Badge></TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground">{row.fecha}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* ── REPOSITORIO CON GRÁFICOS ── */}
            <Card id="repositorio" className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><Database className="size-4" /> Repositorio institucional</CardTitle>
                <CardDescription>Documentos organizados por eje del checklist CAC con análisis visual</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                  <aside className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Ejes CAC</p>
                    {CARPETAS_REPO.map(f => {
                      const ejeColor = EJES_CAC.find(e => e.id === f.id)?.color || "#666"
                      return (
                        <div key={f.id} className="mb-2">
                          <button
                            onClick={() => { setTopFolder(f.label); setSubFolder(f.subs[0]) }}
                            className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800", topFolder === f.label && "bg-slate-100 font-medium dark:bg-slate-800")}
                          >
                            <div className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: ejeColor }} />
                            <span>{f.label}</span>
                          </button>
                          {f.subs.map(s => (
                            <button
                              key={s}
                              onClick={() => { setTopFolder(f.label); setSubFolder(s) }}
                              className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1 pl-8 text-xs hover:bg-slate-100 dark:hover:bg-slate-800", topFolder === f.label && subFolder === s && "bg-slate-100 font-medium dark:bg-slate-800")}
                            >
                              <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
                              <span>{s}</span>
                            </button>
                          ))}
                        </div>
                      )
                    })}
                  </aside>

                  <section className="md:col-span-3 space-y-4">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <span>Repositorio</span>
                      <ChevronRight className="size-3" /><span className="font-medium text-foreground">{topFolder}</span>
                      <ChevronRight className="size-3" /><span>{subFolder}</span>
                    </div>

                    {(() => {
                      const folderDef = CARPETAS_REPO.find(f => f.label === topFolder)
                      if (!folderDef) return null

                      // Stats per subfolder in this eje
                      const subStats = folderDef.subs.map((sub, subIdx) => {
                        const ejeDocs = docs.filter(d => d.eje === folderDef.id)
                        const assigned = ejeDocs.filter((_, i) => i % folderDef.subs.length === subIdx)
                        const approved = assigned.filter(d => d.estado === "aprobado").length
                        const rejected = assigned.filter(d => d.estado === "rechazado").length
                        return { name: sub, total: assigned.length, approved, rejected, pending: assigned.length - approved - rejected }
                      })

                      const totalEje = subStats.reduce((s, x) => s + x.total, 0)
                      const approvedEje = subStats.reduce((s, x) => s + x.approved, 0)
                      const rejectedEje = subStats.reduce((s, x) => s + x.rejected, 0)
                      const pendingEje = totalEje - approvedEje - rejectedEje
                      const color = EJES_CAC.find(e => e.id === folderDef.id)?.color || "#666"

                      return (
                        <>
                          {/* Stats cards for this eje */}
                          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                            {[
                              { label: "Total eje", value: totalEje, color: "text-foreground" },
                              { label: "Aprobados", value: approvedEje, color: "text-emerald-600" },
                              { label: "Rechazados", value: rejectedEje, color: "text-rose-600" },
                              { label: "Pendientes", value: pendingEje, color: "text-amber-600" },
                            ].map(m => (
                              <div key={m.label} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950">
                                <p className="text-xs text-muted-foreground">{m.label}</p>
                                <p className={cn("text-xl font-semibold", m.color)}>{m.value}</p>
                              </div>
                            ))}
                          </div>

                          {/* Charts row */}
                          <div className="grid gap-4 lg:grid-cols-2">
                            {/* Pie: distribution by status */}
                            <Card className="border-slate-200 shadow-none dark:border-slate-700">
                              <CardHeader className="pb-2 pt-3">
                                <CardTitle className="text-sm">Distribución por estado</CardTitle>
                              </CardHeader>
                              <CardContent className="pb-3">
                                <ChartContainer config={CHART_CONFIG} className="h-[180px] w-full">
                                  <PieChart>
                                    <Pie data={[
                                      { name: "Aprobados", value: approvedEje || 1, fill: "#16a34a" },
                                      { name: "Rechazados", value: rejectedEje || 1, fill: "#dc2626" },
                                      { name: "Pendientes", value: pendingEje || 1, fill: "#f59e0b" },
                                    ]} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={3}>
                                      <Cell fill="#16a34a" /><Cell fill="#dc2626" /><Cell fill="#f59e0b" />
                                    </Pie>
                                    <ChartLegend content={<ChartLegendContent />} />
                                  </PieChart>
                                </ChartContainer>
                              </CardContent>
                            </Card>

                            {/* Bar: docs per subfolder */}
                            <Card className="border-slate-200 shadow-none dark:border-slate-700">
                              <CardHeader className="pb-2 pt-3">
                                <CardTitle className="text-sm">Documentos por subcarpeta</CardTitle>
                              </CardHeader>
                              <CardContent className="pb-3">
                                <ChartContainer config={CHART_CONFIG} className="h-[180px] w-full">
                                  <BarChart data={subStats.filter(s => s.total > 0)} margin={{ left: 0, right: 4, top: 4 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={10} interval={0} angle={-20} textAnchor="end" height={40} />
                                    <YAxis tickLine={false} axisLine={false} fontSize={11} width={24} />
                                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                                    <Bar dataKey="total" radius={[6, 6, 0, 0]} fill={color}>
                                      {subStats.filter(s => s.total > 0).map((_, i) => <Cell key={i} fill={color} fillOpacity={0.8 - i * 0.12} />)}
                                    </Bar>
                                  </BarChart>
                                </ChartContainer>
                              </CardContent>
                            </Card>
                          </div>

                          {/* File list for selected subfolder */}
                          <div>
                            <p className="mb-2 text-sm font-medium">{subFolder}</p>
                            {(() => {
                              const subDocs = repoDocs
                              if (subDocs.length === 0) {
                                return (
                                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-8 text-sm text-muted-foreground">
                                    <Folder className="mb-2 size-6" />
                                    No hay documentos en esta subcarpeta
                                  </div>
                                )
                              }
                              return (
                                <div className="space-y-1.5">
                                  {subDocs.map(doc => (
                                    <div key={doc.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                                      <div className="flex items-center gap-3 min-w-0">
                                        <FileText className="size-5 shrink-0 text-muted-foreground" />
                                        <div className="min-w-0">
                                          <p className="truncate text-sm font-medium">{doc.nombre}</p>
                                          <p className="text-xs text-muted-foreground">{doc.usuario} · {doc.fecha}</p>
                                        </div>
                                      </div>
                                      <Badge className={cn("shrink-0", getStatusBadge(doc.estado).cls)}>{getStatusBadge(doc.estado).label}</Badge>
                                    </div>
                                  ))}
                                </div>
                              )
                            })()}
                          </div>
                        </>
                      )
                    })()}
                  </section>
                </div>
              </CardContent>
            </Card>

            {/* ── FOOTER ── */}
            <footer className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-muted-foreground dark:border-slate-800">
              <span>Universidad Laica Eloy Alfaro de Manabí</span>
              <span>Validación Documental v1.0</span>
            </footer>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}

export default function DashboardCalidadPage() {
  return <DashboardCalidadContent />
}
