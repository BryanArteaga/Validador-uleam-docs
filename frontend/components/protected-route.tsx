"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import UnauthorizedPage from "./unauthorized-page"

type SessionPermissions = {
  puede_validar?: boolean
  puede_repositorio?: boolean
  puede_dashboard_visual?: boolean
  puede_gestionar_usuarios?: boolean
  puede_formatos?: boolean
}

type StoredSession = {
  accessToken?: string
  access?: string
  refreshToken?: string
  email?: string
  nombreCompleto?: string
  rol?: string
  permissions?: SessionPermissions
  puede_validar?: boolean
  puede_repositorio?: boolean
  puede_dashboard_visual?: boolean
  puede_gestionar_usuarios?: boolean
  puede_formatos?: boolean
  isStaff?: boolean
  isSuperuser?: boolean
  [key: string]: unknown
}

interface ProtectedRouteProps {
  requiredPermission: keyof SessionPermissions
  children: React.ReactNode
}

function getStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null
  const raw = window.localStorage.getItem("uleam-session")
  if (!raw) return null
  try {
    return JSON.parse(raw) as StoredSession
  } catch {
    return null
  }
}

function hasPermission(session: StoredSession, permission: keyof SessionPermissions): boolean {
  if (!session) return false

  // Admin/superuser always have access
  if (session.isStaff || session.isSuperuser) return true

  // Check permissions object (new format)
  if (session.permissions && typeof session.permissions[permission] === "boolean") {
    return session.permissions[permission]
  }

  // Check flat permission fields (legacy/compat format)
  if (typeof session[permission] === "boolean") {
    return session[permission]
  }

  return false
}

export default function ProtectedRoute({ requiredPermission, children }: ProtectedRouteProps) {
  const router = useRouter()
  const [status, setStatus] = useState<"loading" | "authorized" | "unauthorized" | "no-session">("loading")

  useEffect(() => {
    const session = getStoredSession()

    if (!session) {
      setStatus("no-session")
      return
    }

    if (hasPermission(session, requiredPermission)) {
      setStatus("authorized")
    } else {
      setStatus("unauthorized")
    }
  }, [requiredPermission])

  useEffect(() => {
    if (status === "no-session") {
      router.replace("/")
    }
  }, [status, router])

  if (status === "loading") {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-900 border-t-transparent mx-auto" />
          <p className="text-sm text-slate-500">Verificando acceso...</p>
        </div>
      </main>
    )
  }

  if (status === "no-session") {
    return null
  }

  if (status === "unauthorized") {
    return <UnauthorizedPage />
  }

  return <>{children}</>
}
