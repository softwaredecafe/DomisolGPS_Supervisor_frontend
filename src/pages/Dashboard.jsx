import { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';

const center = { lat: 14.6208, lng: -90.5431 };

export default function Dashboard() {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  });

  const [vendedores, setVendedores] = useState([]);
  const [visitas, setVisitas] = useState([]);
  const [ultimaSync, setUltimaSync] = useState('Calculando...');

  const [map, setMap] = useState(null);
  const [selectedMarker, setSelectedMarker] = useState(null);
  const [rutasPendientes, setRutasPendientes] = useState([]);

  const yaEncuadroMapa = useRef(false);

  const cargandoRef = useRef(false);

  const adminId = localStorage.getItem('admin_id');
  const rolAdmin = (localStorage.getItem('admin_rol') || '').toLowerCase();
  const esSoloLecturaHN = rolAdmin.includes('honduras') || rolAdmin.includes('nicaragua');

  useEffect(() => {
    const fetchData = async () => {
      if (cargandoRef.current) return;
      cargandoRef.current = true;

      try {
        const baseUrl = import.meta.env.VITE_API_URL;

        const [resMonitoreo, resVisitas, resRutas] = await Promise.all([
          fetch(`${baseUrl}/api/supervision/monitoreo?admin_id=${adminId}`),
          fetch(`${baseUrl}/api/supervision/visitas?admin_id=${adminId}`),
          fetch(`${baseUrl}/api/rutas/todas?admin_id=${adminId}`)
        ]);

        const [dataMonitoreo, dataVisitas, dataRutas] = await Promise.all([
          resMonitoreo.json(),
          resVisitas.json(),
          resRutas.json()
        ]);
        
        if (dataMonitoreo.exito) setVendedores(dataMonitoreo.datos);
        if (dataVisitas.exito) setVisitas(dataVisitas.datos);

        if (dataRutas.exito) {
          const pendientes = dataRutas.datos.filter(r => {
            const estado = (r.estado || '').toLowerCase();
            return estado === 'esperando' || estado === 'pendiente';
          });
          setRutasPendientes(pendientes);
        }
        
        setUltimaSync(new Date().toLocaleTimeString());
      } catch (error) {
        console.error("Error al obtener datos en vivo:", error);
      } finally {
        cargandoRef.current = false;
      }
    };

    fetchData();
    const intervalo = setInterval(fetchData, 10000); 
    return () => clearInterval(intervalo);
  }, []);

  const onLoad = useCallback(function callback(map) {
    setMap(map);
  }, []);

  const onUnmount = useCallback(function callback(map) {
    setMap(null);
  }, []);

  useEffect(() => {
    if (map && (vendedores.length > 0 || visitas.length > 0) && !yaEncuadroMapa.current) {
      const bounds = new window.google.maps.LatLngBounds();
      let hayPuntos = false;

      vendedores.forEach(v => {
        if (v.latitud && v.longitud && parseFloat(v.latitud) !== 0 && parseFloat(v.longitud) !== 0) {
          bounds.extend({ lat: parseFloat(v.latitud), lng: parseFloat(v.longitud) });
          hayPuntos = true;
        }
      });

      visitas.forEach(v => {
        if (v.latitud && v.longitud && parseFloat(v.latitud) !== 0 && parseFloat(v.longitud) !== 0) {
          bounds.extend({ lat: parseFloat(v.latitud), lng: parseFloat(v.longitud) });
          hayPuntos = true;
        }
      });

      if (hayPuntos) {
        map.fitBounds(bounds);
        
        yaEncuadroMapa.current = true;

        const listener = window.google.maps.event.addListener(map, 'idle', function() {
          if (map.getZoom() > 16) map.setZoom(16);
          window.google.maps.event.removeListener(listener);
        });
      }
    }
  }, [map, vendedores, visitas]);

  const getDotIcon = (vendedor) => {
    let color = '#1570ef';
    const r = (vendedor.rol || '').toLowerCase();
    
    if (vendedor.minutos_inactivo > 5) color = '#8792a3';
    else if (r.includes('gerente')) color = '#fdb022';
    else if (r.includes('supervis')) color = '#ed3f00';
    else if (r.includes('asesor mayoreo')) color = '#2f6b00';
    else if (r.includes('mayoreo')) color = '#12b76a';

    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale: 10
    };
  };

  const getCheckInIcon = () => {
    return {
      path: 'M8 12.5 l3 3 l6 -6',
      fillOpacity: 0,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale: 1,
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25" width="25" height="25"><circle cx="12.5" cy="12.5" r="10" fill="#1f9d63" stroke="white" stroke-width="2"/><path d="M8 12.5 l3 3 l6 -6" stroke="white" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>')}`,
      scaledSize: window.google && new window.google.maps.Size(25, 25),
      anchor: window.google && new window.google.maps.Point(12.5, 12.5)
    };
  };

  const handleAprobarRuta = async (rutaCompleta) => {
    if (esSoloLecturaHN) return;
    const vendedorId = rutaCompleta.vendedor_id || rutaCompleta.id_vendedor || 1;

    try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rutas/aprobar/${vendedorId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ admin_id: adminId })
        });
        const data = await res.json();
        if (data.exito) {
            setRutasPendientes(prev => prev.filter(r => String(r.vendedor_id || 1) !== String(vendedorId)));
            alert("¡Ruta aprobada! El vendedor ya puede iniciar la navegación.");
        } else {
            alert("El servidor respondió, pero hubo un error: " + data.mensaje);
        }
    } catch (error) {
        console.error("Error al aprobar ruta:", error);
        alert("Error de conexión al aprobar la ruta.");
    }
  };

  const handleRechazarRuta = async (rutaCompleta) => {
    if (esSoloLecturaHN) return;
    if (!window.confirm(`¿Estás seguro de RECHAZAR la ruta de ${rutaCompleta.vendedor}?`)) return;

    const vendedorId = rutaCompleta.vendedor_id || rutaCompleta.id_vendedor || 1;

    try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/rutas/cancelar/${vendedorId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ admin_id: adminId })
        });
        const data = await res.json();
        if (data.exito) {
            setRutasPendientes(prev => prev.filter(r => String(r.vendedor_id || 1) !== String(vendedorId)));
        } else {
            alert("El servidor respondió, pero hubo un error: " + data.mensaje);
        }
    } catch (error) {
        console.error("Error al rechazar ruta:", error);
        alert("Error de conexión al rechazar la ruta.");
    }
  };

  return (
    <section id="dashboard" className="section active">
      
      <div className="card routeInbox" style={{ marginBottom: '18px', background: '#e8f7ef', borderColor: '#1f9d63' }}>
        <div className="cardhead">
          <div>
            <h3 style={{ color: '#1f9d63', margin: 0 }}>Últimas Visitas Completadas Registradas</h3>
            <small style={{ color: '#2f3640' }}>Visitas a clientes confirmadas desde campo</small>
          </div>
          <span className="status ok" style={{ background: '#1f9d63', color: 'white' }}>EN VIVO</span>
        </div>
        
        <div style={{ marginTop: '12px', display: 'flex', gap: '10px', flexDirection: 'column' }}>
          {visitas.length === 0 ? (
            <div style={{ padding: '10px', color: '#6b7485', fontSize: '13px' }}>No se han registrado visitas el día de hoy.</div>
          ) : (
            visitas.slice(0, 3).map((v) => (
              <div key={`panel-${v.id}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px', background: 'white', padding: '12px', borderRadius: '12px', border: '1px solid #dcdde1', alignItems: 'center' }}>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Cliente</span><br/><b style={{ fontSize: '13px' }}>{v.nombre_cliente}</b></div>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Vendedor</span><br/><b style={{ fontSize: '13px' }}>{v.vendedor}</b></div>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Hora</span><br/><b style={{ fontSize: '13px' }}>{v.hora_formateada}</b></div>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Dirección</span><br/><b style={{ fontSize: '11px' }}>{v.direccion || 'Coordenada GPS'}</b></div>
              </div>
            ))
          )}
        </div>
      </div>
          
      {rutasPendientes.length > 0 && (
        <div className="card routeInbox" style={{ marginBottom: '18px', background: '#fff9e6', borderColor: '#fdb022' }}>
          <div className="cardhead">
            <div>
              <h3 style={{ color: '#b54708', margin: 0 }}>Rutas Pendientes de Aprobación</h3>
              <small style={{ color: '#2f3640' }}>Revisa y autoriza los planes de visita de hoy</small>
            </div>
            <span className="status warn" style={{ background: '#fdb022', color: 'white' }}>{rutasPendientes.length} PENDIENTES</span>
          </div>

          <div style={{ marginTop: '12px', display: 'flex', gap: '10px', flexDirection: 'column' }}>
            {rutasPendientes.map((ruta) => (
              <div key={`ruta-${ruta.id}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr auto', gap: '10px', background: 'white', padding: '12px', borderRadius: '12px', border: '1px solid #dcdde1', alignItems: 'center' }}>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Vendedor</span><br/><b style={{ fontSize: '13px' }}>{ruta.vendedor}</b></div>
                <div><span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Destino</span><br/><b style={{ fontSize: '13px' }}>{ruta.nombre_cliente}</b></div>
                <div>
                  <span style={{ fontSize: '10px', color: '#7f8fa6', textTransform: 'uppercase' }}>Paradas / Dirección</span><br/>
                  <b style={{ fontSize: '11px' }}>
                    {ruta.paradas && ruta.paradas.length > 0 
                      ? ruta.paradas.map(p => p.nombre).join(', ') 
                      : ruta.direccion}
                  </b>
                </div>
                {!esSoloLecturaHN && (
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button 
                      onClick={() => handleRechazarRuta(ruta)}
                      style={{ background: 'white', color: '#d92d20', border: '1px solid #fda29b', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                      Rechazar
                    </button>
                    <button 
                      onClick={() => handleAprobarRuta(ruta)}
                      style={{ background: '#1f9d63', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                      Aprobar Ruta
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="cards grid">
        <div className="card metric">
          <span>Activos</span>
          <strong>{vendedores.length}</strong>
          <em>Equipos enlazados</em>
        </div>
        <div className="card metric">
          <span>Última Sincronización</span>
          <strong style={{ fontSize: '22px' }}>{ultimaSync}</strong>
          <em>Actualización en vivo</em>
        </div>
        <div className="card metric">
          <span>Visitas Completadas Hoy</span>
          <strong style={{ color: 'var(--green)' }}>{visitas.length}</strong>
          <em style={{ color: 'var(--green)' }}>Visitas exitosas</em>
        </div>
        <div className="card metric">
          <span>Sin reporte (+5 min)</span>
          <strong style={{ color: 'var(--gray)' }}>
            {vendedores.filter(v => v.minutos_inactivo > 5).length}
          </strong>
          <em style={{ color: 'var(--gray)' }}>Revisión requerida</em>
        </div>
      </div>

      <div className="layout">
        <div className="card mapcard">
          <div className="mapTop">
            <div>
              <h3 style={{ margin: 0 }}>Mapa Operativo En Vivo (Google)</h3>
              <small style={{ color: 'var(--muted)' }}>Ubicaciones en tiempo real del personal</small>
            </div>
            <div style={{ display: 'flex', gap: '10px', fontSize: '11px', color: '#344054', background: '#f9fafb', padding: '6px 12px', borderRadius: '16px', border: '1px solid #eaecf0', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#1570ef', border: '1px solid #fff' }}></div> Asesor</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#0ea5e9', border: '1px solid #fff' }}></div> A. Mayoreo</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#fdb022', border: '1px solid #fff' }}></div> Gerente</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#12b76a', border: '1px solid #fff' }}></div> Mayoreo</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#7a5af8', border: '1px solid #fff' }}></div> Supervisión</div>
            </div>
          </div>
          <div style={{ height: '560px', width: '100%', position: 'relative' }}>
            {isLoaded ? (
              <GoogleMap
                mapContainerStyle={{ height: '100%', width: '100%' }}
                center={center}
                zoom={12}
                onLoad={onLoad}
                onUnmount={onUnmount}
                options={{ mapTypeControl: false, streetViewControl: false }}
              >
                {vendedores.map((vendedor) => {
                  if (!vendedor.latitud || !vendedor.longitud || parseFloat(vendedor.latitud) === 0) return null;
                  return (
                    <MarkerF 
                      key={`ven-${vendedor.id}`} 
                      position={{ lat: parseFloat(vendedor.latitud), lng: parseFloat(vendedor.longitud) }}
                      icon={getDotIcon(vendedor)}
                      onClick={() => setSelectedMarker({ tipo: 'vendedor', datos: vendedor })}
                    />
                  );
                })}

                {visitas.map((visita) => {
                  if (!visita.latitud || !visita.longitud || parseFloat(visita.latitud) === 0) return null;
                  return (
                    <MarkerF 
                      key={`vis-${visita.id}`} 
                      position={{ lat: parseFloat(visita.latitud), lng: parseFloat(visita.longitud) }}
                      icon={getCheckInIcon()}
                      onClick={() => setSelectedMarker({ tipo: 'visita', datos: visita })}
                    />
                  );
                })}

                {selectedMarker && (
                  <InfoWindowF
                    position={{ 
                      lat: parseFloat(selectedMarker.datos.latitud), 
                      lng: parseFloat(selectedMarker.datos.longitud) 
                    }}
                    onCloseClick={() => setSelectedMarker(null)}
                  >
                    <div style={{ padding: '5px', minWidth: '150px' }}>
                      {selectedMarker.tipo === 'vendedor' ? (
                        <>
                          <b style={{ fontSize: '14px', color: '#172033', display: 'block' }}>{selectedMarker.datos.nombre}</b>
                          <div style={{ marginTop: '5px', color: '#6b7485', fontSize: '12px' }}>
                            <b>Inactivo:</b> hace {selectedMarker.datos.minutos_inactivo} min<br/>
                            <b>Ubicación:</b> {selectedMarker.datos.direccion || 'Coordenadas'}
                          </div>
                        </>
                      ) : (
                        <>
                          <b style={{ fontSize: '14px', color: '#1f9d63', display: 'block' }}>Visita: {selectedMarker.datos.nombre_cliente}</b>
                          <div style={{ marginTop: '5px', color: '#6b7485', fontSize: '12px' }}>
                            <b>Atendido por:</b> {selectedMarker.datos.vendedor}<br/>
                            <b>Hora:</b> {selectedMarker.datos.hora_formateada || new Date(selectedMarker.datos.fecha_visita).toLocaleTimeString()}
                          </div>
                        </>
                      )}
                    </div>
                  </InfoWindowF>
                )}
              </GoogleMap>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#6b7485' }}>
                Cargando mapa de Google...
              </div>
            )}
          </div>
        </div>
        
        <div className="card">
          <div className="cardhead">
            <h3>Vendedores monitoreados</h3>
            <small>Actualización en tiempo real</small>
          </div>
          <div id="sellerList" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {vendedores.length === 0 ? (
               <div style={{ padding: '15px', color: '#8792a3', fontSize: '14px', border: '1px dashed #e4e8ef', borderRadius: '12px', textAlign: 'center' }}>Esperando señal GPS...</div>
            ) : (
              vendedores.map((vendedor) => {
                let badgeColor = '#1570ef'; 
                const r = (vendedor.rol || '').toLowerCase();
                if (r.includes('gerente')) badgeColor = '#fdb022';
                else if (r.includes('supervis')) badgeColor = '#ed3f00';
                else if (r.includes('asesor mayoreo')) badgeColor = '#2f6b00';
                else if (r.includes('mayoreo')) badgeColor = '#12b76a';

                let minutosFormato = '';
                if (vendedor.minutos_inactivo >= 9999) {
                  minutosFormato = 'Sin registros GPS';
                } else if (vendedor.minutos_inactivo === 0) {
                  minutosFormato = 'En línea';
                } else if (vendedor.minutos_inactivo >= 60) {
                  const horas = Math.floor(vendedor.minutos_inactivo / 60);
                  const minRestantes = vendedor.minutos_inactivo % 60;
                  minutosFormato = `Hace ${horas}h ${minRestantes}m`;
                } else {
                  minutosFormato = `Hace ${vendedor.minutos_inactivo} minutos`;
                }

                return (
                  <div key={vendedor.id} style={{ display: 'flex', alignItems: 'center', padding: '10px', border: '1px solid #dcdde1', borderRadius: '8px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#f8f9fa', border: `2px solid ${vendedor.minutos_inactivo > 5 ? '#8792a3' : badgeColor}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', color: '#2f3640', marginRight: '15px' }}>
                      {vendedor.nombre.substring(0, 2).toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '600', color: '#2f3640' }}>{vendedor.nombre}</div>
                      <div style={{ fontSize: '11px', color: vendedor.minutos_inactivo === 0 ? '#1f9d63' : '#7f8fa6', fontWeight: vendedor.minutos_inactivo === 0 ? '600' : 'normal' }}>
                        {minutosFormato}
                      </div>
                    </div>
                    <span className="pill" style={{ background: vendedor.minutos_inactivo > 5 ? '#f1f2f6' : '#e8f8f5', color: vendedor.minutos_inactivo > 5 ? '#7f8fa6' : '#1abc9c', fontSize: '11px', padding: '4px 8px', borderRadius: '12px' }}>
                      {vendedor.minutos_inactivo > 5 ? 'Sin reporte' : 'Reportando'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}