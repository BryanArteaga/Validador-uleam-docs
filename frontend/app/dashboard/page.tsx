'use client';

import { useState, useEffect } from 'react';

interface Documento {
  id: number;
  nombre_archivo: string;
  tipo_documento: string;
  estado: string;
  fecha_subida: string;
}

export default function Dashboard() {
  const [files, setFiles] = useState<Documento[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [tipoDoc, setTipoDoc] = useState('PPP');
  const [loading, setLoading] = useState(false);

  // Tu token personal para pruebas
  const MI_TOKEN = "86c675e7a1a79304635c0d93648a6f4be3fb22ad";

  // --- 1. CARGAR EL HISTORIAL (GET) ---
  const fetchFiles = async () => {
    try {
      // 🔄 Corregido al endpoint unificado para evitar el 404
      const res = await fetch('http://127.0.0.1:8000/api/documentos/', {
        headers: {
          'Authorization': `Token ${MI_TOKEN}` 
        }
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(data);
      } else {
        console.error("Error al obtener archivos:", res.status);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  // --- 2. FUNCIÓN DE SUBIDA (POST) ---
  const handleUpload = async () => {
    if (!selectedFile) {
      alert("Por favor, selecciona un archivo primero.");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('archivo', selectedFile); 
    formData.append('tipo_documento', tipoDoc);

    try {
      // 🔄 Corregido al endpoint unificado
      const response = await fetch('http://127.0.0.1:8000/api/documentos/', {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Token ${MI_TOKEN}`
        }
      });
      
      if (response.ok) {
        alert("¡Archivo guardado en el repositorio local!");
        setSelectedFile(null);
        fetchFiles(); // Refresca la tabla automáticamente
      } else {
        const errorData = await response.json();
        console.error("Detalle del error:", errorData);
        alert("El servidor rechazó el archivo.");
      }
    } catch (error) {
      console.error("Error:", error);
      alert("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 bg-gray-50 min-h-screen font-sans">
      <h1 className="text-2xl font-bold mb-6 text-slate-800">OneDrive Institucional - ULEAM</h1>
      
      <div className="mb-8 flex flex-col md:flex-row items-end gap-4 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <div className="flex-1 w-full">
          <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de documento</label>
          <select 
            value={tipoDoc}
            onChange={(e) => setTipoDoc(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 text-gray-700"
          >
            <option value="PPP">Solicitud de Prácticas (PPP)</option>
            <option value="Silabo">Sílabo de Materia</option>
            <option value="Rubrica">Rúbrica de Evaluación</option>
            <option value="Matriz">Matriz de Seguimiento</option>
          </select>
        </div>

        <div className="flex-1 w-full">
          <label className="block text-sm font-medium text-gray-700 mb-2">Seleccionar archivo</label>
          <input 
            type="file" 
            accept=".pdf"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 rounded-md border border-gray-200"
          />
        </div>
        
        <button 
          onClick={handleUpload}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-8 rounded-md transition disabled:bg-gray-400 min-w-[150px]"
        >
          {loading ? 'Subiendo...' : 'Subir Archivo'}
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-gray-200">
            <tr>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Documento</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Tipo</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Estado</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Fecha de Subida</th>
            </tr>
          </thead>
          <tbody>
            {files.length > 0 ? (
              files.map((file) => (
                <tr key={file.id} className="border-b border-gray-100 hover:bg-slate-50 transition">
                  <td className="px-6 py-4 text-blue-600 font-medium text-sm">{file.nombre_archivo}</td>
                  <td className="px-6 py-4 text-slate-600 text-sm">{file.tipo_documento}</td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                      file.estado === 'Aprobado' ? 'bg-green-100 text-green-700' : 
                      file.estado === 'Rechazado' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {file.estado}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-sm">
                    {file.fecha_subida ? new Date(file.fecha_subida).toLocaleString('es-EC', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '---'}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-6 py-10 text-center text-gray-400 text-sm italic">
                  No hay documentos registrados o el servidor está desconectado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}