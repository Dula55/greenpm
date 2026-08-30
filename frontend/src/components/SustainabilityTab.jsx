import React, { useState } from 'react';
import api from '../utils/api.js';
import SustainabilityBadge from './SustainabilityBadge.jsx';

const emptyMetric = { recorded_date: '', carbon_footprint_tco2e: '', waste_diversion_rate: '', energy_use_kwh: '', water_use_m3: '', notes: '' };

export default function SustainabilityTab({ project, canEdit, onChanged }) {
  const [form, setForm] = useState(emptyMetric);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (form.waste_diversion_rate !== '' && (Number(form.waste_diversion_rate) < 0 || Number(form.waste_diversion_rate) > 100)) {
      setApiError('Waste diversion rate must be between 0 and 100.');
      return;
    }
    setSaving(true);
    setApiError('');
    try {
      await api.post(`/projects/${project.id}/sustainability`, {
        ...form,
        carbon_footprint_tco2e: Number(form.carbon_footprint_tco2e) || 0,
        waste_diversion_rate: Number(form.waste_diversion_rate) || 0,
        energy_use_kwh: Number(form.energy_use_kwh) || 0,
        water_use_m3: Number(form.water_use_m3) || 0
      });
      setForm(emptyMetric);
      onChanged();
    } catch (err) {
      setApiError(err.response?.data?.error || 'Failed to save metric.');
    } finally {
      setSaving(false);
    }
  };

  const latest = project.sustainability[0];

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Current Sustainability Score</h3>
          <SustainabilityBadge badge={project.sustainabilityScore?.badge} label={project.sustainabilityScore?.label} />
        </div>
        <p style={{ color: '#6b7480', fontSize: '0.82rem', marginBottom: 0 }}>
          Score combines the project's Cost Performance Index (CPI) with the most recent waste diversion rate.
          GREEN requires CPI ≥ 1.0 and waste diversion ≥ 60%; YELLOW requires CPI ≥ 0.9 and waste diversion ≥ 40%; otherwise RED.
        </p>
        {latest && (
          <div className="kpi-grid" style={{ marginTop: 14 }}>
            <div className="kpi-card">
              <div className="kpi-label">Carbon Footprint</div>
              <div className="kpi-value">{latest.carbon_footprint_tco2e} <span style={{ fontSize: '0.9rem' }}>tCO2e</span></div>
            </div>
            <div className="kpi-card green">
              <div className="kpi-label">Waste Diversion Rate</div>
              <div className="kpi-value">{latest.waste_diversion_rate}%</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Energy Use</div>
              <div className="kpi-value">{latest.energy_use_kwh} <span style={{ fontSize: '0.9rem' }}>kWh</span></div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Water Use</div>
              <div className="kpi-value">{latest.water_use_m3} <span style={{ fontSize: '0.9rem' }}>m³</span></div>
            </div>
          </div>
        )}
      </div>

      {canEdit && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h3 style={{ marginTop: 0 }}>Log New Sustainability Reading</h3>
          <form onSubmit={submit}>
            <div className="form-grid">
              <div className="field">
                <label>Date recorded</label>
                <input type="date" value={form.recorded_date} onChange={(e) => setForm({ ...form, recorded_date: e.target.value })} />
              </div>
              <div className="field">
                <label>Carbon Footprint (tCO2e)</label>
                <input type="number" min="0" step="0.01" value={form.carbon_footprint_tco2e} onChange={(e) => setForm({ ...form, carbon_footprint_tco2e: e.target.value })} />
              </div>
              <div className="field">
                <label>Waste Diversion Rate (%)</label>
                <input type="number" min="0" max="100" step="0.1" value={form.waste_diversion_rate} onChange={(e) => setForm({ ...form, waste_diversion_rate: e.target.value })} />
              </div>
              <div className="field">
                <label>Energy Use (kWh)</label>
                <input type="number" min="0" step="0.01" value={form.energy_use_kwh} onChange={(e) => setForm({ ...form, energy_use_kwh: e.target.value })} />
              </div>
              <div className="field">
                <label>Water Use (m³)</label>
                <input type="number" min="0" step="0.01" value={form.water_use_m3} onChange={(e) => setForm({ ...form, water_use_m3: e.target.value })} />
              </div>
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <label>Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            {apiError && <div className="error" style={{ marginTop: 8 }}>{apiError}</div>}
            <div className="btn-row">
              <button className="btn btn-green" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Reading'}</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>History</h3>
        <table>
          <thead>
            <tr><th>Date</th><th className="num">Carbon (tCO2e)</th><th className="num">Waste Diversion</th><th className="num">Energy (kWh)</th><th className="num">Water (m³)</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {project.sustainability.map((m) => (
              <tr key={m.id}>
                <td>{m.recorded_date}</td>
                <td className="num">{m.carbon_footprint_tco2e}</td>
                <td className="num">{m.waste_diversion_rate}%</td>
                <td className="num">{m.energy_use_kwh}</td>
                <td className="num">{m.water_use_m3}</td>
                <td>{m.notes || '—'}</td>
              </tr>
            ))}
            {project.sustainability.length === 0 && (
              <tr><td colSpan={6} style={{ color: '#6b7480' }}>No sustainability readings logged yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
