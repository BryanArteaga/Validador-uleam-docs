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
    <Card className="group overflow-hidden border-slate-200 bg-white/95 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <CardContent className="p-5">
        <div className="space-y-5">
          <div className="mx-auto relative size-28 overflow-hidden rounded-full border-2 border-slate-200 bg-slate-100 shadow-sm sm:size-32">
            <Image
              src={imageSrc}
              alt={member.name}
              fill
              sizes="(max-width: 768px) 112px, 128px"
              style={{ objectPosition: member.imagePosition }}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
              onError={() => setImageSrc("/placeholder-user.jpg")}
            />
          </div>

          <div className="space-y-2 text-center">
            <Badge className="bg-blue-600 text-white hover:bg-blue-600">Equipo de desarrollo</Badge>
            <h3 className="text-base font-semibold leading-tight text-slate-950">{member.name}</h3>
            <p className="text-sm leading-6 text-slate-600">{member.role}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function AboutUsSection() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          className="fixed bottom-6 right-6 z-50 gap-2 rounded-full bg-slate-950 px-4 py-5 text-white shadow-2xl shadow-slate-900/30 transition-transform duration-200 hover:scale-105 hover:bg-blue-950"
          size="sm"
        >
          <MessageCircleMore className="size-5" />
          Acerca de Nosotros
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto border-slate-200 p-0 sm:max-w-6xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Acerca de Nosotros</DialogTitle>
          <DialogDescription>
            Sistema de Validación de Formatos, Cumpliendo Estándares de Calidad
          </DialogDescription>
        </DialogHeader>

        <section className="bg-[linear-gradient(180deg,#f8fafc_0%,#ffffff_45%,#eef2ff_100%)]">
          <div className="grid gap-0 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-8 bg-slate-950 px-6 py-8 text-white sm:px-8 lg:px-10 lg:py-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-100">
                <Sparkles className="size-4" />
                Acerca de Nosotros
              </div>

              <div className="space-y-4">
                <h2 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
                  Sistema de Validación de Formatos, Cumpliendo Estándares de Calidad
                </h2>
                <p className="max-w-3xl text-sm leading-7 text-slate-200 sm:text-base">
                  Este sistema fue desarrollado por estudiantes de la Carrera de Software de Octavo Nivel, con el propósito de optimizar y automatizar la validación de formatos institucionales mediante reglas y estándares de calidad previamente definidos.
                </p>
                <div className="rounded-3xl border border-cyan-400/20 bg-cyan-400/10 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">Mensaje principal destacado</p>
                  <p className="mt-2 text-lg font-medium leading-8 text-white sm:text-xl">
                    “Transformando la validación documental mediante tecnología, calidad y desarrollo de software.”
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {projectGoals.map((goal) => (
                  <div key={goal} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="mt-0.5 flex size-8 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-200">
                      <CheckCircle2 className="size-4" />
                    </div>
                    <p className="text-sm leading-6 text-slate-100">{goal}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-200">
                    <Code2 className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-white">Innovación tecnológica</p>
                  <p className="mt-1 text-xs leading-6 text-slate-300">Soluciones modernas orientadas a la automatización.</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-200">
                    <ShieldCheck className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-white">Calidad académica</p>
                  <p className="mt-1 text-xs leading-6 text-slate-300">Validaciones alineadas a estándares institucionales.</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="mb-3 flex size-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-200">
                    <Workflow className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-white">Procesos eficientes</p>
                  <p className="mt-1 text-xs leading-6 text-slate-300">Resultados claros, confiables y trazables.</p>
                </div>
              </div>
            </div>

            <div className="space-y-6 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
              <div className="grid gap-4 sm:grid-cols-2">
                <Card className="border-slate-200 bg-slate-50 shadow-sm">
                  <CardContent className="p-5">
                    <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-700">
                      <BookOpen className="size-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-950">Nuestra Misión</h3>
                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      Desarrollar soluciones tecnológicas innovadoras que contribuyan a la automatización y mejora de procesos institucionales mediante herramientas de validación confiables, eficientes y alineadas con estándares de calidad.
                    </p>
                  </CardContent>
                </Card>

                <Card className="border-slate-200 bg-slate-50 shadow-sm">
                  <CardContent className="p-5">
                    <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-700">
                      <Target className="size-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-950">Nuestra Visión</h3>
                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      Convertirnos en un referente académico en el desarrollo de sistemas inteligentes orientados al control de calidad documental y la optimización de procesos mediante tecnologías de software modernas.
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  <Users2 className="size-3.5" />
                  Equipo de desarrollo
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-2">
                  {teamMembers.map((member) => (
                    <TeamCard key={member.name} member={member} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-6 py-8 sm:px-8 lg:px-10">
            <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  <CalendarRange className="size-3.5" />
                  Línea de tiempo
                </div>
                <h3 className="text-2xl font-semibold tracking-tight text-slate-950">Desarrollo del proyecto</h3>
                <p className="max-w-xl text-sm leading-7 text-slate-600">
                  La siguiente secuencia resume el proceso académico seguido para construir una solución confiable, clara y alineada con los objetivos institucionales.
                </p>
              </div>

              <div className="space-y-4">
                {timeline.map((step, index) => (
                  <div key={step.title} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-col items-center">
                      <div className="flex size-10 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                        {index + 1}
                      </div>
                      {index < timeline.length - 1 ? <div className="mt-2 h-full w-px grow bg-slate-200" /> : null}
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-base font-semibold text-slate-950">{step.title}</h4>
                      <p className="text-sm leading-6 text-slate-600">{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-950">Autoría y Propiedad Intelectual</p>
              <p className="max-w-4xl text-sm leading-6 text-slate-600">
                Este sistema constituye un proyecto académico desarrollado por estudiantes de la Carrera de Software de Octavo Nivel. Todo el contenido, diseño, arquitectura, lógica de negocio y funcionalidades implementadas forman parte del trabajo intelectual realizado por los autores mencionados anteriormente. Queda prohibida la reproducción, distribución, modificación o uso parcial o total del sistema sin la autorización expresa de sus desarrolladores.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white">
              <FileText className="size-4" />
              © 2026 - Sistema de Validación de Formatos. Todos los derechos reservados.
            </div>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  )
}
