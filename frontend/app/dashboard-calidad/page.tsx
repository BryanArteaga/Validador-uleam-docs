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
  LineChart as LineChartIcon,
  ListChecks,
  LogOut,
  Settings2,
  ShieldAlert,
  TrendingUp,
  Users,
  ClipboardList,
  ChevronDown,
  Folder,
  ChevronRight,
  FileText,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts"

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

type PeriodKey = "semana" | "mes" | "año"
type AlertTone = "success" | "warning"
type ActivityStatus = "aprobado" | "rechazado" | "pendiente"
type SectionId = "dashboard" | "validaciones" | "estadisticas" | "repositorio" | "configuracion"

type QualitySession = {
  username?: string
  nombreCompleto?: string
  role?: "student" | "teacher" | "calidad"
  userRole?: "student" | "teacher" | "calidad"
  userType?: "ESTUDIANTE" | "DOCENTE" | "DESCONOCIDO"
  isStaff?: boolean
  isSuperuser?: boolean
} | null

const navItems: { id: SectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "validaciones", label: "Validaciones", icon: ListChecks },
  { id: "estadisticas", label: "Estadísticas", icon: BarChart3 },
  { id: "repositorio", label: "Repositorio", icon: Folder },
  { id: "configuracion", label: "Configuración", icon: Settings2 },
]

const mockData = {
  metrics: {
    totalProcesados: 1250,
    aprobados: 1087,
    rechazados: 163,
    precision: 94,
    usuariosActivos: 48,
    tiempoPromedio: 6.4,
  },
  alerts: [
    {
      tone: "warning" as const,
      title: "Más rechazos en Ingeniería",
      description: "Se observó un repunte leve en documentos revisados durante el periodo actual.",
      badge: "Atención",
    },
    {
      tone: "warning" as const,
      title: "OCR con baja calidad",
      description: "Doce documentos llegaron con escaneo deficiente y requieren revisión manual.",
      badge: "OCR",
    },
    {
      tone: "success" as const,
      title: "Sistema estable",
      description: "La operación documental se mantiene estable y con control institucional activo.",
      badge: "OK",
    },
    {
      tone: "success" as const,
      title: "Sincronización institucional",
      description: "Las validaciones aprobadas ya quedaron registradas correctamente.",
      badge: "Sync",
    },
  ],
  periods: {
    semana: {
      summaryLabel: "Últimos 7 días",
      faculties: [
        { name: "Ingeniería", documentos: 182, color: "#1d4ed8" },
        { name: "Educación", documentos: 156, color: "#0f766e" },
        { name: "Administración", documentos: 138, color: "#f59e0b" },
        { name: "Derecho", documentos: 94, color: "#7c3aed" },
        { name: "Salud", documentos: 121, color: "#ef4444" },
      ],
      approvalSplit: [
        { name: "Aprobados", value: 87, fill: "#16a34a" },
        { name: "Rechazados", value: 13, fill: "#dc2626" },
      ],
      validations: [
        { label: "Lun", validados: 72, aprobados: 61 },
        { label: "Mar", validados: 88, aprobados: 73 },
        { label: "Mié", validados: 95, aprobados: 79 },
        { label: "Jue", validados: 104, aprobados: 91 },
        { label: "Vie", validados: 112, aprobados: 94 },
        { label: "Sáb", validados: 66, aprobados: 55 },
        { label: "Dom", validados: 49, aprobados: 41 },
      ],
      recentActivity: [
        { documento: "memorando-d1.pdf", usuario: "Secretaría Ingeniería", facultad: "Ingeniería", estado: "aprobado" as ActivityStatus, fecha: "Hoy, 09:40" },
        { documento: "horario_docente-fes-08.pdf", usuario: "Coordinación Educación", facultad: "Educación", estado: "pendiente" as ActivityStatus, fecha: "Hoy, 08:55" },
        { documento: "calendario-2026-1.pdf", usuario: "Dirección Académica", facultad: "Administración", estado: "rechazado" as ActivityStatus, fecha: "Ayer, 17:12" },
        { documento: "acta-comite-derecho.pdf", usuario: "Comité Académico", facultad: "Derecho", estado: "aprobado" as ActivityStatus, fecha: "Ayer, 15:30" },
      ],
    },
    mes: {
      summaryLabel: "Últimos 30 días",
      faculties: [
        { name: "Ingeniería", documentos: 742, color: "#1d4ed8" },
        { name: "Educación", documentos: 684, color: "#0f766e" },
        { name: "Administración", documentos: 513, color: "#f59e0b" },
        { name: "Derecho", documentos: 302, color: "#7c3aed" },
        { name: "Salud", documentos: 456, color: "#ef4444" },
      ],
      approvalSplit: [
        { name: "Aprobados", value: 89, fill: "#16a34a" },
        { name: "Rechazados", value: 11, fill: "#dc2626" },
      ],
      validations: [
        { label: "Sem 1", validados: 284, aprobados: 251 },
        { label: "Sem 2", validados: 318, aprobados: 282 },
        { label: "Sem 3", validados: 361, aprobados: 324 },
        { label: "Sem 4", validados: 397, aprobados: 350 },
      ],
      recentActivity: [
        { documento: "consolidado-mensual-ingenieria.pdf", usuario: "Vicerrectorado", facultad: "Ingeniería", estado: "aprobado" as ActivityStatus, fecha: "Hoy, 11:05" },
        { documento: "reporte-calidad-educacion.pdf", usuario: "Aseguramiento de Calidad", facultad: "Educación", estado: "aprobado" as ActivityStatus, fecha: "Hoy, 10:28" },
        { documento: "expediente-administracion.pdf", usuario: "Secretaría General", facultad: "Administración", estado: "pendiente" as ActivityStatus, fecha: "Ayer, 16:10" },
        { documento: "informe-salud-2026.pdf", usuario: "Coordinación Salud", facultad: "Salud", estado: "rechazado" as ActivityStatus, fecha: "Ayer, 13:42" },
      ],
    },
    año: {
      summaryLabel: "Últimos 12 meses",
      faculties: [
        { name: "Ingeniería", documentos: 2940, color: "#1d4ed8" },
        { name: "Educación", documentos: 2710, color: "#0f766e" },
        { name: "Administración", documentos: 2195, color: "#f59e0b" },
        { name: "Derecho", documentos: 1286, color: "#7c3aed" },
        { name: "Salud", documentos: 1832, color: "#ef4444" },
      ],
      approvalSplit: [
        { name: "Aprobados", value: 91, fill: "#16a34a" },
        { name: "Rechazados", value: 9, fill: "#dc2626" },
      ],
      validations: [
        { label: "Ene", validados: 420, aprobados: 381 },
        { label: "Feb", validados: 465, aprobados: 423 },
        { label: "Mar", validados: 512, aprobados: 466 },
        { label: "Abr", validados: 538, aprobados: 488 },
        { label: "May", validados: 571, aprobados: 522 },
        { label: "Jun", validados: 610, aprobados: 555 },
        { label: "Jul", validados: 623, aprobados: 569 },
        { label: "Ago", validados: 648, aprobados: 593 },
        { label: "Sep", validados: 702, aprobados: 645 },
        { label: "Oct", validados: 731, aprobados: 668 },
        { label: "Nov", validados: 768, aprobados: 703 },
        { label: "Dic", validados: 815, aprobados: 748 },
      ],
      recentActivity: [
        { documento: "informe-gestion-anual.pdf", usuario: "Rectorado", facultad: "Administración", estado: "aprobado" as ActivityStatus, fecha: "01/05/2026" },
        { documento: "matriz-calidad-uleam.pdf", usuario: "Dirección de Calidad", facultad: "Educación", estado: "aprobado" as ActivityStatus, fecha: "28/04/2026" },
        { documento: "convenio-institucional.pdf", usuario: "Comité Académico", facultad: "Derecho", estado: "pendiente" as ActivityStatus, fecha: "27/04/2026" },
        { documento: "reporte-ocr-salud.pdf", usuario: "Secretaría Salud", facultad: "Salud", estado: "rechazado" as ActivityStatus, fecha: "26/04/2026" },
      ],
    },
  },
} as const

const chartConfig: ChartConfig = {
  documentos: { label: "Documentos procesados", color: "hsl(221 83% 53%)" },
  aprobados: { label: "Aprobados", color: "hsl(142 72% 29%)" },
  rechazados: { label: "Rechazados", color: "hsl(0 84% 60%)" },
  validados: { label: "Validados", color: "hsl(221 83% 53%)" },
  aprobadosLinea: { label: "Aprobados", color: "hsl(160 84% 39%)" },
}

function getStoredSession(): QualitySession {
  if (typeof window === "undefined") return null
  const raw = window.localStorage.getItem("uleam-session")
  if (!raw) return null
  try {
    return JSON.parse(raw) as QualitySession
  } catch {
    return null
  }
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("es-EC").format(value)
}

function getAlertStyles(tone: AlertTone) {
  return tone === "warning"
    ? { border: "border-amber-500/20", bg: "bg-amber-500/5", text: "text-amber-700 dark:text-amber-300", icon: AlertTriangle }
    : { border: "border-emerald-500/20", bg: "bg-emerald-500/5", text: "text-emerald-700 dark:text-emerald-300", icon: CheckCircle2 }
}

function getStatusStyles(status: ActivityStatus) {
  switch (status) {
    case "aprobado":
      return { label: "Aprobado", className: "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300" }
    case "rechazado":
      return { label: "Rechazado", className: "bg-rose-500/15 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300" }
    default:
      return { label: "Pendiente", className: "bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300" }
  }
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
}

function QualityDashboardPageContent() {
  const router = useRouter()
  const [session, setSession] = useState<QualitySession>(null)
  const [period, setPeriod] = useState<PeriodKey>("mes")
  const [activeSection, setActiveSection] = useState<SectionId>("dashboard")
  // Repositorio por carpetas (estructura simplificada y documentos de ejemplo)
  const folderStructure = [
    { id: "perfil", label: "Perfil de egreso", subs: ["Documentos", "Políticas", "Evidencias"] },
    { id: "proyecto", label: "Proyecto curricular", subs: ["Proyecto", "Lineamientos", "Mejoras"] },
    { id: "malla", label: "Malla curricular", subs: ["Mallas", "Aplicación", "Evaluación"] },
    { id: "syllabus", label: "Syllabus", subs: ["Syllabus", "Políticas", "Difusión"] },
    { id: "metodologia", label: "Metodología & Recursos", subs: ["Metodologías", "Recursos", "Registros"] },
    { id: "practicas", label: "Prácticas formativas", subs: ["Planificación", "Instrumentos", "Resultados"] },
    { id: "tac", label: "Tecnologías (TAC)", subs: ["Entornos", "Capacitación", "Resultados"] },
  ]

  const [selectedTopFolder, setSelectedTopFolder] = useState<string>(folderStructure[0].label)
  const [selectedSubfolder, setSelectedSubfolder] = useState<string>(folderStructure[0].subs[0])

  const [repositoryDocs, setRepositoryDocs] = useState(() => {
    // documentos de ejemplo, sin necesidad de estar validados
    return [
      { id: 1, nombre: "memorando-contrato.pdf", carpeta: folderStructure[0].label, subcarpeta: folderStructure[0].subs[0], fecha_subida: "2026-05-01T09:15:00", estado_validacion: "aprobado", firmas_detectadas: 1, sellos_detectados: 0 },
      { id: 2, nombre: "politica-seguimiento.pdf", carpeta: folderStructure[1].label, subcarpeta: folderStructure[1].subs[1], fecha_subida: "2026-04-20T11:05:00", estado_validacion: "pendiente", firmas_detectadas: 0, sellos_detectados: 0 },
      { id: 3, nombre: "malla-2026.pdf", carpeta: folderStructure[2].label, subcarpeta: folderStructure[2].subs[0], fecha_subida: "2026-03-12T14:22:00", estado_validacion: "rechazado", firmas_detectadas: 0, sellos_detectados: 1 },
      { id: 4, nombre: "syllabus-materia-x.pdf", carpeta: folderStructure[3].label, subcarpeta: folderStructure[3].subs[0], fecha_subida: "2026-02-28T08:00:00", estado_validacion: "aprobado", firmas_detectadas: 1, sellos_detectados: 1 },
      { id: 5, nombre: "plan-practicas.pdf", carpeta: folderStructure[5].label, subcarpeta: folderStructure[5].subs[0], fecha_subida: "2026-01-15T10:30:00", estado_validacion: "aprobado", firmas_detectadas: 2, sellos_detectados: 0 },
      { id: 6, nombre: "reporte-tac.pdf", carpeta: folderStructure[6].label, subcarpeta: folderStructure[6].subs[2], fecha_subida: "2026-04-02T16:40:00", estado_validacion: "pendiente", firmas_detectadas: 0, sellos_detectados: 0 },
    ]
  })

  function isInSelectedFolder(doc: any, top: string, sub: string) {
    return doc.carpeta === top && doc.subcarpeta === sub
  }
  useEffect(() => {
    const stored = getStoredSession()
    const role = stored?.role || stored?.userRole

    if (!stored || role !== "calidad") {
      router.replace("/")
      return
    }

    setSession(stored)
  }, [router])

  const currentPeriod = mockData.periods[period]
  const approvalRate = Math.round((mockData.metrics.aprobados / mockData.metrics.totalProcesados) * 100)
  const rejectionRate = 100 - approvalRate
  const metricCards = [
    {
      title: "Procesados",
      value: formatNumber(mockData.metrics.totalProcesados),
      subtitle: "Documentos validados",
      icon: FileStack,
    },
    {
      title: "Aprobados",
      value: formatNumber(mockData.metrics.aprobados),
      subtitle: `${approvalRate}% del total`,
      icon: FileCheck2,
    },
    {
      title: "Rechazados",
      value: formatNumber(mockData.metrics.rechazados),
      subtitle: `${rejectionRate}% observados`,
      icon: ShieldAlert,
    },
    {
      title: "Precisión",
      value: `${mockData.metrics.precision}%`,
      subtitle: "Validación automatizada",
      icon: Gauge,
    },
    {
      title: "Usuarios activos",
      value: formatNumber(mockData.metrics.usuariosActivos),
      subtitle: "Operación actual",
      icon: Users,
    },
    {
      title: "Tiempo medio",
      value: `${mockData.metrics.tiempoPromedio} min`,
      subtitle: "Por documento",
      icon: Clock3,
    },
  ]
  const userLabel = session?.nombreCompleto || session?.username || "Dirección de Aseguramiento de Calidad"
  const initials = userLabel
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "AC"

  const handleLogout = () => {
    window.localStorage.removeItem("uleam-session")
    router.replace("/")
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="px-6 py-5 text-center">
            <p className="text-slate-600">Autenticando...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <SidebarProvider defaultOpen>
        <Sidebar className="border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <SidebarContent className="bg-white dark:bg-slate-950">
            <SidebarGroup className="p-4 pb-2">
              <div className="space-y-1 px-1 py-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-500">Aseguramiento de Calidad</p>
                <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">Panel institucional ULEAM</p>
              </div>
            </SidebarGroup>
            <SidebarSeparator />
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu className="gap-1.5">
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={activeSection === item.id}
                        onClick={() => {
                          setActiveSection(item.id)
                          scrollToSection(item.id)
                        }}
                        className={cn("justify-start rounded-xl px-3 py-2.5", activeSection === item.id && "shadow-sm")}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="bg-slate-50 dark:bg-slate-950">
          <div className="border-b border-blue-900 bg-slate-950 shadow-sm">
            <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="text-white hover:bg-white/10 hover:text-white lg:hidden" />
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
                <div className="space-y-1">
                  <div className="space-y-0.5">
                    <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Dashboard Institucional</h1>
                    <p className="text-sm text-slate-200 sm:text-[15px]">
                      Sistema Inteligente de Validación Documental ULEAM.
                    </p>
                  </div>
                </div>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-left text-white shadow-sm transition-colors hover:bg-white/15">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-white/15 text-xs font-semibold text-white">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden min-w-0 sm:block">
                      <p className="truncate text-sm font-semibold">{userLabel}</p>
                      <p className="text-xs text-slate-200">Aseguramiento de Calidad</p>
                    </div>
                    <ChevronDown className="size-4 text-slate-200" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                    <LogOut className="mr-2 size-4" />
                    Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
            <section id="estadisticas" className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-600 dark:text-slate-300">
                  <BarChart3 className="size-3.5" />
                  Métricas generales
                </div>
                <p className="text-muted-foreground max-w-2xl text-sm leading-6">
                  Resumen breve del comportamiento institucional en el periodo seleccionado.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                {metricCards.map((metric) => {
                  const Icon = metric.icon

                  return (
                    <Card key={metric.title} className="border-slate-200 bg-white/95 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-950/80">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-muted-foreground text-sm font-medium">{metric.title}</p>
                            <p className="text-2xl font-semibold tracking-tight">{metric.value}</p>
                            <p className="text-muted-foreground text-sm">{metric.subtitle}</p>
                          </div>
                          <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-2xl">
                            <Icon className="size-5" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </section>

            <section id="validaciones" className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950/80 sm:p-6">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-600 dark:text-slate-300">
                    <TrendingUp className="size-3.5" />
                    Tendencia institucional
                  </div>
                  <p className="text-muted-foreground max-w-2xl text-sm leading-6">
                    Corte resumido por periodo con enfoque de presentación académica.
                  </p>
                </div>
                <Tabs value={period} onValueChange={(value) => setPeriod(value as PeriodKey)} className="w-full xl:w-auto">
                  <TabsList className="grid w-full grid-cols-3 rounded-full p-1 xl:w-[330px]">
                    <TabsTrigger value="semana" className="rounded-full">Semana</TabsTrigger>
                    <TabsTrigger value="mes" className="rounded-full">Mes</TabsTrigger>
                    <TabsTrigger value="año" className="rounded-full">Año</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="grid gap-4 xl:grid-cols-[1.4fr_0.9fr]">
                <Card className="border-slate-200 bg-slate-50/70 shadow-none dark:border-slate-800 dark:bg-slate-900/20">
                  <CardHeader className="pb-3 pt-4">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <BarChart3 className="size-4 text-sky-600" />
                      Documentos por facultad
                    </CardTitle>
                    <CardDescription>{currentPeriod.summaryLabel}</CardDescription>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <ChartContainer config={chartConfig} className="h-[260px] w-full">
                      <BarChart data={[...currentPeriod.faculties]} margin={{ left: 0, right: 8, top: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                        <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} />
                        <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                        <Bar dataKey="documentos" radius={[10, 10, 0, 0]}>
                          {currentPeriod.faculties.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-slate-50/70 shadow-none dark:border-slate-800 dark:bg-slate-900/20">
                  <CardHeader className="pb-3 pt-4">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <LineChartIcon className="size-4 text-emerald-600" />
                      Aprobados vs Rechazados
                    </CardTitle>
                    <CardDescription>Distribución institucional simplificada.</CardDescription>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <ChartContainer config={chartConfig} className="h-[260px] w-full">
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                        <Pie data={[...currentPeriod.approvalSplit]} dataKey="value" nameKey="name" innerRadius={68} outerRadius={98} paddingAngle={4}>
                          {currentPeriod.approvalSplit.map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Pie>
                        <ChartLegend content={<ChartLegendContent />} />
                      </PieChart>
                    </ChartContainer>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      {currentPeriod.approvalSplit.map((item) => (
                        <div key={item.name} className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                          <p className="text-muted-foreground text-xs">{item.name}</p>
                          <p className="text-2xl font-semibold">{item.value}%</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-slate-200 bg-slate-50/70 shadow-none dark:border-slate-800 dark:bg-slate-900/20">
                <CardHeader className="pb-3 pt-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <LineChartIcon className="size-4 text-cyan-600" />
                    Validaciones por semana
                  </CardTitle>
                  <CardDescription>Ritmo de trabajo y nivel de aprobación.</CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                    <ChartContainer config={chartConfig} className="h-[240px] w-full">
                    <LineChart data={[...currentPeriod.validations]} margin={{ left: 0, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                      <YAxis tickLine={false} axisLine={false} fontSize={12} width={34} />
                      <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                      <Line type="monotone" dataKey="validados" stroke="var(--color-validados)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                      <Line type="monotone" dataKey="aprobados" stroke="var(--color-aprobadosLinea)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ChartContainer>
                </CardContent>
              </Card>
            </section>

            <section id="actividad" className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
              <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                <CardHeader className="pb-3 pt-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="size-4 text-amber-500" />
                    Alertas institucionales
                  </CardTitle>
                  <CardDescription>Señales breves para seguimiento de calidad.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 pb-4">
                  {mockData.alerts.map((alert) => {
                    const styles = getAlertStyles(alert.tone)
                    const Icon = styles.icon
                    return (
                      <div key={alert.title} className={cn("rounded-2xl border p-3 transition-all duration-300 hover:-translate-y-0.5", styles.border, styles.bg)}>
                        <div className="flex items-start gap-3">
                          <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", styles.text)}>
                            <Icon className="size-4.5" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium leading-5">{alert.title}</p>
                              <Badge variant="outline" className={cn("border-current/20 bg-white/70 text-xs font-medium", styles.text)}>
                                {alert.badge}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground text-sm leading-5">{alert.description}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
                <CardHeader className="pb-3 pt-4">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardList className="size-4 text-violet-600" />
                    Actividad reciente
                  </CardTitle>
                  <CardDescription>Movimientos más recientes del periodo activo.</CardDescription>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 hover:bg-slate-50 dark:bg-slate-900/60 dark:hover:bg-slate-900/60">
                          <TableHead>Documento</TableHead>
                          <TableHead>Usuario</TableHead>
                          <TableHead>Facultad</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead className="text-right">Fecha</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {currentPeriod.recentActivity.map((row) => {
                          const status = getStatusStyles(row.estado)
                          return (
                            <TableRow key={`${row.documento}-${row.fecha}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                              <TableCell className="font-medium">{row.documento}</TableCell>
                              <TableCell>{row.usuario}</TableCell>
                              <TableCell>{row.facultad}</TableCell>
                              <TableCell>
                                <Badge className={cn("capitalize", status.className)}>{status.label}</Badge>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-right">{row.fecha}</TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </section>

            <Card id="repositorio" className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>Repositorio - Carpetas</CardTitle>
                    <CardDescription>Explorador por carpetas y subcarpetas (vista por calidad)</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  {/* Sidebar tree */}
                  <aside className="md:col-span-1 border rounded-lg p-4 bg-slate-50">
                    <div className="flex items-center gap-2 mb-3">
                      <Folder className="h-5 w-5 text-slate-700" />
                      <span className="font-semibold text-slate-900">Repositorio institucional</span>
                    </div>
                    <div className="pl-2">
                      {folderStructure.map((f) => (
                        <div key={f.id} className="mb-2">
                          <button
                            onClick={() => {
                              setSelectedTopFolder(f.label)
                              setSelectedSubfolder(f.subs[0])
                            }}
                            className={`w-full text-left py-2 px-2 rounded hover:bg-slate-100 ${selectedTopFolder === f.label ? 'bg-slate-100 font-semibold' : ''}`}
                          >
                            <div className="flex items-center gap-2">
                              <Folder className="h-4 w-4 text-slate-600" />
                              <span>{f.label}</span>
                            </div>
                          </button>
                          <div className="mt-1 pl-6">
                            {f.subs.map((s) => (
                              <button
                                key={s}
                                onClick={() => { setSelectedTopFolder(f.label); setSelectedSubfolder(s) }}
                                className={`w-full text-left py-1 px-2 rounded text-sm hover:bg-slate-100 ${selectedTopFolder === f.label && selectedSubfolder === s ? 'bg-slate-100 font-medium' : ''}`}
                              >
                                <div className="flex items-center gap-2 text-slate-700">
                                  <ChevronRight className="h-3 w-3" />
                                  <span>{s}</span>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </aside>

                  {/* Main explorer pane */}
                  <section className="md:col-span-3">
                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-2 text-sm text-slate-600 mb-4">
                      <span className="text-slate-500">Repositorio institucional</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                      <span className="font-medium">Carpetas</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                      <span className="truncate max-w-xs font-semibold">{selectedTopFolder}</span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                      <span className="text-slate-700">{selectedSubfolder}</span>
                    </div>

                    {/* Controls and summary */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="text-sm text-slate-600">Resumen de la carpeta</div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => { setRepositoryDocs([]) }}>Borrar todo</Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4">
                      {(() => {
                        const files = repositoryDocs.filter((d) => isInSelectedFolder(d, selectedTopFolder, selectedSubfolder))
                        const total = files.length
                        const aprobados = files.filter((f) => f.estado_validacion === 'aprobado').length
                        const pendientes = files.filter((f) => f.estado_validacion === 'pendiente').length
                        const rechazados = files.filter((f) => f.estado_validacion === 'rechazado').length
                        return [
                          { label: 'Total', value: total },
                          { label: 'Aprobados', value: aprobados },
                          { label: 'Pendientes', value: pendientes },
                          { label: 'Rechazados', value: rechazados },
                        ].map((m) => (
                          <Card key={m.label} className="border-slate-200 bg-white/95 shadow-sm">
                            <CardContent className="p-3">
                              <p className="text-xs text-muted-foreground">{m.label}</p>
                              <p className="text-xl font-semibold">{m.value}</p>
                            </CardContent>
                          </Card>
                        ))
                      })()}
                    </div>

                    {/* Charts and files list */}
                    <div className="grid gap-4 lg:grid-cols-3">
                      <div className="lg:col-span-1">
                        <Card className="border-slate-200 bg-slate-50/70 shadow-none">
                          <CardHeader>
                            <CardTitle className="text-sm">Distribución por estado</CardTitle>
                            <CardDescription className="text-xs">Carpeta: {selectedTopFolder} / {selectedSubfolder}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <ChartContainer config={chartConfig} className="h-[180px] w-full">
                              <PieChart>
                                <Pie
                                  data={(() => {
                                    const files = repositoryDocs.filter((d) => isInSelectedFolder(d, selectedTopFolder, selectedSubfolder))
                                    const a = files.filter((f) => f.estado_validacion === 'aprobado').length
                                    const r = files.filter((f) => f.estado_validacion === 'rechazado').length
                                    const p = files.filter((f) => f.estado_validacion === 'pendiente').length
                                    return [
                                      { name: 'Aprobados', value: a, fill: '#16a34a' },
                                      { name: 'Rechazados', value: r, fill: '#dc2626' },
                                      { name: 'Pendientes', value: p, fill: '#f59e0b' },
                                    ]
                                  })()}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={40}
                                  outerRadius={70}
                                >
                                  {(() => {
                                    const data = [0,1,2]
                                    return data.map((_, i) => <Cell key={i} fill={['#16a34a', '#dc2626', '#f59e0b'][i]} />)
                                  })()}
                                </Pie>
                              </PieChart>
                            </ChartContainer>
                          </CardContent>
                        </Card>
                      </div>

                      <div className="lg:col-span-2">
                        <Card className="border-slate-200 bg-white shadow-sm">
                          <CardHeader>
                            <CardTitle>Archivos en {selectedSubfolder}</CardTitle>
                            <CardDescription>Listado de archivos de ejemplo (no validados)</CardDescription>
                          </CardHeader>
                          <CardContent>
                            {repositoryDocs.filter((d) => isInSelectedFolder(d, selectedTopFolder, selectedSubfolder)).length === 0 ? (
                              <div className="text-center py-12 text-slate-500">No hay documentos en esta subcarpeta</div>
                            ) : (
                              repositoryDocs
                                .filter((d) => isInSelectedFolder(d, selectedTopFolder, selectedSubfolder))
                                .map((doc) => (
                                  <div key={doc.id} className="flex items-center justify-between gap-4 border rounded p-3 mb-2">
                                    <div className="flex items-center gap-3">
                                      <FileText className="h-6 w-6 text-slate-700" />
                                      <div>
                                        <div className="text-sm font-medium text-slate-900">{doc.nombre}</div>
                                        <div className="text-xs text-slate-500">{new Date(doc.fecha_subida).toLocaleString('es-ES')}</div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <Badge className={doc.estado_validacion === 'aprobado' ? 'bg-emerald-500/15 text-emerald-700' : doc.estado_validacion === 'rechazado' ? 'bg-rose-500/15 text-rose-700' : 'bg-amber-500/15 text-amber-700'}>{doc.estado_validacion?.toUpperCase()}</Badge>
                                    </div>
                                  </div>
                                ))
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  </section>
                </div>
              </CardContent>
            </Card>

            <div id="configuracion" className="rounded-3xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-950/80">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Settings2 className="size-4" />
                  Vista institucional simplificada
                </div>
                <p className="text-xs text-muted-foreground">Universidad Laica Eloy Alfaro de Manabí</p>
              </div>
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}

export default function DashboardCalidadPage() {
  return <QualityDashboardPageContent />
}
