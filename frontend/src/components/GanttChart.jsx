import React, { useEffect, useRef, useState } from 'react';
import { Timeline, DataSet } from 'vis-timeline/standalone';
import 'vis-timeline/styles/vis-timeline-graph2d.min.css';
import api from '../utils/api.js';
import { validateTaskForm, hasErrors } from '../utils/validation.js';

const emptyTask = {
  name: '', parent_task_id: '', depends_on_task_id: '',
  planned_start: '', planned_end: '', actual_start: '', actual_end: '',
  planned_duration_days: '', actual_duration_days: '',
  planned_value: '', earned_value: '', actual_cost: '',
  percent_complete: 0, status: 'not_started'
};

const STATUS_COLORS = {
  not_started: '#9aa4b0',
  in_progress: '#1d4373',
  completed: '#2e7d32',
  delayed: '#c62828'
};

export default function GanttChart({ project, canEdit, onChanged }) {
  const containerRef = useRef(null);
  const timelineRef = useRef(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyTask);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;

    const items = new DataSet(
      project.tasks.map((t) => ({
        id: t.id,
        content: `${t.name} (${t.percent_complete}%)`,
        start: t.planned_start,
        end: t.planned_end,
        style: `background-color:${STATUS_COLORS[t.status] || '#1d4373'}; color:#fff; border-color:${STATUS_COLORS[t.status] || '#1d4373'};`
      }))
    );

    const options = {
      height: '380px',
      orientation: 'top',
      margin: { item: 10 },
      zoomMin: 1000 * 60 * 60 * 24 * 7,       // 1 week
      zoomMax: 1000 * 60 * 60 * 24 * 365 * 3, // 3 years
      editable: false,
      tooltip: { followMouse: true }
    };

    if (timelineRef.current) {
      timelineRef.current.setItems(items);
    } else {
      timelineRef.current = new Timeline(containerRef.current, items, options);
    }

    return () => {
      // Keep the timeline instance across re-renders; only tear down on unmount
    };
  }, [project.tasks]);

  useEffect(() => () => { if (timelineRef.current) { timelineRef.current.destroy(); timelineRef.current = null; } }, []);

  const submitTask = async (e) => {
    e.preventDefault();
    const validation = validateTaskForm(form);
    setErrors(validation);
    if (hasErrors(validation)) return;

    setSaving(true);
    setApiError('');
    try {
      const payload = {
        ...form,
        parent_task_id: form.parent_task_id || null,
        depends_on_task_id: form.depends_on_task_id || null,
        planned_duration_days: Number(form.planned_duration_days) || 0,
        actual_duration_days: form.actual_duration_days === '' ? null : Number(form.actual_duration_days),
        planned_value: Number(form.planned_value) || 0,
        earned_value: Number(form.earned_value) || 0,
        actual_cost: Number(form.actual_cost) || 0,
        percent_complete: Number(form.percent_complete) || 0
      };
      await api.post(`/projects/${project.id}/tasks`, payload);
      setShowModal(false);
      setForm(emptyTask);
      onChanged();
    } catch (err) {
      setApiError(err.response?.data?.error || 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = async (taskId) => {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      onChanged();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete task.');
    }
  };

  return (
    <div>
      <div className="btn-row" style={{ marginTop: 0, marginBottom: 12 }}>
        {canEdit && <button className="btn btn-green" onClick={() => setShowModal(true)}>+ Add Task</button>}
      </div>

      <div className="gantt-wrap">
        <div id="gantt-container" ref={containerRef} />
      </div>

      {canEdit && project.tasks.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Manage Tasks</h3>
          <table>
            <thead><tr><th>Task</th><th>Planned Duration</th><th>Actual Duration</th><th></th></tr></thead>
            <tbody>
              {project.tasks.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.planned_duration_days} days</td>
                  <td>{t.actual_duration_days ?? '—'} days</td>
                  <td><button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => deleteTask(t.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Add Task / Activity</h2>
            <form onSubmit={submitTask}>
              <div className="form-grid">
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label>Task Name *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  {errors.name && <div className="error">{errors.name}</div>}
                </div>
                <div className="field">
                  <label>Parent Task (WBS)</label>
                  <select value={form.parent_task_id} onChange={(e) => setForm({ ...form, parent_task_id: e.target.value })}>
                    <option value="">None (top-level)</option>
                    {project.tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Depends On (finish-to-start)</label>
                  <select value={form.depends_on_task_id} onChange={(e) => setForm({ ...form, depends_on_task_id: e.target.value })}>
                    <option value="">None</option>
                    {project.tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Planned Start *</label>
                  <input type="date" value={form.planned_start} onChange={(e) => setForm({ ...form, planned_start: e.target.value })} />
                  {errors.planned_start && <div className="error">{errors.planned_start}</div>}
                </div>
                <div className="field">
                  <label>Planned End *</label>
                  <input type="date" value={form.planned_end} onChange={(e) => setForm({ ...form, planned_end: e.target.value })} />
                  {errors.planned_end && <div className="error">{errors.planned_end}</div>}
                </div>
                <div className="field">
                  <label>Planned Duration (days)</label>
                  <input type="number" min="0" value={form.planned_duration_days} onChange={(e) => setForm({ ...form, planned_duration_days: e.target.value })} />
                </div>
                <div className="field">
                  <label>Actual Duration (days)</label>
                  <input type="number" min="0" value={form.actual_duration_days} onChange={(e) => setForm({ ...form, actual_duration_days: e.target.value })} />
                </div>
                <div className="field">
                  <label>Planned Value — PV (₦) *</label>
                  <input type="number" min="0" step="0.01" value={form.planned_value} onChange={(e) => setForm({ ...form, planned_value: e.target.value })} />
                  {errors.pv && <div className="error">{errors.pv}</div>}
                </div>
                <div className="field">
                  <label>Earned Value — EV (₦) *</label>
                  <input type="number" min="0" step="0.01" value={form.earned_value} onChange={(e) => setForm({ ...form, earned_value: e.target.value })} />
                  {errors.ev && <div className="error">{errors.ev}</div>}
                </div>
                <div className="field">
                  <label>Actual Cost — AC (₦) *</label>
                  <input type="number" min="0" step="0.01" value={form.actual_cost} onChange={(e) => setForm({ ...form, actual_cost: e.target.value })} />
                  {errors.ac && <div className="error">{errors.ac}</div>}
                </div>
                <div className="field">
                  <label>% Complete</label>
                  <input type="number" min="0" max="100" value={form.percent_complete} onChange={(e) => setForm({ ...form, percent_complete: e.target.value })} />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="delayed">Delayed</option>
                  </select>
                </div>
              </div>

              {apiError && <div className="error" style={{ marginTop: 8 }}>{apiError}</div>}

              <div className="btn-row">
                <button className="btn btn-green" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Task'}</button>
                <button className="btn btn-outline" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
