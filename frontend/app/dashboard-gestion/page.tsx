"use client"

import React, { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Trash2, Plus } from "lucide-react"

type GestionUser = {
  id: string
  nombre: string
  email: string
  role: string
  allowed: boolean
}

const ADMIN_EMAIL = "gestion.usuario@uleam.edu.ec"

const DEFAULT_SESSION = {
  email: ADMIN_EMAIL,
  nombreCompleto: "Usuario Gestión",
  role: "gestion",
  isStaff: true,
  isSuperuser: true,
}

function getStoredGestionSession() {
  if (typeof window === "undefined") return null
  try {
    return JSON.parse(window.localStorage.getItem("uleam-session") || "null")
  } catch {
    return null
  }
}

function canAccessGestion(session: any) {
  if (!session) return false
  if (session.email === ADMIN_EMAIL) return true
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
  const [session, setSession] = useState<any>({ ...DEFAULT_SESSION })
  const [users, setUsers] = useState<GestionUser[]>([])
  const [newName, setNewName] = useState("")
  const [newEmail, setNewEmail] = useState("")
  const [newRole, setNewRole] = useState("docente")

  useEffect(() => {
    const s = getStoredGestionSession()
    if (s && canAccessGestion(s)) {
      setSession({ ...s, role: "gestion" })
    }
    setUsers(loadUsers())
  }, [])

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("uleam-session")
    }
    setSession({ ...DEFAULT_SESSION })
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

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold">Dashboard de Gestión</h1>
          <div className="flex items-center gap-2">
            <Avatar><AvatarFallback>{session.nombreCompleto?.split(" ").map((s:any)=>s[0]).slice(0,2).join("")}</AvatarFallback></Avatar>
            <div className="text-sm">
              <div className="font-medium">{session.nombreCompleto}</div>
              <div className="text-xs text-muted-foreground">{session.email}</div>
            </div>
            <Button variant="outline" onClick={handleLogout}>Cerrar sesión</Button>
          </div>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Administrar Usuarios</CardTitle>
            <CardDescription>Agrega, elimina y gestiona quién tiene permitido acceder al sistema</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <Label>Nombre</Label>
                <Input value={newName} onChange={(e)=>setNewName(e.target.value)} />
              </div>
              <div>
                <Label>Correo</Label>
                <Input value={newEmail} onChange={(e)=>setNewEmail(e.target.value)} />
              </div>
              <div className="flex flex-col">
                <Label>Rol</Label>
                <select value={newRole} onChange={(e)=>setNewRole(e.target.value)} className="h-10 rounded-md border px-2">
                  <option value="docente">Docente</option>
                  <option value="calidad">Calidad</option>
                  <option value="admin">Admin</option>
                </select>
                <div className="mt-2">
                  <Button onClick={handleAddUser}><Plus className="mr-2"/>Agregar</Button>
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
                          <Avatar><AvatarFallback>{u.nombre.split(" ").map(s=>s[0]).slice(0,2).join("")}</AvatarFallback></Avatar>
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
                        <Button variant="destructive" size="sm" onClick={()=>removeUser(u.id)}><Trash2 /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Permisos y ajustes</CardTitle>
            <CardDescription>Recomendaciones: Mantener lista mínima de accesos, revisar roles periódicamente.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="mb-4">Esta pantalla permite gestionar qué usuarios pueden acceder al panel de gestión y qué rol se les asigna. Los cambios se guardan en localStorage para simplicidad; integra con el backend cuando esté listo.</p>
            <div className="flex gap-2">
              <Button onClick={()=>{ saveUsers(users); alert('Guardado') }}>Guardar cambios</Button>
              <Button variant="outline" onClick={()=>{ setUsers(loadUsers()); alert('Restaurado valores locales') }}>Restaurar</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
