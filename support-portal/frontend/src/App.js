import React from 'react';
import { Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Tickets from './pages/Tickets';
import PrivateRoute from './components/PrivateRoute';
import MapSearch from './components/MapSearch';

const roleOf = user => String(user?.role || 'OCCUPANT').toUpperCase();

function RoleRoute({ children, roles }) {
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (!roles.includes(roleOf(user))) return <Navigate to="/" replace />;
  return children;
}

function App(){
  const navigate = useNavigate();
  const loggedIn = !!localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const role = roleOf(user);

  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); navigate('/login'); };

  return (
    <div className="app-root">
      <header className="app-header">
        <Link to={loggedIn ? '/' : '/login'} className="brand-wrap">
          <span className="brand-mark">PG</span>
          <span>
            <span className="brand">PG Management</span>
            <span className="brand-subtitle">Property operations, made simple</span>
          </span>
        </Link>
        <nav>
          {loggedIn ? (
            <>
              <NavLink end to="/" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Dashboard</NavLink>
              {(role === 'OWNER' || role === 'ADMIN') && <NavLink to="/customers" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>{role === 'ADMIN' ? 'Users' : 'Occupants'}</NavLink>}
              {(role === 'OWNER' || role === 'ADMIN') && <NavLink to="/tickets" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>{role === 'ADMIN' ? 'Moderation' : 'Maintenance'}</NavLink>}
              {(role === 'OCCUPANT' || role === 'OWNER') && <NavLink to="/map" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>{role === 'OWNER' ? 'My properties' : 'Find a PG'}</NavLink>}
              <span className="role-badge">{role}</span>
              <span className="user-chip">{user?.name || user?.email || 'Account'}</span>
              <button className="btn-link" onClick={logout}>Sign out</button>
            </>
          ) : (
            <Link className="nav-link active" to="/login">Sign in</Link>
          )}
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/customers" element={<PrivateRoute><RoleRoute roles={['OWNER', 'ADMIN']}><Customers /></RoleRoute></PrivateRoute>} />
          <Route path="/tickets" element={<PrivateRoute><RoleRoute roles={['OWNER', 'ADMIN']}><Tickets /></RoleRoute></PrivateRoute>} />
          <Route path="/map" element={<PrivateRoute><RoleRoute roles={['OCCUPANT', 'OWNER']}><MapSearch /></RoleRoute></PrivateRoute>} />
        </Routes>
      </main>

      <footer className="app-footer">PG Management <span>Built for calmer property operations.</span></footer>
    </div>
  );
}

export default App;
