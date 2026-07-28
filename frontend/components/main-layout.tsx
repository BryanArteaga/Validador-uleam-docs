"use client"

import { useEffect, useState, useRef } from "react"
import Image from "next/image"
import { useRouter, usePathname } from "next/navigation"
import { LogOut, ChevronDown, Lock, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { changePassword } from "@/lib/api"
import type { ReactNode } from "react"

type SessionData = {
  accessToken?: string
  access?: string
  refreshToken?: string
  email?: string
  nombreCompleto?: string
  rol?: string
  userId?: number
  permissions?: Record<string, boolean>
  isStaff?: boolean
  isSuperuser?: boolean
  mustChangePassword?: boolean
  [key: string]: unknown
}

function getStoredSession(): SessionData | null {
  if (typeof window === "undefined") return null
  try {
    return JSON.parse(localStorage.getItem("uleam-session") || "null")
  } catch {
    return null
  }
}

type TabDef = {
  id: string
  label: string
  href?: string
  permission?: string
  icon?: ReactNode
}

const TABS: TabDef[] = [
  { id: "inicio", label: "Inicio", href: "/main" },
  { id: "validar", label: "Validar Documento" },
  { id: "historial", label: "Historial" },
  { id: "repositorio", label: "Repositorio Institucional", href: "/dashboard" },
  { id: "formatos", label: "Formatos", href: "/main/formatos", permission: "puede_formatos" },
  { id: "calidad", label: "Panel Visual", permission: "puede_dashboard_visual" },
  { id: "gestion", label: "Gestión de Usuarios", permission: "puede_gestionar_usuarios" },
]

type Notice = {
  kind: "success" | "warning" | "info" | "error"
  title: string
  description: string
} | null

interface MainLayoutProps {
  children: ReactNode
  activeTab: string
  onTabChange?: (tab: string) => void
  notice?: Notice
  onNoticeChange?: (notice: Notice) => void
}

export default function MainLayout({ children, activeTab, onTabChange, notice, onNoticeChange }: MainLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [session, setSession] = useState<SessionData | null>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [changePasswordForm, setChangePasswordForm] = useState({ current_password: "", new_password: "", confirm_password: "" })
  const [changePasswordLoading, setChangePasswordLoading] = useState(false)
  const [changePasswordError, setChangePasswordError] = useState("")
  const [changePasswordSuccess, setChangePasswordSuccess] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stored = getStoredSession()
    if (stored) {
      setSession(stored)
    }
  }, [])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => onNoticeChange?.(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const handleLogout = () => {
    localStorage.removeItem("uleam-session")
    window.location.href = "/"
  }

  const handleChangePassword = async () => {
    if (!changePasswordForm.new_password || !changePasswordForm.confirm_password) {
      setChangePasswordError("Completa todos los campos.")
      return
    }
    if (changePasswordForm.new_password !== changePasswordForm.confirm_password) {
      setChangePasswordError("Las contraseñas no coinciden.")
      return
    }
    setChangePasswordLoading(true)
    setChangePasswordError("")
    try {
      const token = session?.accessToken || session?.access || ""
      await changePassword(changePasswordForm, token)
      setChangePasswordSuccess(true)
      setTimeout(() => { setShowChangePassword(false); setChangePasswordSuccess(false) }, 2000)
    } catch (e: unknown) {
      setChangePasswordError(e instanceof Error ? e.message : "Error al cambiar contraseña")
    } finally {
      setChangePasswordLoading(false)
    }
  }

  const handleTabClick = (tab: TabDef) => {
    if (tab.href) {
      if (pathname === tab.href || pathname === tab.href + "/") {
        if (onTabChange) onTabChange(tab.id)
      } else {
        router.push(tab.href)
      }
    } else if (onTabChange) {
      onTabChange(tab.id)
    }
  }

  const visibleTabs = TABS.filter((tab) => {
    if (!tab.permission) return true
    return session?.permissions?.[tab.permission] || session?.isStaff || session?.isSuperuser
  })

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-blue-900 bg-blue-950 shadow-sm">
        <div className="flex min-h-20 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <button
            onClick={() => handleTabClick(TABS[0])}
            className="flex min-w-0 items-center gap-4 text-left text-white hover:text-sky-100"
          >
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-transparent p-1 sm:h-20 sm:w-20 sm:p-1.5">
              <Image src="/uleam-eloy.png" alt="ULEAM" width={128} height={128} className="h-full w-auto object-contain" priority />
            </div>
            <span className="text-base font-bold leading-tight sm:text-xl">
              Panel de Validación ULEAM
            </span>
          </button>

          <div className="flex items-center gap-4">
            <div className="relative" ref={profileMenuRef}>
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-sm font-medium text-white hover:bg-white/15"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-white">
                  {session?.nombreCompleto?.charAt(0)?.toUpperCase() || "U"}
                </div>
                <span className="hidden max-w-[140px] truncate text-xs sm:inline">{session?.nombreCompleto}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-sm font-medium text-slate-900 break-all">{session?.email}</p>
                  </div>
                  <button
                    onClick={() => { setShowProfileMenu(false); setShowChangePassword(true); setChangePasswordError(""); setChangePasswordForm({ current_password: "", new_password: "", confirm_password: "" }) }}
                    className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Lock className="h-4 w-4" />
                    Cambiar contraseña
                  </button>
                  <button onClick={handleLogout} className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-7xl px-4 py-8">
        {notice && (
          <div className={`mb-6 rounded-lg border p-4 ${
            notice.kind === "error" ? "border-red-200 bg-red-50 text-red-800" :
            notice.kind === "warning" ? "border-yellow-200 bg-yellow-50 text-yellow-800" :
            notice.kind === "success" ? "border-green-200 bg-green-50 text-green-800" :
            "border-blue-200 bg-blue-50 text-blue-800"
          }`}>
            <h3 className="font-semibold">{notice.title}</h3>
            <p className="mt-1 text-sm">{notice.description}</p>
          </div>
        )}

        {/* Tabs/Navigation */}
        <div className="mb-6 flex gap-2 border-b border-slate-200">
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab)}
              className={`flex items-center gap-1.5 px-4 py-2 font-medium text-sm ${
                activeTab === tab.id
                  ? "border-b-2 border-slate-900 text-slate-900"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {children}
      </main>

      {/* Change Password Dialog */}
      {showChangePassword && (
        <Dialog open={showChangePassword} onOpenChange={setShowChangePassword}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Contraseña</DialogTitle>
              <DialogDescription>Ingresa tu contraseña actual y la nueva contraseña.</DialogDescription>
            </DialogHeader>
            {changePasswordSuccess ? (
              <div className="py-4 text-center text-green-700 font-medium">Contraseña cambiada correctamente.</div>
            ) : (
              <div className="space-y-3">
                <div><Label>Contraseña actual</Label><Input type="password" value={changePasswordForm.current_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, current_password: e.target.value })} /></div>
                <div><Label>Nueva contraseña</Label><Input type="password" value={changePasswordForm.new_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, new_password: e.target.value })} /></div>
                <div><Label>Confirmar contraseña</Label><Input type="password" value={changePasswordForm.confirm_password} onChange={(e) => setChangePasswordForm({ ...changePasswordForm, confirm_password: e.target.value })} /></div>
                {changePasswordError && <p className="text-sm text-red-600">{changePasswordError}</p>}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowChangePassword(false)}>Cancelar</Button>
              {!changePasswordSuccess && (
                <Button onClick={handleChangePassword} disabled={changePasswordLoading}>
                  {changePasswordLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </main>
  )
}

export type { SessionData, Notice }
export { getStoredSession }
