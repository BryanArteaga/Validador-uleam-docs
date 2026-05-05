import { Document, User, UserStats } from "./types"

export const mockUser: User = {
  id: "1",
  name: "Juan Perez",
  email: "juan.perez@uleam.edu.ec",
  remainingAttempts: 3,
  maxAttempts: 5,
}

export const mockDocuments: Document[] = [
  {
    id: "1",
    fileName: "Informe_Final_V1.pdf",
    uploadDate: "20/04/2026",
    uploadTime: "14:32:15",
    status: "rechazado",
    format: "Informe de Vinculación",
    validationTime: 8,
    rejectionReason: "El documento no cumple con el formato requerido",
    differences: [
      {
        elemento: "Logo",
        requerido: "Posición superior izquierda, 50x50px",
        actual: "Posición centro, 40x40px",
        problema: "Logo descentrado y con tamaño incorrecto"
      },
      {
        elemento: "Firma",
        requerido: "Firma manuscrita en cuadrante inferior derecho",
        actual: "Sin firma detectada",
        problema: "Falta la firma del tutor en la página 3"
      }
    ]
  },
  {
    id: "2",
    fileName: "Certificado_Tutor.pdf",
    uploadDate: "18/04/2026",
    uploadTime: "10:15:42",
    status: "aprobado",
    format: "Certificado de Tutoría",
    validationTime: 5,
  },
  {
    id: "3",
    fileName: "Solicitud_Registro.pdf",
    uploadDate: "15/04/2026",
    uploadTime: "09:47:20",
    status: "aprobado",
    format: "Solicitud de Registro",
    validationTime: 6,
  },
]

export const mockStats: UserStats = {
  approved: 1,
  rejected: 2,
  pending: 0,
  attemptsRemaining: 3,
  maxAttempts: 5,
}
