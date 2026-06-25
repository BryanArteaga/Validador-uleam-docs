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
    <header className="border-b border-blue-900 bg-blue-950 shadow-sm">
      <div className="flex min-h-20 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-4">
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
            Verificación y Cumplimiento de Estándares de Calidad en Documentos ULEAM
          </span>
        </div>

        <h1 className="hidden text-sm font-bold tracking-wide text-white lg:block">
          VALIDACIÓN
        </h1>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 px-2 py-1.5 text-white hover:bg-white/10 hover:text-white">
              <div className="rounded-full bg-white/10 p-1">
                <UserIcon className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="hidden max-w-[9rem] truncate text-xs font-medium text-white sm:inline">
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
