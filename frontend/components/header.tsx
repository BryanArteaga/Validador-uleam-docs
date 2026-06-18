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
      <div className="mx-auto flex max-w-7xl items-center justify-between pl-6 pr-4 py-1.5 sm:pl-8">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-transparent p-0.5 sm:h-12 sm:w-12">
            <Image
              src="/uleam-eloy.png"
              alt="ULEAM"
              width={48}
              height={48}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          <span className="max-w-[12rem] text-xs font-semibold leading-tight text-white sm:max-w-none sm:text-sm">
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
