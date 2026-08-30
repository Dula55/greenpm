import React, { useEffect, useState } from 'react';
import api from '../utils/api.js';
import { formatNaira } from '../utils/currency.js';
import { validateProjectForm, hasErrors } from '../utils/validation.js';

const STATUS_LABELS = {
  planned: 'Planned', in_progress: 'In Progress', on_hold: 'On Hold',
  completed: 'Completed', cancelled: 'Cancelled'
};

const emptyProject = { name: '', location: '', client: '', description: '', start_date: '', end_date: '', status: 'planned', budget_at_completion: '' };

export default function Dashboard({ user, onOpenProject }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyProject);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState('');

  const canCreate = user.role === 'admin' || user.role === 'project_manager';

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/projects');
      setProjects(data);
    } catch (err) {
      setApiError(err.response?.data?.error || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totalBudget = projects.reduce((s, p) => s + Number(p.budget_at_completion || 0), 0);
  const activeCount = projects.filter((p) => p.status === 'in_progress').length;
  const completedCount = projects.filter((p) => p.status === 'completed').length;

  const submitCreate = async (e) => {
    e.preventDefault();
    const validation = validateProjectForm(form);
    setErrors(validation);
    if (hasErrors(validation)) return;

    setSaving(true);
    setApiError('');
    try {
      await api.post('/projects', { ...form, budget_at_completion: Number(form.budget_at_completion) || 0 });
      setShowModal(false);
      setForm(emptyProject);
      await load();
    } catch (err) {
      setApiError(err.response?.data?.error || 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="topbar">
        <div>
          <h1>Project Dashboard</h1>
          <div className="subtitle">NSUK-PM · Project Management &amp; Sustainability Suite</div>
        </div>
        {canCreate && (
          <button className="btn btn-green" onClick={() => setShowModal(true)}>+ New Project</button>
        )}
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Projects</div>
          <div className="kpi-value">{projects.length}</div>
        </div>
        <div className="kpi-card green">
          <div className="kpi-label">In Progress</div>
          <div className="kpi-value">{activeCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Completed</div>
          <div className="kpi-value">{completedCount}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Portfolio Budget (BAC)</div>
          <div className="kpi-value" style={{ fontSize: '1.15rem' }}>{formatNaira(totalBudget)}</div>
        </div>
      </div>

      {apiError && <div className="field error" style={{ marginBottom: 12 }}>{apiError}</div>}

      {loading ? (
        <div className="card">Loading projects…</div>
      ) : projects.length === 0 ? (
        <div className="card">No projects yet. {canCreate && 'Click "+ New Project" to create your first one.'}</div>
      ) : (
        <div className="project-list">
          {projects.map((p) => (
            <div className="project-row" key={p.id} onClick={() => onOpenProject(p.id)}>
              <div>
                <h3>{p.name}</h3>
                <div className="meta">
                  📍 {p.location || 'No location set'} &nbsp;·&nbsp; {p.start_date} → {p.end_date}
                  &nbsp;·&nbsp; BAC: {formatNaira(p.budget_at_completion)}
                </div>
              </div>
              <span className="status-pill">{STATUS_LABELS[p.status] || p.status}</span>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Create New Project</h2>
            <form onSubmit={submitCreate}>
              <div className="form-grid">
                <div className="field">
                  <label>Project Name *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  {errors.name && <div className="error">{errors.name}</div>}
                </div>
                <div className="field">
                  <label>Location</label>
                  <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Keffi, Nasarawa State" />
                </div>
                <div className="field">
                  <label>Client</label>
                  <input value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Start Date *</label>
                  <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                  {errors.start_date && <div className="error">{errors.start_date}</div>}
                </div>
                <div className="field">
                  <label>End Date *</label>
                  <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                  {errors.end_date && <div className="error">{errors.end_date}</div>}
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Budget at Completion (₦)</label>
                  <input type="number" min="0" step="0.01" value={form.budget_at_completion} onChange={(e) => setForm({ ...form, budget_at_completion: e.target.value })} placeholder="0.00" />
                  {errors.budget_at_completion && <div className="error">{errors.budget_at_completion}</div>}
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Description</label>
                  <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>

              {apiError && <div className="error" style={{ marginTop: 8 }}>{apiError}</div>}

              <div className="btn-row">
                <button className="btn btn-green" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Create Project'}</button>
                <button className="btn btn-outline" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
