"use client"

import React, { useEffect, useState, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import ProtectedRoute from "@/components/protected-route"
import { Plus, Pencil, UserCheck, UserX, Loader2, AlertCircle, Users, FolderOpen, HardDrive } from "lucide-react"
import { getUsers, createUser, updateUser, deleteUser, activateUser, getSiteConfig, updateSiteConfig } from "@/lib/api"
import type { UserManagement, CreateUserPayload, UpdateUserPayload, UserRole } from "@/lib/types"
import Link from "next/link"

type SessionData = {
  accessToken?: string
  access?: string
  email?: string
  nombreCompleto?: string
  rol?: string
  permissions?: Record<string, boolean>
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

const ROL_LABELS: Record<UserRole, string> = {
  administrador: "Administrador",
  asistente_calidad: "Asistente de Calidad",
  personal: "Personal",
}

const ROL_BADGE_COLORS: Record<UserRole, string> = {
  administrador: "bg-red-100 text-red-800",
  asistente_calidad: "bg-blue-100 text-blue-800",
  personal: "bg-slate-100 text-slate-700",
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export default function DashboardGestionPage() {
  const [session, setSession] = useState<SessionData | null>(null)
  const [users, setUsers] = useState<UserManagement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({
    nombres: "",
    apellidos: "",
    correo_institucional: "",
    rol: "personal" as UserRole,
    cedula: "",
  })
  const [createLoading, setCreateLoading] = useState(false)
  const [createResult, setCreateResult] = useState<{ user: UserManagement; password: string } | null>(null)

  const [editUser, setEditUser] = useState<UserManagement | null>(null)
  const [editForm, setEditForm] = useState({
    nombres: "",
    apellidos: "",
    rol: "personal" as UserRole,
    cedula: "",
    puede_validar: false,
    puede_repositorio: false,
    puede_dashboard_visual: false,
    puede_gestionar_usuarios: false,
  })
  const [editLoading, setEditLoading] = useState(false)

  const [storagePath, setStoragePath] = useState("")
  const [configLoading, setConfigLoading] = useState(true)
  const [configSaving, setConfigSaving] = useState(false)
  const [configMessage, setConfigMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  useEffect(() => {
    setSession(getStoredSession())
  }, [])

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const config = await getSiteConfig()
        setStoragePath(config.storage_path)
      } catch {
        setStoragePath("media/repositorio")
      } finally {
        setConfigLoading(false)
      }
    }
    loadConfig()
  }, [])

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await getUsers()
      setUsers(data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cargar usuarios")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const handleLogout = () => {
    localStorage.removeItem("uleam-session")
    window.location.href = "/"
  }

  const handleSaveConfig = async () => {
    setConfigSaving(true)
    setConfigMessage(null)
    try {
      const result = await updateSiteConfig(storagePath.trim())
      setStoragePath(result.storage_path)
      setConfigMessage({ type: "success", text: "Configuración guardada correctamente" })
    } catch (e: unknown) {
      setConfigMessage({ type: "error", text: e instanceof Error ? e.message : "Error al guardar" })
    } finally {
      setConfigSaving(false)
    }
  }

  const handleCreate = async () => {
    setCreateLoading(true)
    setError("")
    try {
      const payload: CreateUserPayload = {
        nombres: createForm.nombres.trim(),
        apellidos: createForm.apellidos.trim(),
        correo_institucional: createForm.correo_institucional.trim().toLowerCase(),
        rol: createForm.rol,
        cedula: createForm.cedula.trim() || undefined,
      }
      const result = await createUser(payload)
      setCreateResult({ user: result.usuario, password: result.contrasena_default })
      setCreateForm({ nombres: "", apellidos: "", correo_institucional: "", rol: "personal", cedula: "" })
      await loadUsers()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al crear usuario")
    } finally {
      setCreateLoading(false)
    }
  }

  const openEdit = (u: UserManagement) => {
    setEditUser(u)
    setEditForm({
      nombres: u.first_name || "",
      apellidos: u.last_name || "",
      rol: u.rol,
      cedula: u.cedula || "",
      puede_validar: u.puede_validar,
      puede_repositorio: u.puede_repositorio,
      puede_dashboard_visual: u.puede_dashboard_visual,
      puede_gestionar_usuarios: u.puede_gestionar_usuarios,
    })
  }

  const handleEdit = async () => {
    if (!editUser) return
    setEditLoading(true)
    setError("")
    try {
      const payload: UpdateUserPayload = {
        nombres: editForm.nombres.trim(),
        apellidos: editForm.apellidos.trim(),
        rol: editForm.rol,
        cedula: editForm.cedula.trim() || undefined,
        puede_validar: editForm.puede_validar,
        puede_repositorio: editForm.puede_repositorio,
        puede_dashboard_visual: editForm.puede_dashboard_visual,
        puede_gestionar_usuarios: editForm.puede_gestionar_usuarios,
      }
      await updateUser(editUser.id, payload)
      setEditUser(null)
      await loadUsers()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al actualizar usuario")
    } finally {
      setEditLoading(false)
    }
  }

  const handleToggleActive = async (u: UserManagement) => {
    setError("")
    try {
      if (u.is_active) {
        if (!confirm(`¿Desactivar a ${u.nombre_completo}?`)) return
        await deleteUser(u.id)
      } else {
        await activateUser(u.id)
      }
      await loadUsers()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cambiar estado")
    }
  }

  return (
    <ProtectedRoute requiredPermission="puede_gestionar_usuarios">
      <main className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <nav className="flex items-center gap-1 bg-white rounded-lg border border-gray-200 p-1 shadow-sm">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition"
                >
                  <FolderOpen className="h-4 w-4" />
                  Repositorio
                </Link>
                <Link
                  href="/dashboard-gestion"
                  className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-slate-100 text-slate-800"
                >
                  <Users className="h-4 w-4" />
                  Gestión de Usuarios
                </Link>
              </nav>
              <div>
                <h1 className="text-2xl font-semibold">Gestión de Usuarios</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Avatar>
                <AvatarFallback>{getInitials(session?.nombreCompleto || "U")}</AvatarFallback>
              </Avatar>
              <div className="text-sm">
                <div className="font-medium">{session?.nombreCompleto}</div>
                <div className="text-xs text-muted-foreground">{session?.email}</div>
              </div>
              <Button variant="outline" onClick={handleLogout}>Cerrar sesión</Button>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setError("")}>×</Button>
            </div>
          )}

          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Usuarios del Sistema</CardTitle>
                  <CardDescription>Administra usuarios, roles y permisos</CardDescription>
                </div>
                <Button onClick={() => setShowCreate(true)}>
                  <Plus className="mr-2 h-4 w-4" />Nuevo Usuario
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12 text-slate-500">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />Cargando usuarios...
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Usuario</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Rol</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Permisos</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                            No hay usuarios registrados
                          </TableCell>
                        </TableRow>
                      ) : (
                        users.map((u) => (
                          <TableRow key={u.id} className={!u.is_active ? "opacity-50" : ""}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <Avatar>
                                  <AvatarFallback>{getInitials(u.nombre_completo)}</AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <div className="font-medium truncate">{u.nombre_completo}</div>
                                  {u.cedula && (
                                    <div className="text-xs text-muted-foreground">CI: {u.cedula}</div>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">{u.email}</TableCell>
                            <TableCell>
                              <Badge className={ROL_BADGE_COLORS[u.rol]}>{ROL_LABELS[u.rol]}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={u.is_active ? "default" : "destructive"}>
                                {u.is_active ? "Activo" : "Inactivo"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {u.puede_validar && <Badge variant="outline" className="text-xs">Validar</Badge>}
                                {u.puede_repositorio && <Badge variant="outline" className="text-xs">Repositorio</Badge>}
                                {u.puede_dashboard_visual && <Badge variant="outline" className="text-xs">Dashboard</Badge>}
                                {u.puede_gestionar_usuarios && <Badge variant="outline" className="text-xs">Gestión</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button variant="ghost" size="sm" onClick={() => openEdit(u)} title="Editar">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleActive(u)}
                                  title={u.is_active ? "Desactivar" : "Activar"}
                                >
                                  {u.is_active ? (
                                    <UserX className="h-4 w-4 text-red-500" />
                                  ) : (
                                    <UserCheck className="h-4 w-4 text-green-500" />
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {session?.rol === "administrador" && (
          <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <HardDrive className="h-5 w-5 text-slate-500" />
                  <CardTitle>Configuración de Almacenamiento</CardTitle>
                </div>
                <CardDescription>Ruta donde se almacenan los documentos aprobados del repositorio</CardDescription>
              </CardHeader>
              <CardContent>
                {configLoading ? (
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando configuración...
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium text-slate-700">Ruta de almacenamiento</Label>
                      <Input
                        value={storagePath}
                        onChange={(e) => setStoragePath(e.target.value)}
                        placeholder="media/repositorio"
                        className="mt-1.5 font-mono text-sm"
                      />
                      <p className="text-xs text-slate-400 mt-1.5">
                        Puede usar una ruta local absoluta o relativa al proyecto. Ej: <code className="bg-slate-100 px-1 rounded">/mnt/nas/compartido</code> o <code className="bg-slate-100 px-1 rounded">C:\Repositorio</code>
                      </p>
                    </div>
                    {configMessage && (
                      <div className={`text-sm px-3 py-2 rounded-lg ${
                        configMessage.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
                      }`}>
                        {configMessage.text}
                      </div>
                    )}
                    <Button onClick={handleSaveConfig} disabled={configSaving || !storagePath.trim()} className="bg-slate-900 hover:bg-slate-800 gap-2">
                      {configSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {configSaving ? "Guardando..." : "Guardar configuración"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Dialog open={showCreate} onOpenChange={(v) => { setShowCreate(v); if (!v) setCreateResult(null) }}>
        <DialogContent className="sm:max-w-lg">
          {createResult ? (
            <>
              <DialogHeader>
                <DialogTitle>Usuario Creado</DialogTitle>
                <DialogDescription>Guarda esta contraseña temporal. El usuario deberá cambiarla en su primer ingreso.</DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm">
                <div><span className="font-medium">Nombre:</span> {createResult.user.nombre_completo}</div>
                <div><span className="font-medium">Email:</span> {createResult.user.email}</div>
                <div><span className="font-medium">Rol:</span> {ROL_LABELS[createResult.user.rol]}</div>
                <div className="rounded-lg bg-yellow-50 border border-yellow-200 p-3">
                  <span className="font-medium text-yellow-800">Contraseña temporal:</span>{" "}
                  <code className="text-yellow-900 font-mono">{createResult.password}</code>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => { setCreateResult(null); setShowCreate(false) }}>Cerrar</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Nuevo Usuario</DialogTitle>
                <DialogDescription>Completa los datos para crear un nuevo usuario.</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Nombre *</Label>
                  <Input value={createForm.nombres} onChange={(e) => setCreateForm({ ...createForm, nombres: e.target.value })} />
                </div>
                <div>
                  <Label>Apellido *</Label>
                  <Input value={createForm.apellidos} onChange={(e) => setCreateForm({ ...createForm, apellidos: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <Label>Correo Institucional *</Label>
                  <Input type="email" value={createForm.correo_institucional} onChange={(e) => setCreateForm({ ...createForm, correo_institucional: e.target.value })} />
                </div>
                <div>
                  <Label>Rol *</Label>
                  <Select value={createForm.rol} onValueChange={(v) => setCreateForm({ ...createForm, rol: v as UserRole })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="personal">Personal</SelectItem>
                      <SelectItem value="asistente_calidad">Asistente de Calidad</SelectItem>
                      <SelectItem value="administrador">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Cédula *</Label>
                  <Input value={createForm.cedula} onChange={(e) => setCreateForm({ ...createForm, cedula: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
                <Button
                  onClick={handleCreate}
                  disabled={createLoading || !createForm.nombres.trim() || !createForm.apellidos.trim() || !createForm.correo_institucional.trim()}
                >
                  {createLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Crear Usuario
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editUser} onOpenChange={(v) => { if (!v) setEditUser(null) }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Usuario</DialogTitle>
            <DialogDescription>Modifica los datos, rol y permisos de {editUser?.nombre_completo}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nombres</Label>
              <Input value={editForm.nombres} onChange={(e) => setEditForm({ ...editForm, nombres: e.target.value })} />
            </div>
            <div>
              <Label>Apellidos</Label>
              <Input value={editForm.apellidos} onChange={(e) => setEditForm({ ...editForm, apellidos: e.target.value })} />
            </div>
            <div>
              <Label>Rol</Label>
              <Select value={editForm.rol} onValueChange={(v) => setEditForm({ ...editForm, rol: v as UserRole })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="personal">Personal</SelectItem>
                  <SelectItem value="asistente_calidad">Asistente de Calidad</SelectItem>
                  <SelectItem value="administrador">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Cédula</Label>
              <Input value={editForm.cedula} onChange={(e) => setEditForm({ ...editForm, cedula: e.target.value })} />
            </div>
          </div>
          <div className="mt-2 space-y-3">
            <Label>Permisos</Label>
            <div className="grid grid-cols-2 gap-2">
              {([
                ["puede_validar", "Puede Validar"],
                ["puede_repositorio", "Puede Repositorio"],
                ["puede_dashboard_visual", "Puede Dashboard Visual"],
                ["puede_gestionar_usuarios", "Puede Gestionar Usuarios"],
              ] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between rounded-lg border p-2">
                  <span className="text-sm">{label}</span>
                  <Switch
                    checked={editForm[key]}
                    onCheckedChange={(v) => setEditForm({ ...editForm, [key]: v })}
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUser(null)}>Cancelar</Button>
            <Button onClick={handleEdit} disabled={editLoading || !editForm.nombres.trim() || !editForm.apellidos.trim()}>
              {editLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar Cambios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ProtectedRoute>
  )
}
