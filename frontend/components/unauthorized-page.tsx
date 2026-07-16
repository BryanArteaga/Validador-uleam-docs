"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function UnauthorizedPage() {
  const router = useRouter()

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-blue-900 bg-blue-950 shadow-sm">
        <div className="flex min-h-20 items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-transparent p-1 sm:h-20 sm:w-20 sm:p-1.5">
            <Image
              src="/uleam-eloy.png"
              alt="ULEAM"
              width={128}
              height={128}
              className="h-full w-auto object-contain"
              priority
            />
          </div>
          <span className="text-base font-bold leading-tight text-white sm:text-xl">
            Verificación y Cumplimiento de Estándares ULEAM
          </span>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="text-center max-w-md">
          <div className="mb-6 flex justify-center">
            <div className="rounded-full bg-red-100 p-4">
              <AlertTriangle className="h-12 w-12 text-red-500" />
            </div>
          </div>

          <h1 className="mb-2 text-6xl font-bold text-slate-300">404</h1>
          <h2 className="mb-4 text-xl font-semibold text-slate-700">
            Sección no encontrada
          </h2>
          <p className="mb-8 text-slate-500">
            No tienes acceso a esta sección o la página que buscas no existe.
            Si crees que es un error, contacta al administrador.
          </p>

          <Button
            onClick={() => router.replace("/")}
            className="bg-blue-900 hover:bg-blue-800 text-white px-8 py-3"
          >
            Volver al inicio
          </Button>
        </div>
      </div>
    </main>
  )
}
