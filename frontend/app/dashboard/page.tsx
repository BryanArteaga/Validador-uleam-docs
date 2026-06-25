'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';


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
      { id: 'docencia_personal_titular', nombre: 'Personal Académico Titular Permanente' },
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
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const [activeEje, setActiveEje] = useState(EJS_CAC[0]);
  const [activeEstandar, setActiveEstandar] = useState<string | null>(null);

  const API_BASE = "http://localhost:8000";
  const getFileUrl = (doc: DocumentoRepository): string | null => {
    const url = doc.archivo_url;
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${API_BASE}/media/${url.replace(/^media\//, '').replace(/^\//, '')}`;
  };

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

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      if (displayedFiles.every(f => prev.has(f.id))) return new Set();
      return new Set(displayedFiles.map(f => f.id));
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`¿Eliminar ${selectedIds.size} documento${selectedIds.size !== 1 ? 's' : ''} del repositorio?`)) return;
    setDeleting(true);
    let success = 0;
    for (const id of selectedIds) {
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/repository/delete/${id}/`, {
          method: 'DELETE',
          headers: { 'Authorization': `Token ${MI_TOKEN}` }
        });
        if (res.ok) success++;
      } catch {}
    }
    setSelectedIds(new Set());
    setDeleting(false);
    fetchFiles();
    if (success > 0) alert(`${success} documento${success !== 1 ? 's' : ''} eliminado${success !== 1 ? 's' : ''}.`);
  };

  const displayedFiles = files.filter(f => {
    if (activeEstandar) return f.tipo_documento === activeEstandar;
    return f.tipo_documento.startsWith(activeEje.id);
  });

  return (
    <div className="p-6 bg-slate-50 min-h-screen font-sans text-slate-700">
      
      {/* 🚀 AQUÍ ESTÁ LA MAGIA: El Header con el botón de regreso incorporado */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Link 
            href="/teacher-dashboard" 
            className="bg-white hover:bg-slate-100 text-slate-500 border border-gray-200 p-2 rounded-lg transition shadow-sm inline-flex items-center justify-center group"
            title="Volver al Panel del Docente"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"></path>
            </svg>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Repositorio Institucional</h1>
            <p className="text-xs text-slate-400 mt-0.5">Explorador de documentos por ejes y estándares CAC</p>
          </div>
        </div>
        {selectedIds.size > 0 && (
          <button
            onClick={handleDeleteSelected}
            disabled={deleting}
            className="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold py-2 px-4 rounded-md transition shadow-sm self-end sm:self-auto disabled:bg-slate-300"
          >
            {deleting ? 'Eliminando...' : `Eliminar seleccionados (${selectedIds.size})`}
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        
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
                    <div className="flex items-center gap-2 truncate">
                      <svg className={`w-4 h-4 flex-shrink-0 ${eje.colorClass}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                      </svg>
                      <span className="truncate">{eje.nombre}</span>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${isEjeActive ? eje.bgBadge : 'bg-slate-100 text-slate-400'}`}>
                      {count}
                    </span>
                  </button>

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

        <div className="lg:col-span-3 space-y-5">
          
          <div className="text-[11px] text-slate-400 flex items-center gap-1">
            <button onClick={() => { setActiveEje(EJS_CAC[0]); setActiveEstandar(null); }} className="hover:text-slate-700 transition-colors">
              Repositorio CAC
            </button>
            <span>&gt;</span>
            <button onClick={() => setActiveEstandar(null)} className={`font-medium hover:text-slate-700 transition-colors ${!activeEstandar ? 'text-slate-700' : ''}`}>
              {activeEje.nombre}
            </button>
            {activeEstandar && (
              <>
                <span>&gt;</span>
                <span className="text-slate-700 font-medium truncate">
                  {activeEje.estandares.find(e => e.id === activeEstandar)?.nombre}
                </span>
              </>
            )}
          </div>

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
                    <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
                    </svg>
                    <div className="mt-2">
                      <h3 className="font-bold text-xs text-slate-800 tracking-tight leading-snug">{est.nombre}</h3>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-normal">{docCount} documentos</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="p-3 bg-slate-50 border-b border-gray-100 font-bold text-[11px] text-slate-500 uppercase tracking-wider">
              Evidencias físicas en esta carpeta ({displayedFiles.length})
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-gray-200 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-2 py-2.5 w-8">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-slate-300"
                      checked={displayedFiles.length > 0 && displayedFiles.every(f => selectedIds.has(f.id))}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-4 py-2.5 font-bold">Nombre del archivo</th>
                  <th className="px-4 py-2.5 font-bold">Código de Estándar</th>
                  <th className="px-4 py-2.5 font-bold text-center">Estado de Control</th>
                </tr>
              </thead>
              <tbody>
                {displayedFiles.length > 0 ? (
                  displayedFiles.map((file) => (
                    <tr key={file.id} className={`border-b border-gray-100 hover:bg-slate-50/50 transition ${selectedIds.has(file.id) ? 'bg-blue-50/30' : ''}`}>
                      <td className="px-2 py-2.5">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-slate-300"
                          checked={selectedIds.has(file.id)}
                          onChange={() => toggleSelect(file.id)}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-xs font-medium text-blue-600 truncate max-w-[200px]">
                        {getFileUrl(file) ? (
                          <a 
                            href={getFileUrl(file)!}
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
                    <td colSpan={4} className="px-4 py-10 text-center text-gray-400 text-xs italic bg-white">
                      No hay archivos físicos guardados en este estándar CAC.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-gray-200/60 text-center">
            <div className="text-[11px] text-slate-500">
              <span className="font-medium">Destino físico actual: </span>
              <span className="font-mono font-bold text-slate-700 underline bg-white px-1.5 py-0.5 rounded border border-gray-100">
                /media/repositorio/{activeEstandar ? `${activeEje.id}/${activeEstandar.split('_').slice(1).join('_')}` : `${activeEje.id}/general`}
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}