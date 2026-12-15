import { useState, useEffect, useRef } from 'react';
import { GoogleMap, useJsApiLoader, DirectionsRenderer, MarkerF } from '@react-google-maps/api';

export default function Rutas() {
    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    });

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guatemala' });
    const [fechaSeleccionada, setFechaSeleccionada] = useState(hoy);
    
    const [rutas, setRutas] = useState([]);
    const [cargando, setCargando] = useState(true);
    
    const [selectedRuta, setSelectedRuta] = useState(null);
    const [directionsResult, setDirectionsResult] = useState(null);
    
    const mapRef = useRef(null);
    const yaEncuadroMapa = useRef(false);
    const [mantenerVistaUsuario, setMantenerVistaUsuario] = useState(false);

    const adminId = localStorage.getItem('admin_id') || '';
    const rolGuardado = (
        localStorage.getItem('admin_rol') ||
        localStorage.getItem('rol') ||
        localStorage.getItem('usuario_rol') ||
        ''
    ).toLowerCase().trim();
    const esSuper = adminId === '999' || rolGuardado === 'super' || rolGuardado.includes('superadmin');

    const cargarRutas = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/rutas/todas?admin_id=${adminId}&fecha=${fechaSeleccionada}`);
            const data = await response.json();
            
            if (data.exito) {
                const rutasAprobadas = data.datos.filter(r => r.estado === 'aprobada' || r.estado === 'en_ruta');
                setRutas(rutasAprobadas);
            }
        } catch (error) {
            console.error("Error al cargar rutas:", error);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarRutas();
        const intervalo = setInterval(cargarRutas, 10000); 
        return () => clearInterval(intervalo);
    }, [fechaSeleccionada]);

    useEffect(() => {
        if (selectedRuta && rutas.length > 0) {
            const rutaActualizada = rutas.find(r => r.vendedor_id === selectedRuta.vendedor_id);
            if (
                rutaActualizada &&
                (rutaActualizada.origen_lat !== selectedRuta.origen_lat ||
                 rutaActualizada.origen_lng !== selectedRuta.origen_lng ||
                 (rutaActualizada.paradas?.length || 0) !== (selectedRuta.paradas?.length || 0))
            ) {
                setSelectedRuta(rutaActualizada);
            }
        }
    }, [rutas]);

    useEffect(() => {
        if (!selectedRuta) return;

        const origenLat = parseFloat(selectedRuta.origen_lat);
        const paradas = selectedRuta.paradas || [];
        
        if (paradas.length === 0 || !origenLat || origenLat === 0 || !window.google) {
            setDirectionsResult(null);
            return;
        }

        const ultimaParada = paradas[paradas.length - 1];
        const destinoLat = parseFloat(ultimaParada.latDestino);

        const waypointsIntermedios = [];
        for (let i = 0; i < paradas.length - 1; i++) {
            waypointsIntermedios.push({
                location: { lat: parseFloat(paradas[i].latDestino), lng: parseFloat(paradas[i].lngDestino) },
                stopover: true
            });
        }

        const directionsService = new window.google.maps.DirectionsService();
        directionsService.route({
            origin: { lat: origenLat, lng: parseFloat(selectedRuta.origen_lng) },
            destination: { lat: destinoLat, lng: parseFloat(ultimaParada.lngDestino) },
            waypoints: waypointsIntermedios,
            optimizeWaypoints: false, 
            travelMode: window.google.maps.TravelMode.DRIVING
        }, (result, status) => {
            if (status === window.google.maps.DirectionsStatus.OK) {
                setDirectionsResult(result);
                
                if (!yaEncuadroMapa.current && mapRef.current && result.routes[0]?.bounds) {
                    mapRef.current.fitBounds(result.routes[0].bounds);
                    yaEncuadroMapa.current = true;
                    setMantenerVistaUsuario(true);
                }
            }
        });

    }, [selectedRuta?.origen_lat, selectedRuta?.origen_lng, selectedRuta?.paradas]);

    const handleCerrarModal = () => {
        setSelectedRuta(null);
        setDirectionsResult(null);
        yaEncuadroMapa.current = false;
        setMantenerVistaUsuario(false);
        mapRef.current = null;
    };

    const handleAbrirModal = (ruta) => {
        yaEncuadroMapa.current = false;
        setMantenerVistaUsuario(false);
        setDirectionsResult(null);
        setSelectedRuta(ruta);
    };

    const handleEliminarRutaSuper = async (ruta) => {
        if (!esSuper) return;

        const confirmar = window.confirm(
            `¿Estás seguro de eliminar permanentemente la ruta de ${ruta.vendedor} (${ruta.paradas?.length || 1} parada(s))?`
        );
        if (!confirmar) return;

        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/rutas/eliminar-super`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    admin_id: adminId,
                    vendedor_id: ruta.vendedor_id,
                    fecha_programada: ruta.fecha_programada || fechaSeleccionada
                })
            });

            const data = await response.json();
            if (data.exito) {
                if (selectedRuta && selectedRuta.vendedor_id === ruta.vendedor_id) {
                    handleCerrarModal();
                }
                cargarRutas();
            } else {
                alert(data.mensaje || 'No se pudo eliminar la ruta.');
            }
        } catch (error) {
            console.error("Error eliminando ruta como super:", error);
            alert('Error de conexión al intentar eliminar la ruta.');
        }
    };

    const getVendorIcon = () => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="30" height="30"><circle cx="12" cy="12" r="10" fill="#1570ef" stroke="white" stroke-width="3"/><circle cx="12" cy="12" r="4" fill="white"/></svg>`;
        return { url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, anchor: new window.google.maps.Point(15, 15) };
    };

    const orderWaypoints = (directionsResult) => {
        if (!directionsResult || !directionsResult.routes || !directionsResult.routes[0]) return [];
        
        const route = directionsResult.routes[0];
        const orderedWaypoints = [];
        
        if (route.waypoint_order && route.waypoint_order.length > 0) {
            route.waypoint_order.forEach((index, i) => {
                const paradaOriginal = selectedRuta.paradas[index];
                if (paradaOriginal) {
                    orderedWaypoints.push({
                        ...paradaOriginal,
                        displayNumber: i + 1 
                    });
                }
            });
            
            const lastIndex = selectedRuta.paradas.length - 1;
            const lastStop = selectedRuta.paradas[lastIndex];
            if (lastStop) {
                orderedWaypoints.push({
                    ...lastStop,
                    displayNumber: orderedWaypoints.length + 1
                });
            }
            return orderedWaypoints;
        } else {
             return selectedRuta.paradas.map((p, i) => ({
                 ...p,
                 displayNumber: i + 1
             }));
        }
    };
    
    const paradasOrdenadas = directionsResult ? orderWaypoints(directionsResult) : (selectedRuta?.paradas || []).map((p, i) => ({...p, displayNumber: i + 1}));

    return (
        <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif', background: '#fcfcfd', minHeight: '100vh' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: '24px', color: '#101828' }}>Rutas declaradas por vendedores</h2>
                    <p style={{ margin: '4px 0 0 0', color: '#667085', fontSize: '14px' }}>Planificación del día enviada desde la aplicación móvil</p>
                </div>
                
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', padding: '8px 16px', borderRadius: '12px', border: '1px solid #eaecf0' }}>
                        <label style={{ fontSize: '14px', color: '#344054', fontWeight: '600' }}>Fecha:</label>
                        <input 
                            type="date" 
                            value={fechaSeleccionada} 
                            onChange={(e) => setFechaSeleccionada(e.target.value)}
                            style={{ border: 'none', outline: 'none', fontSize: '14px', color: '#101828', cursor: 'pointer', background: 'transparent' }}
                        />
                    </div>

                    <span style={{ background: '#e6f5ed', color: '#0d945b', padding: '6px 14px', borderRadius: '16px', fontSize: '12px', fontWeight: '700' }}>
                        EN VIVO
                    </span>
                </div>
            </div>

            <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #eaecf0', boxShadow: '0 1px 3px rgba(16, 24, 40, 0.02)', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #eaecf0', background: '#f9fafb' }}>
                            <th style={{ padding: '12px 20px', fontSize: '12px', color: '#667085', fontWeight: '600' }}>ID</th>
                            <th style={{ padding: '12px 20px', fontSize: '12px', color: '#667085', fontWeight: '600' }}>VENDEDOR</th>
                            <th style={{ padding: '12px 20px', fontSize: '12px', color: '#667085', fontWeight: '600' }}>CLIENTE / DESTINO</th>
                            <th style={{ padding: '12px 20px', fontSize: '12px', color: '#667085', fontWeight: '600' }}>ESTADO</th>
                            <th style={{ padding: '12px 20px', fontSize: '12px', color: '#667085', fontWeight: '600' }}>ACCIÓN</th>
                        </tr>
                    </thead>
                    <tbody>
                        {cargando ? (
                            <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>Cargando rutas operativas...</td></tr>
                        ) : rutas.length === 0 ? (
                            <tr><td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#667085' }}>No hay rutas aprobadas en este momento.</td></tr>
                        ) : (
                            rutas.map((ruta) => (
                                <tr key={ruta.id} style={{ borderBottom: '1px solid #eaecf0' }}>
                                    <td style={{ padding: '16px 20px', fontSize: '14px', color: '#344054' }}>{ruta.id}</td>
                                    <td style={{ padding: '16px 20px', fontSize: '14px', color: '#101828', fontWeight: '600' }}>{ruta.vendedor}</td>
                                    <td style={{ padding: '16px 20px', fontSize: '14px', color: '#344054' }}>
                                        {ruta.nombre_cliente} 
                                        {ruta.paradas && ruta.paradas.length > 1 && (
                                            <span style={{ display: 'block', fontSize: '11px', color: '#667085', marginTop: '4px' }}>
                                                {ruta.paradas.length} paradas en total
                                            </span>
                                        )}
                                    </td>
                                    <td style={{ padding: '16px 20px' }}>
                                        <span style={{ background: '#e6f5ed', color: '#0d945b', padding: '4px 10px', borderRadius: '16px', fontSize: '12px', fontWeight: '600' }}>
                                            {ruta.estado}
                                        </span>
                                    </td>
                                    <td style={{ padding: '16px 20px' }}>
                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                            <button 
                                                onClick={() => handleAbrirModal(ruta)}
                                                style={{ background: '#1570ef', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                                            >
                                                Ver ruta
                                            </button>

                                            {esSuper && (
                                                <button 
                                                    onClick={() => handleEliminarRutaSuper(ruta)}
                                                    style={{ background: '#d92d20', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
                                                >
                                                    Eliminar ruta
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {selectedRuta && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(16,24,40,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: '#fff', borderRadius: '16px', width: '800px', maxWidth: '95%', overflow: 'hidden', boxShadow: '0 20px 24px -4px rgba(16,24,40,0.1)' }}>
                        
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #eaecf0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '18px', color: '#101828' }}>Monitoreo de Ruta: {selectedRuta.vendedor}</h3>
                                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#667085' }}>Destino: {selectedRuta.nombre_cliente}</p>
                            </div>
                            <button onClick={handleCerrarModal} style={{ background: '#f2f4f7', border: 'none', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', color: '#344054' }}>
                                Cerrar (X)
                            </button>
                        </div>

                        {(!selectedRuta.origen_lat || parseFloat(selectedRuta.origen_lat) === 0) && (
                            <div style={{ padding: '10px 24px', background: '#fee4e2', color: '#d92d20', fontSize: '13px', fontWeight: '600' }}>
                                Esperando que la app móvil envíe la ubicación GPS actual del vendedor para trazar la línea...
                            </div>
                        )}
                        {(!selectedRuta.paradas || selectedRuta.paradas.length === 0) && (
                            <div style={{ padding: '10px 24px', background: '#fff5df', color: '#b54708', fontSize: '13px', fontWeight: '600' }}>
                                El destino se guardó sin coordenadas.
                            </div>
                        )}

                        <div style={{ height: '450px', width: '100%', background: '#f9fafb', position: 'relative' }}>
                            {isLoaded ? (
                                <GoogleMap
                                    mapContainerStyle={{ width: '100%', height: '100%' }}
                                    defaultCenter={{ lat: 14.6208, lng: -90.5431 }}
                                    defaultZoom={14}
                                    onLoad={(map) => {
                                        mapRef.current = map;
                                        if (directionsResult?.routes?.[0]?.bounds && !yaEncuadroMapa.current) {
                                            map.fitBounds(directionsResult.routes[0].bounds);
                                            yaEncuadroMapa.current = true;
                                            setMantenerVistaUsuario(true);
                                        }
                                    }}
                                    onDragStart={() => { yaEncuadroMapa.current = true; setMantenerVistaUsuario(true); }}
                                    onZoomChanged={() => { yaEncuadroMapa.current = true; setMantenerVistaUsuario(true); }}
                                    onUnmount={() => { yaEncuadroMapa.current = false; mapRef.current = null; }}
                                    options={{ streetViewControl: false, mapTypeControl: false }}
                                >
                                    {directionsResult && (
                                        <DirectionsRenderer
                                            directions={directionsResult}
                                            options={{
                                                suppressMarkers: true,
                                                preserveViewport: mantenerVistaUsuario,
                                                polylineOptions: { strokeColor: '#1570ef', strokeWeight: 5 }
                                            }}
                                        />
                                    )}
                                    
                                    {paradasOrdenadas.map((parada) => (
                                        <MarkerF 
                                            key={`parada-${parada.displayNumber}`}
                                            position={{ 
                                                lat: parseFloat(parada.latDestino), 
                                                lng: parseFloat(parada.lngDestino) 
                                            }}
                                            title={`${parada.displayNumber}. ${parada.nombre}`}
                                            label={{
                                                text: parada.displayNumber.toString(),
                                                color: 'white',
                                                fontWeight: 'bold',
                                                fontSize: '14px'
                                            }}
                                        />
                                    ))}

                                    {selectedRuta.origen_lat && parseFloat(selectedRuta.origen_lat) !== 0 && (
                                        <MarkerF position={{ lat: parseFloat(selectedRuta.origen_lat), lng: parseFloat(selectedRuta.origen_lng) }} icon={getVendorIcon()} />
                                    )}
                                </GoogleMap>
                            ) : (
                                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>Cargando mapa...</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}