import React, { useState } from 'react';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';
import ProjectDetail from './components/ProjectDetail.jsx';

export default function App() {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('greenpm_user');
    return stored ? JSON.parse(stored) : null;
  });
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const logout = () => {
    localStorage.removeItem('greenpm_token');
    localStorage.removeItem('greenpm_user');
    setUser(null);
    setSelectedProjectId(null);
  };

  if (!user) {
    return <Login onLoggedIn={(u) => setUser(u)} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-leaf">🌿</span> nsuk-IUJ-IBE PM</div>

        <button
          className={`nav-item ${!selectedProjectId ? 'active' : ''}`}
          onClick={() => setSelectedProjectId(null)}
        >
          📊 Dashboard
        </button>
        <div className="nav-item" style={{ opacity: 0.55, cursor: 'default' }}>
          🧮 Open a project for EVM, Gantt &amp; Reports
        </div>

        <div style={{ position: 'absolute', bottom: 20, left: 14, right: 14 }}>
          <div style={{ color: '#cfd8e8', fontSize: '0.78rem', marginBottom: 8 }}>
            {user.full_name} <br /><span style={{ opacity: 0.6 }}>{user.role}</span>
          </div>
          <button className="nav-item" onClick={logout}>🚪 Log Out</button>
        </div>
      </aside>

      <main className="main-content">
        {selectedProjectId ? (
          <ProjectDetail
            projectId={selectedProjectId}
            user={user}
            onBack={() => { setSelectedProjectId(null); setRefreshKey((k) => k + 1); }}
          />
        ) : (
          <Dashboard
            key={refreshKey}
            user={user}
            onOpenProject={(id) => setSelectedProjectId(id)}
          />
        )}
      </main>
    </div>
  );
}
