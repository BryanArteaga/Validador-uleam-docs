"use client"

import React, { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import ProtectedRoute from "@/components/protected-route"
import MainLayout, { type Notice } from "@/components/main-layout"
import { Plus, Pencil, Trash2, Loader2, AlertCircle, Users, FolderOpen, CheckCircle2, CircleAlert, Power, PowerOff } from "lucide-react"
import { getFormats, createFormat, updateFormat, deleteFormat, toggleFormat, getEjes, createEje, updateEje, deleteEje, getFormatDefaults } from "@/lib/api"
import type { FormatTemplate, FormatPayload, TipoDocumentoFormato, Eje } from "@/lib/types"
import { useRouter } from "next/navigation"

const TIPO_DOCUMENTO_LABELS: Record<string, string> = {
  digital: "Digital",
  escaneado: "Escaneado",
  ambos: "Ambos",
}

const TIPO_DOCUMENTO_COLORS: Record<string, string> = {
  digital: "bg-blue-100 text-blue-800",
  escaneado: "bg-amber-100 text-amber-800",
  ambos: "bg-slate-100 text-slate-700",
}

export default function FormatosPage() {
  const router = useRouter()
  const [formats, setFormats] = useState<FormatTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState<Notice>(null)
  const [page, setPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [filterEje, setFilterEje] = useState<number | null>(null)
  const pageSize = 20

  const [ejes, setEjes] = useState<Eje[]>([])
  const [showNewEjeInput, setShowNewEjeInput] = useState(false)
  const [newEjeName, setNewEjeName] = useState("")
  const [newEjeLoading, setNewEjeLoading] = useState(false)

  const [showEjeManager, setShowEjeManager] = useState(false)
  const [editingEje, setEditingEje] = useState<Eje | null>(null)
  const [editingEjeName, setEditingEjeName] = useState("")

  const [showDialog, setShowDialog] = useState(false)
  const [editingFormat, setEditingFormat] = useState<FormatTemplate | null>(null)
  const [formLoading, setFormLoading] = useState(false)

  const [form, setForm] = useState<FormatPayload>({
    nombre: "",
    descripcion: "",
    eje: null,
    elementos_requeridos: {},
    permitir_sin_ocr: true,
    tipo_documento: "ambos",
    min_firmas: 1,
    min_sellos: 0,
    requiere_logo: true,
    requiere_fecha: true,
    activa: true,
  })

  const [jsonInput, setJsonInput] = useState("{}")
  const [jsonError, setJsonError] = useState("")

  const [confirmDelete, setConfirmDelete] = useState<{
    open: boolean
    formato: FormatTemplate | null
  }>({ open: false, formato: null })

  const [confirmToggle, setConfirmToggle] = useState<{
    open: boolean
    formato: FormatTemplate | null
  }>({ open: false, formato: null })

  const [confirmDeleteEje, setConfirmDeleteEje] = useState<{
    open: boolean
    eje: Eje | null
  }>({ open: false, eje: null })

  const [confirmLoading, setConfirmLoading] = useState(false)

  const [successModal, setSuccessModal] = useState<{
    open: boolean
    title: string
    description: string
  }>({ open: false, title: "", description: "" })

  const [errorModal, setErrorModal] = useState<{
    open: boolean
    title: string
    description: string
  }>({ open: false, title: "", description: "" })

  useEffect(() => {
    loadEjes()
  }, [])

  useEffect(() => {
    loadFormats(page)
  }, [page])

  useEffect(() => {
    loadFormats(1)
  }, [filterEje])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const loadEjes = async () => {
    try {
      const data = await getEjes()
      setEjes(data)
    } catch { /* silent */ }
  }

  const loadFormats = async (p = page) => {
    setLoading(true)
    setError("")
    try {
      const data = await getFormats(p, filterEje)
      setFormats(data.results || [])
      setTotalCount(data.count || 0)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cargar formatos")
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingFormat(null)
    setForm({
      nombre: "",
      descripcion: "",
      eje: null,
      elementos_requeridos: {},
      permitir_sin_ocr: true,
      tipo_documento: "ambos",
      min_firmas: 1,
      min_sellos: 0,
      requiere_logo: true,
      requiere_fecha: true,
      activa: true,
    })
    setJsonInput("{}")
    setJsonError("")
    setShowDialog(true)
  }

  const handleEjeSelect = async (ejeId: number) => {
    const eje = ejes.find(e => e.id === ejeId)
    setForm(prev => ({ ...prev, eje: ejeId }))
    if (!editingFormat && eje) {
      try {
        const defaults = await getFormatDefaults(ejeId.toString(), eje.nombre)
        const json = defaults.elementos_requeridos || {}
        setJsonInput(Object.keys(json).length > 0 ? JSON.stringify(json, null, 2) : "{}")
      } catch { /* silent */ }
    }
  }

  const handleCreateEje = async () => {
    const nombre = newEjeName.trim()
    if (!nombre) return
    setNewEjeLoading(true)
    try {
      const eje = await createEje({ nombre })
      setEjes(prev => [...prev, eje])
      setForm(prev => ({ ...prev, eje: eje.id }))
      setNewEjeName("")
      setShowNewEjeInput(false)
      try {
        const defaults = await getFormatDefaults(eje.id.toString(), nombre)
        const json = defaults.elementos_requeridos || {}
        if (Object.keys(json).length > 0) setJsonInput(JSON.stringify(json, null, 2))
      } catch { /* silent */ }
      setSuccessModal({ open: true, title: "Eje creado", description: `"${nombre}" fue creado correctamente. Seleccionado en el formato.` })
    } catch (e: unknown) {
      setErrorModal({ open: true, title: "Error al crear eje", description: e instanceof Error ? e.message : "No se pudo crear el eje. Intenta de nuevo." })
    } finally {
      setNewEjeLoading(false)
    }
  }

  const handleRenameEje = async (eje: Eje) => {
    const nombre = editingEjeName.trim()
    if (!nombre || nombre === eje.nombre) { setEditingEje(null); return }
    try {
      const updated = await updateEje(eje.id, { nombre })
      setEjes(prev => prev.map(e => e.id === eje.id ? updated : e))
      setEditingEje(null)
      setSuccessModal({ open: true, title: "Eje renombrado", description: `Ahora se llama "${nombre}".` })
    } catch (e: unknown) {
      setErrorModal({ open: true, title: "Error al renombrar eje", description: e instanceof Error ? e.message : "No se pudo renombrar el eje." })
    }
  }

  const handleDeleteEje = (eje: Eje) => {
    setConfirmDeleteEje({ open: true, eje })
  }

  const confirmDeleteEjeAction = async () => {
    if (!confirmDeleteEje.eje) return
    setConfirmLoading(true)
    try {
      await deleteEje(confirmDeleteEje.eje.id)
      const nombre = confirmDeleteEje.eje.nombre
      setEjes(prev => prev.filter(e => e.id !== confirmDeleteEje.eje!.id))
      if (form.eje === confirmDeleteEje.eje.id) setForm({ ...form, eje: null })
      setConfirmDeleteEje({ open: false, eje: null })
      setSuccessModal({ open: true, title: "Eje eliminado", description: `"${nombre}" fue eliminado correctamente.` })
    } catch (e: unknown) {
      setConfirmDeleteEje({ open: false, eje: null })
      setErrorModal({ open: true, title: "Error al eliminar eje", description: e instanceof Error ? e.message : "No se pudo eliminar el eje. Intenta de nuevo." })
    } finally {
      setConfirmLoading(false)
    }
  }

  const handleEdit = (formato: FormatTemplate) => {
    setEditingFormat(formato)
    setForm({
      nombre: formato.nombre,
      descripcion: formato.descripcion,
      eje: formato.eje,
      elementos_requeridos: formato.elementos_requeridos,
      permitir_sin_ocr: formato.permitir_sin_ocr,
      tipo_documento: formato.tipo_documento,
      min_firmas: formato.min_firmas,
      min_sellos: formato.min_sellos,
      requiere_logo: formato.requiere_logo,
      requiere_fecha: formato.requiere_fecha,
      activa: formato.activa,
    })
    setJsonInput(JSON.stringify(formato.elementos_requeridos, null, 2))
    setJsonError("")
    setShowDialog(true)
  }

  const handleSave = async () => {
    if (!form.eje) {
      setNotice({ kind: "warning", title: "Eje requerido", description: "Debes seleccionar o crear un eje para el formato." })
      return
    }

    let elementos: Record<string, string[]> = {}
    try {
      elementos = JSON.parse(jsonInput)
      if (typeof elementos !== 'object' || Array.isArray(elementos)) {
        setJsonError("El JSON debe ser un objeto con arrays de strings")
        return
      }
    } catch {
      setJsonError("JSON inválido. Verifica la sintaxis.")
      return
    }

    setFormLoading(true)
    setJsonError("")
    setError("")

    try {
      const payload: FormatPayload = {
        ...form,
        nombre: form.nombre.trim(),
        descripcion: form.descripcion?.trim() || "",
        elementos_requeridos: elementos,
      }

      if (editingFormat) {
        await updateFormat(editingFormat.id, payload)
        setShowDialog(false)
        setSuccessModal({ open: true, title: "Formato actualizado", description: "Los cambios se han guardado correctamente." })
      } else {
        await createFormat(payload)
        setShowDialog(false)
        setSuccessModal({ open: true, title: "Formato creado", description: "El formato se ha creado correctamente." })
      }

      await loadFormats(page)
    } catch (e: unknown) {
      setErrorModal({ open: true, title: "Error al guardar", description: e instanceof Error ? e.message : "No se pudo guardar el formato. Intenta de nuevo." })
    } finally {
      setFormLoading(false)
    }
  }

  const handleToggleActive = (formato: FormatTemplate) => {
    setConfirmToggle({ open: true, formato })
  }

  const handleDelete = (formato: FormatTemplate) => {
    setConfirmDelete({ open: true, formato })
  }

  const confirmToggleFormat = async () => {
    if (!confirmToggle.formato) return
    setConfirmLoading(true)
    try {
      await toggleFormat(confirmToggle.formato.id, !confirmToggle.formato.activa)
      const wasActive = confirmToggle.formato.activa
      setConfirmToggle({ open: false, formato: null })
      setSuccessModal({
        open: true,
        title: wasActive ? "Formato desactivado" : "Formato activado",
        description: wasActive
          ? "El formato ya no estará disponible para validación."
          : "El formato ahora está disponible para validación."
      })
      await loadFormats(page)
    } catch (e: unknown) {
      setConfirmToggle({ open: false, formato: null })
      setErrorModal({ open: true, title: "Error al cambiar estado", description: e instanceof Error ? e.message : "No se pudo cambiar el estado del formato." })
    } finally {
      setConfirmLoading(false)
    }
  }

  const confirmDeleteFormat = async () => {
    if (!confirmDelete.formato) return
    setConfirmLoading(true)
    try {
      await deleteFormat(confirmDelete.formato.id)
      setConfirmDelete({ open: false, formato: null })
      setSuccessModal({
        open: true,
        title: "Formato eliminado",
        description: "El formato ha sido eliminado permanentemente."
      })
      await loadFormats(page)
    } catch (e: unknown) {
      setConfirmDelete({ open: false, formato: null })
      setErrorModal({ open: true, title: "Error al eliminar", description: e instanceof Error ? e.message : "No se pudo eliminar el formato." })
    } finally {
      setConfirmLoading(false)
    }
  }

  return (
    <ProtectedRoute requiredPermission="puede_gestionar_usuarios">
      <MainLayout activeTab="formatos" notice={notice} onNoticeChange={setNotice} onTabChange={(tab) => router.push(`/main?tab=${tab}`)}>
        {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
              <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setError("")}>×</Button>
            </div>
          )}

          {/* ── Gestionar Ejes ──────────────────────────────── */}
          <div className="mb-4">
            <button
              onClick={() => setShowEjeManager(!showEjeManager)}
              className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 mb-2"
            >
              <FolderOpen className="h-4 w-4" />
              Gestionar Ejes ({ejes.length})
              <span className="text-xs text-slate-400">{showEjeManager ? "▲" : "▼"}</span>
            </button>
            {showEjeManager && (
              <Card>
                <CardContent className="p-4">
                  <div className="space-y-2">
                    {ejes.length === 0 && (
                      <p className="text-sm text-muted-foreground">No hay ejes creados.</p>
                    )}
                    {ejes.map((eje) => (
                      <div key={eje.id} className="flex items-center justify-between rounded-lg border p-2">
                        {editingEje?.id === eje.id ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Input
                              value={editingEjeName}
                              onChange={(e) => setEditingEjeName(e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter") handleRenameEje(eje); if (e.key === "Escape") setEditingEje(null) }}
                              className="h-8 flex-1"
                              autoFocus
                            />
                            <Button size="sm" onClick={() => handleRenameEje(eje)} className="h-8">OK</Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingEje(null)} className="h-8">X</Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium">{eje.nombre}</span>
                              <Badge variant="outline" className="text-xs">{eje.formatos_count} formato(s)</Badge>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost" size="sm"
                                onClick={() => { setEditingEje(eje); setEditingEjeName(eje.nombre) }}
                                title="Renombrar"
                              ><Pencil className="h-3 w-3" /></Button>
                              <Button
                                variant="ghost" size="sm"
                                onClick={() => handleDeleteEje(eje)}
                                title="Eliminar"
                                disabled={eje.formatos_count > 0}
                              ><Trash2 className="h-3 w-3 text-red-500" /></Button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Formatos de Validación</CardTitle>
                  <CardDescription>Define las reglas de validación para cada tipo de documento</CardDescription>
                </div>
                <Button onClick={handleCreate}>
                  <Plus className="mr-2 h-4 w-4" />Nuevo Formato
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5 mb-4 pb-4 border-b border-slate-100">
                <button
                  onClick={() => { setFilterEje(null); setPage(1) }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    filterEje === null
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Todos ({totalCount})
                </button>
                {ejes.map(eje => (
                  <button
                    key={eje.id}
                    onClick={() => { setFilterEje(eje.id); setPage(1) }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      filterEje === eje.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {eje.nombre}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-12 text-slate-500" aria-label="Cargando formatos">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />Cargando formatos...
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <Table role="table" aria-label="Formatos de validación">
                    <TableHeader>
                      <TableRow role="row">
                        <TableHead role="columnheader">Nombre</TableHead>
                        <TableHead role="columnheader">Eje</TableHead>
                        <TableHead role="columnheader">Tipo</TableHead>
                        <TableHead role="columnheader">Firmas</TableHead>
                        <TableHead role="columnheader">Sellos</TableHead>
                        <TableHead role="columnheader">Logo</TableHead>
                        <TableHead role="columnheader">Fecha</TableHead>
                        <TableHead role="columnheader">Estado</TableHead>
                        <TableHead role="columnheader" className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {formats.length === 0 ? (
                        <TableRow role="row">
                          <TableCell role="cell" colSpan={9} className="py-8 text-center text-slate-500">
                            No hay formatos de validación creados
                          </TableCell>
                        </TableRow>
                      ) : (
                        formats.map((f) => (
                          <TableRow key={f.id} role="row" className={!f.activa ? "opacity-50" : ""}>
                            <TableCell role="cell">
                              <div className="min-w-0">
                                <div className="font-medium truncate">{f.nombre}</div>
                                {f.descripcion && (
                                  <div className="text-xs text-muted-foreground truncate max-w-[200px]">{f.descripcion}</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell role="cell">
                              <Badge variant="outline" className="text-xs">{f.eje_nombre || "Sin eje"}</Badge>
                            </TableCell>
                            <TableCell role="cell">
                              <Badge className={TIPO_DOCUMENTO_COLORS[f.tipo_documento]}>
                                {TIPO_DOCUMENTO_LABELS[f.tipo_documento]}
                              </Badge>
                            </TableCell>
                            <TableCell role="cell" className="text-center">{f.min_firmas}</TableCell>
                            <TableCell role="cell" className="text-center">{f.min_sellos}</TableCell>
                            <TableCell role="cell" className="text-center">
                              {f.requiere_logo ? (
                                <span className="text-green-600">✓</span>
                              ) : (
                                <span className="text-slate-400">✗</span>
                              )}
                            </TableCell>
                            <TableCell role="cell" className="text-center">
                              {f.requiere_fecha ? (
                                <span className="text-green-600">✓</span>
                              ) : (
                                <span className="text-slate-400">✗</span>
                              )}
                            </TableCell>
                            <TableCell role="cell">
                              <Badge variant={f.activa ? "default" : "secondary"}>
                                {f.activa ? "Activo" : "Inactivo"}
                              </Badge>
                            </TableCell>
                            <TableCell role="cell" className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEdit(f)}
                                  aria-label={`Editar formato ${f.nombre}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleToggleActive(f)}
                                  aria-label={`${f.activa ? 'Desactivar' : 'Activar'} formato ${f.nombre}`}
                                  role="switch"
                                  aria-checked={f.activa}
                                >
                                  {f.activa ? (
                                    <PowerOff className="h-4 w-4 text-red-500" />
                                  ) : (
                                    <Power className="h-4 w-4 text-green-500" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDelete(f)}
                                  aria-label={`Eliminar formato ${f.nombre}`}
                                >
                                  <Trash2 className="h-4 w-4 text-red-500" />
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

              {totalCount > pageSize && (
                <div className="flex items-center justify-between px-4 py-3 border-t">
                  <span className="text-sm text-muted-foreground">
                    Mostrando {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, totalCount)} de {totalCount}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      variant="outline" size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage(p => p - 1)}
                    >Anterior</Button>
                    {Array.from({ length: Math.ceil(totalCount / pageSize) }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === Math.ceil(totalCount / pageSize) || Math.abs(p - page) <= 1)
                      .reduce<(number | "ellipsis")[]>((acc, p, i, arr) => {
                        if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("ellipsis")
                        acc.push(p)
                        return acc
                      }, [])
                      .map((item, i) =>
                        item === "ellipsis" ? (
                          <span key={`e${i}`} className="px-2 py-1 text-sm text-muted-foreground">...</span>
                        ) : (
                          <Button
                            key={item}
                            variant={page === item ? "default" : "outline"}
                            size="sm"
                            onClick={() => setPage(item)}
                          >{item}</Button>
                        )
                      )}
                    <Button
                      variant="outline" size="sm"
                      disabled={page >= Math.ceil(totalCount / pageSize)}
                      onClick={() => setPage(p => p + 1)}
                    >Siguiente</Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

      {/* ── Dialog Crear/Editar Formato ──────────────────────────── */}
      <Dialog open={showDialog} onOpenChange={(v) => { if (!v) setShowDialog(false) }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingFormat ? 'Editar Formato' : 'Nuevo Formato'}</DialogTitle>
            <DialogDescription>
              {editingFormat
                ? `Modifica las reglas de validación para "${editingFormat.nombre}"`
                : "Configura las reglas de validación para un nuevo formato."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label htmlFor="format-nombre">Nombre *</Label>
              <Input
                id="format-nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej: Memorando Institucional"
                aria-required="true"
              />
            </div>

            <div className="col-span-2">
              <Label htmlFor="format-descripcion">Descripción</Label>
              <Input
                id="format-descripcion"
                value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                placeholder="Descripción opcional del formato"
              />
            </div>

            <div>
              <Label>Tipo de documento</Label>
              <Select value={form.tipo_documento} onValueChange={(v) => setForm({ ...form, tipo_documento: v as TipoDocumentoFormato })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="digital">PDF Digital</SelectItem>
                  <SelectItem value="escaneado">PDF Escaneado</SelectItem>
                  <SelectItem value="ambos">Ambos</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Eje</Label>
              {showNewEjeInput ? (
                <div className="flex gap-1 mt-1">
                  <Input
                    value={newEjeName}
                    onChange={(e) => setNewEjeName(e.target.value)}
                    placeholder="Nombre del nuevo eje"
                    onKeyDown={(e) => { if (e.key === "Enter") handleCreateEje(); if (e.key === "Escape") { setShowNewEjeInput(false); setNewEjeName("") } }}
                    autoFocus
                  />
                  <Button size="sm" onClick={handleCreateEje} disabled={newEjeLoading || !newEjeName.trim()}>
                    {newEjeLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "OK"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowNewEjeInput(false); setNewEjeName("") }}>X</Button>
                </div>
              ) : (
                <Select
                  value={form.eje?.toString() || ""}
                  onValueChange={(v) => {
                    if (v === "__new__") { setShowNewEjeInput(true); return }
                    handleEjeSelect(parseInt(v))
                  }}
                >
                  <SelectTrigger className="w-full"><SelectValue placeholder="Seleccionar eje..." /></SelectTrigger>
                  <SelectContent>
                    {ejes.map((eje) => (
                      <SelectItem key={eje.id} value={eje.id.toString()}>{eje.nombre}</SelectItem>
                    ))}
                    <SelectItem value="__new__" className="text-blue-600 font-medium">+ Agregar nuevo eje</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>

            <div>
              <Label htmlFor="format-min-firmas">Mín. firmas</Label>
              <Input
                id="format-min-firmas"
                type="number"
                min="0"
                max="10"
                value={form.min_firmas}
                onChange={(e) => setForm({ ...form, min_firmas: parseInt(e.target.value) || 0 })}
              />
            </div>

            <div>
              <Label htmlFor="format-min-sellos">Mín. sellos</Label>
              <Input
                id="format-min-sellos"
                type="number"
                min="0"
                max="10"
                value={form.min_sellos}
                onChange={(e) => setForm({ ...form, min_sellos: parseInt(e.target.value) || 0 })}
              />
            </div>

            <div></div>

            <div className="col-span-2 space-y-2">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="format-logo">Requiere logo institucional</Label>
                  <p className="text-xs text-muted-foreground">Validar presencia del logo ULEAM</p>
                </div>
                <Switch
                  id="format-logo"
                  checked={form.requiere_logo}
                  onCheckedChange={(v) => setForm({ ...form, requiere_logo: v })}
                  role="switch"
                  aria-label="Requiere logo"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="format-fecha">Requiere fecha</Label>
                  <p className="text-xs text-muted-foreground">Validar presencia de fecha</p>
                </div>
                <Switch
                  id="format-fecha"
                  checked={form.requiere_fecha}
                  onCheckedChange={(v) => setForm({ ...form, requiere_fecha: v })}
                  role="switch"
                  aria-label="Requiere fecha"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="format-ocr">Permitir sin OCR</Label>
                  <p className="text-xs text-muted-foreground">Para documentos digitales puros</p>
                </div>
                <Switch
                  id="format-ocr"
                  checked={form.permitir_sin_ocr}
                  onCheckedChange={(v) => setForm({ ...form, permitir_sin_ocr: v })}
                  role="switch"
                  aria-label="Permitir sin OCR"
                />
              </div>
            </div>

            <div className="col-span-2">
              <Label>Elementos requeridos</Label>
              {(() => {
                let parsed: Record<string, string[]> = {}
                try { parsed = JSON.parse(jsonInput) } catch { /* ignore */ }
                const keys = Object.keys(parsed)
                if (keys.length === 0) {
                  return <p className="mt-1.5 text-sm text-muted-foreground">Sin elementos definidos</p>
                }
                return (
                  <div className="mt-1.5 space-y-1">
                    {keys.map(k => (
                      <div key={k} className="flex items-center gap-2 text-sm">
                        <span className="font-medium">{k}</span>
                        <span className="text-muted-foreground">({parsed[k].length} keyword{parsed[k].length !== 1 ? 's' : ''})</span>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button
              onClick={handleSave}
              disabled={formLoading || !form.nombre.trim() || !form.eje}
            >
              {formLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingFormat ? 'Guardar Cambios' : 'Crear Formato'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal Confirmar Activar/Desactivar ──────────────────── */}
      <Dialog open={confirmToggle.open} onOpenChange={(v) => { if (!v) setConfirmToggle({ open: false, formato: null }) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmToggle.formato?.activa ? 'Desactivar' : 'Activar'} Formato</DialogTitle>
            <DialogDescription>
              {confirmToggle.formato?.activa
                ? `¿Estás seguro de desactivar "${confirmToggle.formato?.nombre}"? Los documentos no se podrán validar con este formato.`
                : `¿Estás seguro de activar "${confirmToggle.formato?.nombre}"? Este formato estará disponible para validación.`
              }
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmToggle({ open: false, formato: null })}>
              Cancelar
            </Button>
            <Button
              variant={confirmToggle.formato?.activa ? "destructive" : "default"}
              onClick={confirmToggleFormat}
              disabled={confirmLoading}
            >
              {confirmLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {confirmToggle.formato?.activa ? 'Desactivar' : 'Activar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal Confirmar Eliminar ────────────────────────────── */}
      <Dialog open={confirmDelete.open} onOpenChange={(v) => { if (!v) setConfirmDelete({ open: false, formato: null }) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar Formato</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de eliminar el formato "{confirmDelete.formato?.nombre}"?
              Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete({ open: false, formato: null })}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteFormat}
              disabled={confirmLoading}
            >
              {confirmLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal Confirmar Eliminar Eje ─────────────────────────── */}
      <Dialog open={confirmDeleteEje.open} onOpenChange={(v) => { if (!v) setConfirmDeleteEje({ open: false, eje: null }) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar Eje</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de eliminar el eje "{confirmDeleteEje.eje?.nombre}"?
              {confirmDeleteEje.eje?.formatos_count
                ? ` Tiene ${confirmDeleteEje.eje.formatos_count} formato(s) asignado(s).`
                : " Esta acción no se puede deshacer."
              }
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteEje({ open: false, eje: null })}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteEjeAction}
              disabled={confirmLoading}
            >
              {confirmLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal Éxito ────────────────────────────────────────────── */}
      <Dialog open={successModal.open} onOpenChange={(v) => { if (!v) setSuccessModal({ open: false, title: "", description: "" }) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              {successModal.title}
            </DialogTitle>
            <DialogDescription>{successModal.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setSuccessModal({ open: false, title: "", description: "" })}>
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Modal Error ────────────────────────────────────────────── */}
      <Dialog open={errorModal.open} onOpenChange={(v) => { if (!v) setErrorModal({ open: false, title: "", description: "" }) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <CircleAlert className="h-5 w-5 text-red-600" />
              {errorModal.title}
            </DialogTitle>
            <DialogDescription>{errorModal.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setErrorModal({ open: false, title: "", description: "" })}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </MainLayout>
    </ProtectedRoute>
  )
}
