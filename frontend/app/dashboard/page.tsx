'use client';

import { useState, useEffect } from 'react';

interface DocumentoRepository {
  id: number;
  nombre_documento: string;
  tipo_documento: string;
  estado_validacion: string;
  fecha_subida: string;
  archivo_url?: string;
}

const EJS_CAC = [
  {
    id: 'curriculo',
    nombre: 'Currículo',
    colorClass: 'text-blue-500',
    bgBadge: 'bg-blue-50 text-blue-600 border border-blue-100',
    estandares: [
      { id: 'curriculo_perfil_egreso', nombre: 'Perfil de Egreso' },
      { id: 'curriculo_proyecto_curricular', nombre: 'Proyecto Curricular' },
      { id: 'curriculo_malla_curricular', nombre: 'Malla Curricular' },
      { id: 'curriculo_syllabus', nombre: 'Syllabus' },
      { id: 'curriculo_metodologia_recursos', nombre: 'Metodología y Recursos de Aprendizaje' },
      { id: 'curriculo_escenarios_practicas', nombre: 'Escenarios de Prácticas Formativas' },
      { id: 'curriculo_tecnologias_aprendizaje', nombre: 'Tecnologías para el Aprendizaje (TAC)' },
    ]
  },
  {
    id: 'docencia',
    nombre: 'Docencia',
    colorClass: 'text-emerald-500',
    bgBadge: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
    estandares: [
      { id: 'docencia_afinidad_personal', nombre: 'Afinidad del Personal Académico' },
      { id: 'docencia_personal_titular', node: 'Personal Académico Titular Permanente', nombre: 'Personal Académico Titular Permanente' },
      { id: 'docencia_evaluacion_desempeno', nombre: 'Evaluación Integral del Desempeño' },
      { id: 'docencia_tutorias', nombre: 'Sistema de Tutorías Académicas' },
      { id: 'docencia_habilidades_blandas', nombre: 'Habilidades Blandas' },
      { id: 'docencia_seguimiento_resultados', nombre: 'Seguimiento Resultados de Aprendizaje' },
      { id: 'docencia_tasa_desercion', nombre: 'Tasa de Deserción' },
      { id: 'docencia_tasa_titulacion', nombre: 'Tasa de Titulación de Grado' },
      { id: 'docencia_seguimiento_graduados', nombre: 'Seguimiento a Graduados' },
      { id: 'docencia_exito_graduados', nombre: 'Éxito de los Graduados' },
    ]
  },
  {
    id: 'investigacion',
    nombre: 'Investigación e Innovación',
    colorClass: 'text-amber-500',
    bgBadge: 'bg-amber-50 text-amber-600 border border-amber-100',
    estandares: [
      { id: 'investigacion_gestion', nombre: 'Gestión de la Investigación e Innovación' },
      { id: 'investigacion_produccion', nombre: 'Producción Académica' },
      { id: 'investigacion_interdisciplinariedad', nombre: 'Interdisciplinariedad' },
    ]
  },
  {
    id: 'vinculacion',
    nombre: 'Vinculación con la Sociedad',
    colorClass: 'text-purple-500',
    bgBadge: 'bg-purple-50 text-purple-600 border border-purple-100',
    estandares: [
      { id: 'vinculacion_planificacion_gestion', nombre: 'Planificación y Gestión' },
      { id: 'vinculacion_transferencia_tecnologia', nombre: 'Transferencia de Tecnología y Conocimiento' },
      { id: 'vinculacion_practicas_preprofesionales', nombre: 'Prácticas Preprofesionales' },
    ]
  },
  {
    id: 'funciones',
    nombre: 'Funciones',
    colorClass: 'text-rose-500',
    bgBadge: 'bg-rose-50 text-rose-600 border border-rose-100',
    estandares: [
      { id: 'funciones_planificacion', nombre: 'Planificación Académica y Administrativa' },
      { id: 'funciones_aseguramiento_calidad', nombre: 'Aseguramiento de la Calidad' },
      { id: 'funciones_etica_transparencia', nombre: 'Ética, Transparencia e Integridad' },
      { id: 'funciones_internacionalizacion', nombre: 'Internacionalización y Movilidad' },
      { id: 'funciones_gestion_infraestructura', nombre: 'Gestión de Infraestructura Física y Tecnológica' },
      { id: 'funciones_ambientes_aprendizaje', nombre: 'Ambientes de Aprendizaje' },
      { id: 'funciones_herramientas_pedagogicas', nombre: 'Herramientas Pedagógicas' },
      { id: 'funciones_gestion_acervo', nombre: 'Gestión del Acervo y Recursos Bibliográficos' },
    ]
  }
];

export default function Dashboard() {
  const [files, setFiles] = useState<DocumentoRepository[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const [activeEje, setActiveEje] = useState(EJS_CAC[0]);
  const [activeEstandar, setActiveEstandar] = useState<string | null>(null);

  const MI_TOKEN = "86c675e7a1a79304635c0d93648a6f4be3fb22ad";

  const fetchFiles = async () => {
    try {
      const res = await fetch('http://127.0.0.1:8000/api/repository/list/', {
        headers: { 'Authorization': `Token ${MI_TOKEN}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFiles(data.documentos || []);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const getEjeCount = (ejeId: string) => files.filter(f => f.tipo_documento.startsWith(ejeId)).length;
  const getEstandarCount = (estandarId: string) => files.filter(f => f.tipo_documento === estandarId).length;

  const handleUpload = async () => {
    const targetType = activeEstandar || activeEje.estandares[0].id;
    if (!selectedFile) {
      alert("Por favor, selecciona un archivo primero.");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('archivo', selectedFile); 
    formData.append('plantilla_nombre', targetType);
    formData.append('tipo_documento', targetType);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/documents/', {
        method: 'POST',
        body: formData,
        headers: { 'Authorization': `Token ${MI_TOKEN}` }
      });
      
      if (response.ok) {
        alert("¡Archivo enviado y procesado por el motor de validación!");
        setSelectedFile(null);
        fetchFiles();
      } else {
        alert("El motor de validación rechazó el documento.");
      }
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  // 💥 Vuelve real la acción de borrar todo usando el endpoint del backend
  const handleClearHistory = async () => {
    if (!confirm("¿Estás seguro de que deseas eliminar todo el historial y el repositorio local?")) return;
    try {
      const res = await fetch('http://127.0.0.1:8000/api/documents/clear_history/', {
        method: 'DELETE',
        headers: { 'Authorization': `Token ${MI_TOKEN}` }
      });
      if (res.ok) {
        alert("Repositorio e historial vaciados correctamente.");
        fetchFiles();
      }
    } catch (error) {
      console.error("Error al vaciar historial:", error);
    }
  };

  const displayedFiles = files.filter(f => {
    if (activeEstandar) return f.tipo_documento === activeEstandar;
    return f.tipo_documento.startsWith(activeEje.id);
  });

  return (
    <div className="p-6 bg-slate-50 min-h-screen font-sans text-slate-700">
      
      {/* Header oficial e idéntico al Mockup de tu compañero */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Repositorio Institucional</h1>
          <p className="text-xs text-slate-400 mt-0.5">Explorador de documentos por ejes y estándares CAC</p>
        </div>
        <button 
          onClick={handleClearHistory}
          className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold py-2 px-4 rounded-md transition shadow-sm self-end sm:self-auto"
        >
          Borrar todo
        </button>
      </div>

      {/* Tarjeta contenedora global idéntica */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        
        {/* 📁 PANEL IZQUIERDO: Árbol de Carpetas con Estilos de Trazo (Lineal) */}
        <div className="lg:col-span-1 border-r border-gray-100 lg:pr-4">
          <div className="flex items-center gap-2 font-bold text-slate-800 text-xs uppercase tracking-wider mb-4 pb-2 border-b border-gray-50">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
            </svg>
            Repositorio CAC
          </div>
          
          <nav className="space-y-1">
            {EJS_CAC.map((eje) => {
              const isEjeActive = activeEje.id === eje.id;
              const count = getEjeCount(eje.id);
              return (
                <div key={eje.id} className="space-y-0.5">
                  <button
                    onClick={() => { setActiveEje(eje); setActiveEstandar(null); }}
                    className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium transition ${
                      isEjeActive && !activeEstandar ? 'bg-slate-50 border border-gray-200 font-bold text-slate-900' : 'hover:bg-slate-50/50 text-slate-600 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate指定">
                      {/* Icono de carpeta lineal con color según mockup */}
                      <svg className={`w-4 h-4 flex-shrink-0 ${eje.colorClass}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                      </svg>
                      <span className="truncate">{eje.nombre}</span>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isEjeActive ? eje.bgBadge : 'bg-slate-100 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>

                  {/* Estándares internos con guías lineales */}
                  {isEjeActive && (
                    <div className="pl-3 border-l border-slate-100 space-y-0.5 ml-3">
                      {eje.estandares.map((est) => {
                        const isEstActive = activeEstandar === est.id;
                        const estCount = getEstandarCount(est.id);
                        return (
                          <button
                            key={est.id}
                            onClick={() => setActiveEstandar(est.id)}
                            className={`w-full flex items-center justify-between p-1.5 rounded-md text-[11px] text-left transition ${
                              isEstActive ? 'text-blue-600 font-semibold bg-blue-50/40' : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <svg className="w-3.5 h-3.5 flex-shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                              </svg>
                              <span className="truncate">{est.nombre}</span>
                            </div>
                            <span className="text-[9px] text-slate-400 font-medium">{estCount}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* 📂 PANEL DE EXPLORACIÓN DE CARPETAS */}
        <div className="lg:col-span-3 space-y-5">
          
          {/* Breadcrumbs idénticos */}
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <span>Repositorio CAC</span>
            <span>&gt;</span>
            <span className={`font-medium ${!activeEstandar ? 'text-slate-700' : ''}`}>{activeEje.nombre}</span>
            {activeEstandar && (
              <>
                <span>&gt;</span>
                <span className="text-slate-700 font-medium truncate">
                  {activeEje.estandares.find(e => e.id === activeEstandar)?.nombre}
                </span>
              </>
            )}
          </div>

          {/* Renderizado de Carpetas en Cuadrícula (Grid) — Iconos Outline y "documentos" */}
          {!activeEstandar && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {activeEje.estandares.map((est) => {
                const docCount = getEstandarCount(est.id);
                return (
                  <div 
                    key={est.id}
                    onClick={() => setActiveEstandar(est.id)}
                    className="bg-white p-4 rounded-xl border border-gray-200/70 hover:border-blue-400 hover:shadow-sm transition cursor-pointer flex flex-col justify-between min-h-[110px]"
                  >
                    {/* Icono de carpeta gris outline lineal como el mockup original */}
                    <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                    </svg>
                    <div className="mt-2">
                      <h3 className="font-bold text-xs text-slate-800 tracking-tight leading-snug">{est.nombre}</h3>
                      {/* FIX TEXTO: Dice exactamente "{n} documentos" */}
                      <p className="text-[10px] text-slate-400 mt-0.5 font-normal">{docCount} documentos</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tabla de Evidencias */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-gray-100 font-bold text-[11px] text-slate-500 uppercase tracking-wider">
              Evidencias físicas en esta carpeta ({displayedFiles.length})
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-gray-200 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-bold">Nombre del archivo</th>
                  <th className="px-4 py-2.5 font-bold">Código de Estándar</th>
                  <th className="px-4 py-2.5 font-bold text-center">Estado de Control</th>
                </tr>
              </thead>
              <tbody>
                {displayedFiles.length > 0 ? (
                  displayedFiles.map((file) => (
                    <tr key={file.id} className="border-b border-gray-100 hover:bg-slate-50/50 transition">
                      <td className="px-4 py-2.5 text-xs font-medium text-blue-600 truncate max-w-[220px]">
                        {file.archivo_url ? (
                          <a 
                            href={`http://127.0.0.1:8000/media/${file.archivo_url}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="hover:underline inline-flex items-center gap-1.5"
                          >
                            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                            </svg>
                            {file.nombre_documento}
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <svg className="w-3.5 h-3.5 text-slate-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                            </svg>
                            {file.nombre_documento}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[10px] text-slate-400 font-mono truncate max-w-[150px]">
                        {file.tipo_documento}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                          file.estado_validacion === 'aprobado' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {file.estado_validacion}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-gray-400 text-xs italic bg-white">
                      No hay archivos físicos guardados en este estándar CAC.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 🚀 BARRA DE CARGA INTEGRADA COMO ACCIÓN COMPLEMENTARIA MINIMALISTA */}
          <div className="bg-slate-50 p-3 rounded-xl border border-gray-200/60 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-[11px] text-slate-500">
              <span className="font-medium">Destino físico actual: </span>
              <span className="font-mono font-bold text-slate-700 underline bg-white px-1.5 py-0.5 rounded border border-gray-100">
                /media/repositorio/{activeEstandar ? `${activeEje.id}/${activeEstandar.split('_', 1)[0]}` : `${activeEje.id}/ general`}
              </span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <input 
                type="file" 
                accept=".pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="text-[11px] text-slate-400 border border-gray-200 bg-white rounded-md p-1 flex-1 sm:flex-none max-w-[180px] file:bg-slate-100 file:border-0 file:text-[10px] file:font-bold file:px-2 file:py-1 file:rounded file:text-slate-600"
              />
              <button 
                onClick={handleUpload}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-1.5 px-4 rounded-md text-[11px] transition disabled:bg-slate-300 shadow-sm"
              >
                {loading ? 'Validando...' : 'Subir aquí'}
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}