// frontend/app/dashboard/page.tsx
const dummyFiles = [
  { id: 1, name: "silabo_programacion_i.pdf", type: "Sílabo", status: "Aprobado", date: "2026-05-14" },
  { id: 2, name: "rubrica_evaluacion_v1.pdf", type: "Rúbrica", status: "Rechazado", date: "2026-05-13" },
  { id: 3, name: "solicitud_ppp_vinces.pdf", type: "PPP", status: "Procesando", date: "2026-05-14" },
];

export default function Dashboard() {
  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      <h1 className="text-2xl font-bold mb-6 text-navy-900">OneDrive Institucional - ULEAM</h1>
      
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-100 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 font-semibold text-gray-700">Documento</th>
              <th className="px-6 py-4 font-semibold text-gray-700">Tipo</th>
              <th className="px-6 py-4 font-semibold text-gray-700">Estado</th>
              <th className="px-6 py-4 font-semibold text-gray-700">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {dummyFiles.map((file) => (
              <tr key={file.id} className="border-b border-gray-100 hover:bg-gray-50 transition">
                <td className="px-6 py-4 text-blue-600 font-medium">{file.name}</td>
                <td className="px-6 py-4 text-gray-600">{file.type}</td>
                <td className="px-6 py-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    file.status === 'Aprobado' ? 'bg-green-100 text-green-700' : 
                    file.status === 'Rechazado' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {file.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-gray-500">{file.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Dentro del mismo page.tsx, arriba de la tabla:
<div className="mb-8 flex items-center gap-4 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
  <div className="flex-1">
    <label className="block text-sm font-medium text-gray-700 mb-2">Seleccionar tipo de documento</label>
    <select className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500">
      <option value="silabo">Sílabo de Materia</option>
      <option value="rubrica">Rúbrica de Evaluación</option>
      <option value="ppp">Solicitud de Prácticas (PPP)</option>
      <option value="matriz">Matriz de Seguimiento</option>
    </select>
  </div>
  
  <div className="flex-none pt-6">
    <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-md transition">
      Subir Archivo
    </button>
  </div>
</div>