import { NavLink } from 'react-router-dom';

export default function Sidebar({ userRole, onLogout }) {
  const isSupervisor = userRole && userRole.toLowerCase().includes('supervis');

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="mark">DM</div>
        <div>
          <h1>Field Control</h1>
          <p>Dashboard {userRole || 'Admin'}</p>
        </div>
      </div>
      
      <div className="nav" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <NavLink to="/" className={({isActive}) => isActive ? "active" : ""}> Dashboard</NavLink>
        <NavLink to="/mapa" className={({isActive}) => isActive ? "active" : ""}> Mapa general</NavLink>
        
        <NavLink to="/perfiles" className={({isActive}) => isActive ? "active" : ""}> Personal</NavLink>
        
        <NavLink to="/rutas" className={({isActive}) => isActive ? "active" : ""}>⇄ Rutas del día</NavLink>
        <NavLink to="/trafico" className={({isActive}) => isActive ? "active" : ""}> Tráfico / ETA</NavLink>
        <NavLink to="/alertas" className={({isActive}) => isActive ? "active" : ""}> Alertas</NavLink>
        
        <NavLink to="/reportes" className={({isActive}) => isActive ? "active" : ""}> Reportes</NavLink>
        <NavLink to="/historial" className={({isActive}) => isActive ? "active" : ""}> Historial</NavLink>
        
        <button 
          onClick={onLogout} 
          style={{ 
            border: 'none',
            background: 'transparent',
            color: '#dce6f2', 
            textAlign: 'left',
            padding: '13px 14px',
            borderRadius: '14px',
            cursor: 'pointer',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '11px',
            whiteSpace: 'nowrap',
            transition: 'all 0.2s'
          }}
          onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,.12)'; e.currentTarget.style.color = 'white'; }} 
          onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#dce6f2'; }}
        >
           Cerrar Sesión
        </button>
      </div>

      <div className="sidebox">
        <b>Validación operativa</b>
        <p>El supervisor ve ruta declarada por vendedor, ubicación real, tráfico, check-ins y alertas.</p>
      </div>
    </aside>
  );
}