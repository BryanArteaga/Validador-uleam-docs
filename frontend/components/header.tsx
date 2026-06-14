"use client"

import Image from "next/image"
import { User as UserIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"

interface HeaderProps {
  userName: string
}

export function Header({ userName }: HeaderProps) {
  return (
    <header className="border-b border-blue-900 bg-slate-950 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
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
          <span className="font-bold text-lg text-white">Verificación y Cumplimiento de Estándares de Calidad en Documentos ULEAM</span>
        </div>

        <h1 className="text-2xl font-bold tracking-wide text-white">
          VALIDACIÓN
        </h1>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 text-white hover:bg-white/10 hover:text-white">
              <div className="rounded-full bg-white/10 p-2">
                <UserIcon className="h-5 w-5 text-white" />
              </div>
              <span className="hidden text-sm font-medium text-white sm:inline">
                {userName}
              </span>
            </Button>
          </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-slate-200 bg-white text-slate-900">
            <DropdownMenuItem>Mi perfil</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
