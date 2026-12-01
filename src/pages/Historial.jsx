import { useState, useEffect } from 'react';

export default function Historial() {
  // Obtener fecha de hoy en formato YYYY-MM-DD
  const hoy = new Date().toISOString().split('T')[0];
  
  const [fechaSeleccionada, setFechaSeleccionada] = useState(hoy);
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(true);

  const cargarHistorial = async (fecha) => {
    setCargando(true);
    try {
      const adminId = localStorage.getItem('admin_id');
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/visitas/historial?fecha=${fecha}&admin_id=${adminId}`);
      const data = await response.json();
      
      if (data.exito) {
        setHistorial(data.datos);
      } else {
        setHistorial([]);
      }
    } catch (error) {
      console.error("Error al cargar historial:", error);
      setHistorial([]);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarHistorial(fechaSeleccionada);
  }, [fechaSeleccionada]);

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif', background: '#fcfcfd', minHeight: '100vh' }}>
      
      {/* HEADER CON BUSCADOR DE FECHA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '24px', color: '#101828' }}>Historial de Visitas</h2>
          <p style={{ margin: '4px 0 0 0', color: '#667085', fontSize: '14px' }}>Resumen de puntos visitados y resultados por día</p>
        </div>
        
        {/* SELECTOR DE FECHA */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', padding: '8px 16px', borderRadius: '12px', border: '1px solid #eaecf0' }}>
          <label style={{ fontSize: '14px', color: '#344054', fontWeight: '600' }}>Buscar por fecha:</label>
          <input 
            type="date" 
            value={fechaSeleccionada} 
            onChange={(e) => setFechaSeleccionada(e.target.value)}
            style={{ border: 'none', outline: 'none', fontSize: '14px', color: '#101828', cursor: 'pointer', background: 'transparent' }}
          />
        </div>
      </div>

      {/* TABLA DE HISTORIAL */}
      <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eaecf0', padding: '24px', boxShadow: '0 1px 3px rgba(16, 24, 40, 0.02)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', color: '#101828' }}>
            Visitas del {new Date(fechaSeleccionada + 'T00:00:00').toLocaleDateString('es-GT', { day: '2-digit', month: 'long', year: 'numeric' })}
          </h3>
          <span style={{ background: '#e6f5ed', color: '#0d945b', padding: '6px 14px', borderRadius: '16px', fontSize: '12px', fontWeight: '700' }}>
            {historial.length} VISITAS
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eaecf0' }}>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Fecha / Hora</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Vendedor</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Punto Visitado</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Resultado</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Detalle / Comentario</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>Buscando visitas en esta fecha...</td></tr>
              ) : historial.length === 0 ? (
                <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>No se registraron visitas en esta fecha.</td></tr>
              ) : (
                historial.map((visita) => (
                  <tr key={visita.id} style={{ borderBottom: '1px solid #eaecf0' }}>
                    <td style={{ padding: '16px', fontSize: '13px', color: '#344054' }}>
                      <b>{visita.hora}</b>
                    </td>
                    <td style={{ padding: '16px', fontSize: '14px', color: '#101828', fontWeight: '600' }}>
                      {visita.vendedor}
                      <span style={{ display: 'block', fontSize: '11px', color: '#667085', fontWeight: 'normal' }}>
                        {visita.sucursal || 'Sin sucursal'}
                      </span>
                    </td>
                    <td style={{ padding: '16px', fontSize: '14px', color: '#344054' }}>
                      {visita.punto_visitado}
                      <span style={{ display: 'block', fontSize: '11px', color: '#667085' }}>
                        {visita.direccion || 'Coordenada GPS'}
                      </span>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{ background: '#f2f4f7', color: '#344054', padding: '4px 10px', borderRadius: '16px', fontSize: '12px', fontWeight: '600' }}>
                        {visita.resultado}
                      </span>
                    </td>
                    <td style={{ padding: '16px', fontSize: '13px', color: '#667085' }}>
                      {visita.comentario || 'Sin comentarios'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}