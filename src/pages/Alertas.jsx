import { useState, useEffect, useRef } from 'react';

export default function Alertas() {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
  
  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ultimaSync, setUltimaSync] = useState('Calculando...');
  const [fechaSeleccionada, setFechaSeleccionada] = useState(hoy);
  const [busqueda, setBusqueda] = useState(''); 

  const primeraCarga = useRef(true);
  const cargandoRef = useRef(false);

  const adminId = localStorage.getItem('admin_id');
  const rolAdmin = (localStorage.getItem('admin_rol') || '').toLowerCase();
  const esSoloLecturaHN = rolAdmin.includes('honduras') || rolAdmin.includes('nicaragua');

  const cargarAlertas = async (mostrarLoader = false) => {
    if (cargandoRef.current) return;
    cargandoRef.current = true;

    if (mostrarLoader || primeraCarga.current) {
      setCargando(true);
    }

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/alertas/todas?admin_id=${adminId}&fecha=${fechaSeleccionada}`);
      const data = await res.json();
      
      if (data.exito) {
        setAlertas(data.datos);
        setUltimaSync(new Date().toLocaleTimeString());
      }
    } catch (error) {
      console.error("Error al obtener alertas:", error);
    } finally {
      primeraCarga.current = false;
      cargandoRef.current = false;
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarAlertas(true);
    const intervalo = setInterval(() => cargarAlertas(false), 15000);
    return () => clearInterval(intervalo);
  }, [fechaSeleccionada]);

  const cambiarEstado = async (id, nuevoEstado) => {
    if (esSoloLecturaHN) return;

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/alertas/estado/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: nuevoEstado, admin_id: adminId })
      });
      const data = await res.json();
      if (data.exito) {
        setAlertas(prev => prev.map(a => a.id === id ? { ...a, estado: nuevoEstado } : a));
      } else {
        alert(data.mensaje || "No se pudo actualizar el estado de la alerta");
      }
    } catch (error) {
      alert("Error al actualizar el estado de la alerta");
    }
  };

  const getEstiloNivel = (nivel) => {
    switch(nivel?.toLowerCase()) {
      case 'crítica': case 'critica':
        return { bg: '#fee4e2', color: '#d92d20' };
      case 'advertencia':
        return { bg: '#fff5df', color: '#b54708' };
      case 'ok':
        return { bg: '#e6f5ed', color: '#0d945b' };
      default:
        return { bg: '#f2f4f7', color: '#344054' };
    }
  };

  const alertasFiltradas = alertas.filter(alerta => 
    (alerta.vendedor || '').toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif', background: '#fcfcfd', minHeight: 'calc(100vh - 130px)' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '24px', color: '#101828' }}>Alertas</h2>
          <p style={{ margin: '4px 0 0 0', color: '#667085', fontSize: '14px' }}>Eventos operativos y manipulación</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', padding: '8px 16px', borderRadius: '12px', border: '1px solid #eaecf0' }}>
            <span style={{ color: '#667085', fontSize: '14px' }}>🔍</span>
            <input 
              type="text" 
              placeholder="Buscar vendedor..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: '14px', color: '#101828', background: 'transparent', width: '150px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', padding: '8px 16px', borderRadius: '12px', border: '1px solid #eaecf0' }}>
            <label style={{ fontSize: '14px', color: '#344054', fontWeight: '600' }}>Fecha:</label>
            <input 
              type="date" 
              value={fechaSeleccionada} 
              onChange={(e) => setFechaSeleccionada(e.target.value)}
              style={{ border: 'none', outline: 'none', fontSize: '14px', color: '#101828', cursor: 'pointer', background: 'transparent' }}
            />
          </div>

          <span style={{ fontSize: '13px', color: '#667085', background: '#fff', padding: '8px 16px', borderRadius: '24px', border: '1px solid #eaecf0' }}>
            Última sync: <b>{ultimaSync}</b>
          </span>
        </div>
      </div>

      <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #eaecf0', padding: '24px', boxShadow: '0 1px 3px rgba(16, 24, 40, 0.02)' }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', color: '#101828' }}>Alertas operativas</h3>
          <span style={{ fontSize: '13px', color: '#667085' }}>Últimos eventos</span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eaecf0' }}>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Nivel</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Vendedor</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Evento</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Validación</th>
                <th style={{ padding: '12px 16px', fontSize: '12px', color: '#667085', fontWeight: '600', textTransform: 'uppercase' }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>Cargando historial de alertas...</td></tr>
              ) : alertasFiltradas.length === 0 ? (
                <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>No hay alertas registradas para esta búsqueda.</td></tr>
              ) : (
                alertasFiltradas.map((alerta) => {
                  const estilo = getEstiloNivel(alerta.nivel);
                  return (
                    <tr key={alerta.id} style={{ borderBottom: '1px solid #eaecf0', transition: 'background 0.2s' }}>
                      <td style={{ padding: '16px' }}>
                        <span style={{ background: estilo.bg, color: estilo.color, padding: '4px 10px', borderRadius: '16px', fontSize: '12px', fontWeight: '600' }}>
                          {alerta.nivel}
                        </span>
                      </td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#101828' }}>{alerta.vendedor}</td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#344054' }}>{alerta.evento}</td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#667085' }}>{alerta.validacion}</td>
                      <td style={{ padding: '16px' }}>
                        {esSoloLecturaHN ? (
                          <span style={{ fontSize: '14px', fontWeight: '500', color: alerta.estado === 'Resuelto' ? '#667085' : '#101828' }}>
                            {alerta.estado}
                          </span>
                        ) : (
                          <select 
                            value={alerta.estado}
                            onChange={(e) => cambiarEstado(alerta.id, e.target.value)}
                            style={{
                              border: 'none', background: 'transparent', fontSize: '14px', fontWeight: '500',
                              color: alerta.estado === 'Resuelto' ? '#667085' : '#101828',
                              cursor: 'pointer', outline: 'none'
                            }}
                          >
                            <option value="Abierta">Abierta</option>
                            <option value="Revisar">Revisar</option>
                            <option value="Resuelto">Resuelto</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}