"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { DashboardCalidadContent } from "@/components/calidad-content"
import { LogOut, ChevronDown, Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type GestionUser = {
  id: string
  nombre: string
  email: string
  role: string
  allowed: boolean
}

type SessionState = {
  accessToken: string
  email: string
  nombreCompleto: string
  isStaff?: boolean
  isSuperuser?: boolean
  userRole?: string
  displayRole?: string
} | null

type GestionTab = "inicio" | "gestion" | "panel"

function getStoredSession(): SessionState {
  if (typeof window === "undefined") return null
  try {
    return JSON.parse(window.localStorage.getItem("uleam-session") || "null")
  } catch {
    return null
  }
}

function canAccessGestion(session: any) {
  if (!session) return false
  return Boolean(session.isStaff || session.isSuperuser)
}

function loadUsers(): GestionUser[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem("gestion-users")
    if (!raw) {
      const seed: GestionUser[] = [
        { id: "1", nombre: "Juan Perez", email: "juan.perez@uleam.edu.ec", role: "docente", allowed: true },
        { id: "2", nombre: "María Gómez", email: "maria.gomez@uleam.edu.ec", role: "docente", allowed: false },
        { id: "3", nombre: "Carlos Ruiz", email: "carlos.ruiz@uleam.edu.ec", role: "calidad", allowed: true },
      ]
      window.localStorage.setItem("gestion-users", JSON.stringify(seed))
      return seed
    }
    return JSON.parse(raw)
  } catch {
    return []
  }
}

function saveUsers(users: GestionUser[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem("gestion-users", JSON.stringify(users))
}

export default function DashboardGestionPage() {
  const router = useRouter()
  const [session, setSession] = useState<SessionState>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [currentTab, setCurrentTab] = useState<GestionTab>("inicio")
  const [users, setUsers] = useState<GestionUser[]>([])
  const [newName, setNewName] = useState("")
  const [newEmail, setNewEmail] = useState("")
  const [newRole, setNewRole] = useState("docente")

  useEffect(() => {
    const stored = getStoredSession()
    if (!stored || !canAccessGestion(stored)) {
      router.replace("/")
      return
    }
    setSession(stored)
    setUsers(loadUsers())
  }, [router])

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession(null)
    router.replace("/")
  }

  const handleAddUser = () => {
    if (!newEmail || !newName) return
    const u: GestionUser = { id: Date.now().toString(), nombre: newName, email: newEmail, role: newRole, allowed: false }
    const updated = [u, ...users]
    setUsers(updated)
    saveUsers(updated)
    setNewName("")
    setNewEmail("")
  }

  const toggleAllowed = (id: string) => {
    const updated = users.map(u => u.id === id ? { ...u, allowed: !u.allowed } : u)
    setUsers(updated)
    saveUsers(updated)
  }

  const removeUser = (id: string) => {
    if (!confirm("Eliminar usuario?")) return
    const updated = users.filter(u => u.id !== id)
    setUsers(updated)
    saveUsers(updated)
  }

  if (!session) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <Card className="border-slate-200 bg-white shadow-lg">
          <CardContent className="pt-6 text-center">
            <p className="text-slate-600">Autenticando...</p>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-blue-900 bg-blue-950 shadow-sm">
        <div className="flex min-h-20 items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <button
            onClick={() => setCurrentTab("inicio")}
            className="flex min-w-0 items-center gap-4 text-left text-white hover:text-sky-100"
          >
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
            <span className="text-base font-bold leading-tight sm:text-xl">
              Verificación y Cumplimiento de Estándares ULEAM
            </span>
          </button>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-sm font-medium text-white hover:bg-white/15"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[11px] font-bold text-white">
                  {session.nombreCompleto.charAt(0).toUpperCase()}
                </div>
                <span className="hidden max-w-[140px] truncate text-xs sm:inline">{session.nombreCompleto}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <p className="text-xs text-slate-500">Correo</p>
                    <p className="text-sm font-medium text-slate-900 break-all">{session.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      handleLogout()
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                  >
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
        {/* Tabs/Navigation */}
        <div className="mb-6 flex gap-2 border-b border-slate-200">
          <button
            onClick={() => setCurrentTab("inicio")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "inicio"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Inicio
          </button>
          <button
            onClick={() => setCurrentTab("gestion")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "gestion"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Gestión
          </button>
          <button
            onClick={() => setCurrentTab("panel")}
            className={`px-4 py-2 font-medium text-sm ${
              currentTab === "panel"
                ? "border-b-2 border-slate-900 text-slate-900"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Panel Visual
          </button>
        </div>

        {/* INICIO TAB */}
        {currentTab === "inicio" && (
          <div className="space-y-6">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Bienvenido, {session.nombreCompleto}</CardTitle>
                <CardDescription>Vista Institucional para la gestión de usuario y dashboard</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Tipo de Usuario</h4>
                    <Badge className="mt-2 bg-blue-100 text-blue-800">{session.displayRole || "Administrador"}</Badge>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                    <h4 className="text-sm font-semibold text-slate-900">Correo Institucional</h4>
                    <p className="mt-2 text-sm text-slate-600 break-all">{session.email}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* GESTIÓN TAB */}
        {currentTab === "gestion" && (
          <>
            <Card className="mb-6 border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Administrar Usuarios</CardTitle>
                <CardDescription>Agrega, elimina y gestiona quién tiene permitido acceder al sistema</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label>Nombre</Label>
                    <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
                  </div>
                  <div>
                    <Label>Correo</Label>
                    <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                  </div>
                  <div className="flex flex-col">
                    <Label>Rol</Label>
                    <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="h-10 rounded-md border px-2">
                      <option value="docente">Docente</option>
                      <option value="calidad">Calidad</option>
                      <option value="admin">Admin</option>
                    </select>
                    <div className="mt-2">
                      <Button onClick={handleAddUser}><Plus className="mr-2" />Agregar</Button>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Usuario</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Rol</TableHead>
                        <TableHead>Permitido</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map(u => (
                        <TableRow key={u.id} className="hover:bg-slate-50">
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar><AvatarFallback>{u.nombre.split(" ").map(s => s[0]).slice(0, 2).join("")}</AvatarFallback></Avatar>
                              <div className="min-w-0">
                                <div className="font-medium truncate">{u.nombre}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell><Badge>{u.role}</Badge></TableCell>
                          <TableCell>
                            <Switch checked={u.allowed} onCheckedChange={() => toggleAllowed(u.id)} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="destructive" size="sm" onClick={() => removeUser(u.id)}><Trash2 /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <CardTitle>Permisos y ajustes</CardTitle>
                <CardDescription>Recomendaciones: Mantener lista mínima de accesos, revisar roles periódicamente.</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="mb-4">Esta pantalla permite gestionar qué usuarios pueden acceder al panel de gestión y qué rol se les asigna. Los cambios se guardan en localStorage para simplicidad; integra con el backend cuando esté listo.</p>
                <div className="flex gap-2">
                  <Button onClick={() => { saveUsers(users); alert('Guardado') }}>Guardar cambios</Button>
                  <Button variant="outline" onClick={() => { setUsers(loadUsers()); alert('Restaurado valores locales') }}>Restaurar</Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* PANEL VISUAL TAB */}
        {currentTab === "panel" && (
          <div className="pt-4">
            <DashboardCalidadContent allowTeacher />
          </div>
        )}
      </main>
    </main>
  )
}
