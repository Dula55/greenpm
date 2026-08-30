import React, { useEffect, useState, useCallback } from 'react';
import api from '../utils/api.js';
import { formatNaira } from '../utils/currency.js';
import GanttChart from './GanttChart.jsx';
import EVMCalculator from './EVMCalculator.jsx';
import SustainabilityTab from './SustainabilityTab.jsx';
import ReportGenerator from './ReportGenerator.jsx';
import SustainabilityBadge from './SustainabilityBadge.jsx';

const TABS = ['Overview', 'Gantt', 'EVM Calculator', 'Sustainability', 'Reports'];

export default function ProjectDetail({ projectId, user, onBack }) {
  const [tab, setTab] = useState('Overview');
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/projects/${projectId}`);
      setProject(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load project.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="card">Loading project…</div>;
  if (error) return <div className="field error">{error}</div>;
  if (!project) return null;

  const canEdit = user.role === 'admin' || user.role === 'project_manager';

  return (
    <div>
      <button className="btn btn-outline" style={{ marginBottom: 14 }} onClick={onBack}>← Back to Dashboard</button>

      <div className="topbar">
        <div>
          <h1>{project.name}</h1>
          <div className="subtitle">
            📍 {project.location || 'N/A'} &nbsp;·&nbsp; {project.start_date} → {project.end_date} &nbsp;·&nbsp; {project.status.replace('_', ' ')}
          </div>
        </div>
        <SustainabilityBadge badge={project.sustainabilityScore?.badge} label={project.sustainabilityScore?.label} />
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Budget at Completion</div>
          <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatNaira(project.budget_at_completion)}</div>
        </div>
        <div className={`kpi-card ${project.evmRollup.cv >= 0 ? 'green' : 'red'}`}>
          <div className="kpi-label">Cost Variance (CV)</div>
          <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatNaira(project.evmRollup.cv)}</div>
          <div className="kpi-sub">CPI: {project.evmRollup.cpi ?? 'N/A'}</div>
        </div>
        <div className={`kpi-card ${project.evmRollup.sv >= 0 ? 'green' : 'red'}`}>
          <div className="kpi-label">Schedule Variance (SV)</div>
          <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{formatNaira(project.evmRollup.sv)}</div>
          <div className="kpi-sub">SPI: {project.evmRollup.spi ?? 'N/A'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Estimate at Completion (EAC)</div>
          <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{project.evmRollup.eac !== null ? formatNaira(project.evmRollup.eac) : 'N/A'}</div>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="card">
          <p style={{ marginTop: 0 }}>{project.description || 'No description provided.'}</p>
          <h3>Tasks ({project.tasks.length})</h3>
          <table>
            <thead>
              <tr>
                <th>Task</th><th>Status</th><th>Planned Start</th><th>Planned End</th>
                <th className="num">PV</th><th className="num">EV</th><th className="num">AC</th><th className="num">% Complete</th>
              </tr>
            </thead>
            <tbody>
              {project.tasks.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.status.replace('_', ' ')}</td>
                  <td>{t.planned_start}</td>
                  <td>{t.planned_end}</td>
                  <td className="num">{formatNaira(t.planned_value)}</td>
                  <td className="num">{formatNaira(t.earned_value)}</td>
                  <td className="num">{formatNaira(t.actual_cost)}</td>
                  <td className="num">{t.percent_complete}%</td>
                </tr>
              ))}
              {project.tasks.length === 0 && (
                <tr><td colSpan={8} style={{ color: '#6b7480' }}>No tasks yet. Add tasks from the Gantt tab.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Gantt' && (
        <GanttChart project={project} canEdit={canEdit} onChanged={load} />
      )}

      {tab === 'EVM Calculator' && (
        <EVMCalculator project={project} canEdit={canEdit} onChanged={load} />
      )}

      {tab === 'Sustainability' && (
        <SustainabilityTab project={project} canEdit={canEdit} onChanged={load} />
      )}

      {tab === 'Reports' && (
        <ReportGenerator project={project} />
      )}
    </div>
  );
}
