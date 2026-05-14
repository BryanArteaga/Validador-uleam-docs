"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function DashboardRevisorPage() {
  const router = useRouter()

  useEffect(() => {
    // Crear una sesión de revisor para testing
    const mockSession = {
      accessToken: "mock-token-revisor",
      access: "mock-token-revisor",
      refreshToken: "mock-refresh-token",
      username: "revisor@uleam.edu.ec",
      email: "revisor@uleam.edu.ec",
      nombreCompleto: "Ing. Carlos Lopez",
      cedula: "1999999999",
      mustChangePassword: false,
      isStaff: true,
      isSuperuser: false,
      institucionalRole: "revisor",
    }

    if (typeof window !== "undefined") {
      window.localStorage.setItem("uleam-session", JSON.stringify(mockSession))
    }

    // Redirigir a /reviewer
    router.replace("/reviewer")
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">
      <div className="text-center">
        <p className="text-slate-600">Iniciando sesión como revisor...</p>
      </div>
    </div>
  )
}
