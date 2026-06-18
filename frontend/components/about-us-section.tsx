// components/about-us-section.tsx
"use client"

import { useState } from "react"
import Image from "next/image"
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Code2,
  FileText,
  MessageCircleMore,
  ShieldCheck,
  Sparkles,
  Target,
  Users2,
  Workflow,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

type TeamMember = {
  name: string
  role: string
  imageSrc: string
  imagePosition: string
}

type TimelineStep = {
  title: string
  description: string
}

const teamMembers: TeamMember[] = [
  {
    name: "Arteaga Santana Bryan Steven",
    role: "Desarrollo Frontend y experiencia de usuario",
    imageSrc: "/Arteaga Santana.jpeg",
    imagePosition: "50% 24%",
  },
  {
    name: "Calderón Santana Kevin Johan",
    role: "Arquitectura del sistema y lógica de negocio",
    imageSrc: "/Calderon Santana.jpeg",
    imagePosition: "52% 18%",
  },
  {
    name: "Holguín Demera José Javier",
    role: "Validación documental e integración técnica",
    imageSrc: "/Holguin Demera Jose.png",
    imagePosition: "50% 8%",
  },
  {
    name: "Vinces Cevallos John Cristhian",
    role: "Análisis, pruebas y soporte de implementación",
    imageSrc: "/Vinces Cevallos John.jpeg",
    imagePosition: "50% 18%",
  },
]

const projectGoals = [
  "Reducir errores humanos.",
  "Agilizar los procesos de revisión.",
  "Garantizar el cumplimiento de estándares de calidad.",
  "Mejorar la eficiencia en la gestión documental.",
  "Proporcionar resultados claros y confiables.",
]

const highlights = [
  {
    icon: Code2,
    title: "Innovación tecnológica",
    description: "Soluciones modernas orientadas a la automatización.",
    accent: "bg-blue-500/15 text-blue-200",
  },
  {
    icon: ShieldCheck,
    title: "Calidad académica",
    description: "Validaciones alineadas a estándares institucionales.",
    accent: "bg-emerald-500/15 text-emerald-200",
  },
  {
    icon: Workflow,
    title: "Procesos eficientes",
    description: "Resultados claros, confiables y trazables.",
    accent: "bg-amber-500/15 text-amber-200",
  },
]

const timeline: TimelineStep[] = [
  {
    title: "Diagnóstico",
    description: "Se identificaron oportunidades de mejora en la validación manual de formatos institucionales.",
  },
  {
    title: "Diseño funcional",
    description: "Se definieron reglas, estándares de calidad y flujos de revisión para la automatización.",
  },
  {
    title: "Desarrollo e integración",
    description: "Se construyó la interfaz, la lógica de validación y la trazabilidad de resultados.",
  },
  {
    title: "Evaluación académica",
    description: "El sistema fue probado para reforzar la confiabilidad, claridad y eficiencia del proceso.",
  },
]

function TeamCard({ member }: { member: TeamMember }) {
  const [imageSrc, setImageSrc] = useState(member.imageSrc)

  return (
    <Card className="group h-full overflow-hidden border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      <CardContent className="flex flex-col items-center gap-4 p-5 text-center">
        <div className="relative size-24 overflow-hidden rounded-full border-2 border-slate-200 bg-slate-100 shadow-sm">
          <Image
            src={imageSrc || "/placeholder.svg"}
            alt={member.name}
            fill
            sizes="96px"
            style={{ objectPosition: member.imagePosition }}
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            onError={() => setImageSrc("/placeholder-user.jpg")}
          />
        </div>

        <div className="space-y-2">
          <Badge className="bg-blue-600 text-white hover:bg-blue-600">Equipo de desarrollo</Badge>
          <h3 className="text-sm font-semibold leading-tight text-slate-950 text-balance">{member.name}</h3>
          <p className="text-xs leading-5 text-slate-600 text-pretty">{member.role}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function SectionLabel({ icon: Icon, children }: { icon: typeof Users2; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
      <Icon className="size-3.5" />
      {children}
    </div>
  )
}

export function AboutUsSection() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          className="fixed bottom-6 right-6 z-50 gap-2 rounded-full bg-slate-950 px-5 py-6 text-white shadow-2xl shadow-slate-900/30 transition-transform duration-200 hover:scale-105 hover:bg-blue-950"
          size="sm"
        >
          <MessageCircleMore className="size-5" />
          Acerca de Nosotros
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-3xl gap-0 overflow-hidden p-0 sm:max-w-3xl lg:max-w-4xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Acerca de Nosotros</DialogTitle>
          <DialogDescription>Sistema de Validación de Formatos, Cumpliendo Estándares de Calidad</DialogDescription>
        </DialogHeader>

        <div className="max-h-[88vh] overflow-y-auto bg-white">
          {/* Hero */}
          <div className="space-y-6 bg-slate-950 px-6 py-8 text-white sm:px-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-slate-100">
              <Sparkles className="size-4" />
              Acerca de Nosotros
            </div>

            <div className="space-y-4">
              <h2 className="text-2xl font-semibold leading-tight tracking-tight text-balance sm:text-3xl">
                Sistema de Validación de Formatos, Cumpliendo Estándares de Calidad
              </h2>
              <p className="max-w-2xl text-sm leading-7 text-slate-300 text-pretty">
                Este sistema fue desarrollado por estudiantes de la Carrera de Software de Octavo Nivel, de la
                Universidad Laica Eloy Alfaro de Manabí, con el propósito de optimizar y automatizar la validación de
                formatos institucionales mediante reglas y estándares de calidad previamente definidos.
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/10 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">Mensaje principal</p>
              <p className="mt-2 text-base font-medium leading-7 text-white text-pretty sm:text-lg">
                {'"Transformando la validación documental mediante tecnología, calidad y desarrollo de software."'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {highlights.map(({ icon: Icon, title, description, accent }) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className={`mb-3 flex size-10 items-center justify-center rounded-xl ${accent}`}>
                    <Icon className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-300 text-pretty">{description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Body */}
          <div className="space-y-10 px-6 py-8 sm:px-8">
            {/* Goals */}
            <section className="space-y-4">
              <SectionLabel icon={Target}>Objetivos del proyecto</SectionLabel>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {projectGoals.map((goal) => (
                  <div
                    key={goal}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-blue-600" />
                    <p className="text-sm leading-5 text-slate-700 text-pretty">{goal}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Mission & Vision */}
            <section className="grid gap-4 sm:grid-cols-2">
              <Card className="border-slate-200 bg-slate-50 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-700">
                    <BookOpen className="size-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-950">Nuestra Misión</h3>
                  <p className="text-sm leading-6 text-slate-600 text-pretty">
                    Desarrollar soluciones tecnológicas innovadoras que contribuyan a la automatización y mejora de
                    procesos institucionales mediante herramientas de validación confiables, eficientes y alineadas con
                    estándares de calidad.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-slate-50 shadow-sm">
                <CardContent className="space-y-3 p-5">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-700">
                    <Target className="size-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-950">Nuestra Visión</h3>
                  <p className="text-sm leading-6 text-slate-600 text-pretty">
                    Convertirnos en un referente académico en el desarrollo de sistemas inteligentes orientados al
                    control de calidad documental y la optimización de procesos mediante tecnologías de software
                    modernas.
                  </p>
                </CardContent>
              </Card>
            </section>

            {/* Team */}
            <section className="space-y-4">
              <SectionLabel icon={Users2}>Equipo de desarrollo</SectionLabel>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {teamMembers.map((member) => (
                  <TeamCard key={member.name} member={member} />
                ))}
              </div>
            </section>

            {/* Timeline */}
            <section className="space-y-5">
              <div className="space-y-2">
                <SectionLabel icon={CalendarRange}>Línea de tiempo</SectionLabel>
                <h3 className="text-xl font-semibold tracking-tight text-slate-950">Desarrollo del proyecto</h3>
                <p className="max-w-2xl text-sm leading-6 text-slate-600 text-pretty">
                  La siguiente secuencia resume el proceso académico seguido para construir una solución confiable,
                  clara y alineada con los objetivos institucionales.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {timeline.map((step, index) => (
                  <div
                    key={step.title}
                    className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                      {index + 1}
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-slate-950">{step.title}</h4>
                      <p className="text-sm leading-5 text-slate-600 text-pretty">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="space-y-4 border-t border-slate-200 bg-slate-50 px-6 py-6 sm:px-8">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-950">Autoría y Propiedad Intelectual</p>
              <p className="text-xs leading-5 text-slate-600 text-pretty">
                Este sistema constituye un proyecto académico desarrollado por estudiantes de la Carrera de Software de
                Octavo Nivel. Todo el contenido, diseño, arquitectura, lógica de negocio y funcionalidades implementadas
                forman parte del trabajo intelectual realizado por los autores mencionados anteriormente. Queda
                prohibida la reproducción, distribución, modificación o uso parcial o total del sistema sin la
                autorización expresa de sus desarrolladores.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-xs font-medium text-white">
              <FileText className="size-4" />
              {"© 2026 - Sistema de Validación de Formatos. Todos los derechos reservados."}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
