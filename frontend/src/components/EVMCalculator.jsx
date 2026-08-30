import React, { useState } from 'react';
import api from '../utils/api.js';
import { formatNaira } from '../utils/currency.js';
import { validateEvmInputs, hasErrors } from '../utils/validation.js';

function VarianceCell({ value }) {
  const num = Number(value);
  return <td className={`num ${num >= 0 ? 'pos' : 'neg'}`}>{formatNaira(num)}</td>;
}

export default function EVMCalculator({ project, canEdit, onChanged }) {
  const [inputs, setInputs] = useState({ pv: '', ev: '', ac: '' });
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const runCalculation = async (e) => {
    e.preventDefault();
    const validation = validateEvmInputs(inputs);
    setErrors(validation);
    if (hasErrors(validation)) { setResult(null); return; }

    setLoading(true);
    setApiError('');
    try {
      const { data } = await api.post('/evm/calculate', {
        pv: Number(inputs.pv), ev: Number(inputs.ev), ac: Number(inputs.ac),
        bac: project.budget_at_completion || undefined
      });
      setResult(data);
    } catch (err) {
      setApiError(err.response?.data?.error || 'Calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <h3 style={{ marginTop: 0 }}>What-If EVM Calculator</h3>
        <p style={{ color: '#6b7480', fontSize: '0.85rem', marginTop: -8 }}>
          Enter PV / EV / AC in Naira to preview CV, SV, CPI, SPI (and EAC/VAC using this project's BAC) before saving a task.
        </p>
        <form onSubmit={runCalculation}>
          <div className="form-grid">
            <div className="field">
              <label>Planned Value — PV (₦)</label>
              <input type="number" min="0" step="0.01" value={inputs.pv} onChange={(e) => setInputs({ ...inputs, pv: e.target.value })} />
              {errors.pv && <div className="error">{errors.pv}</div>}
            </div>
            <div className="field">
              <label>Earned Value — EV (₦)</label>
              <input type="number" min="0" step="0.01" value={inputs.ev} onChange={(e) => setInputs({ ...inputs, ev: e.target.value })} />
              {errors.ev && <div className="error">{errors.ev}</div>}
            </div>
            <div className="field">
              <label>Actual Cost — AC (₦)</label>
              <input type="number" min="0" step="0.01" value={inputs.ac} onChange={(e) => setInputs({ ...inputs, ac: e.target.value })} />
              {errors.ac && <div className="error">{errors.ac}</div>}
            </div>
          </div>
          {apiError && <div className="error" style={{ marginTop: 8 }}>{apiError}</div>}
          <div className="btn-row">
            <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Calculating…' : 'Calculate'}</button>
          </div>
        </form>

        {result && (
          <div className="kpi-grid" style={{ marginTop: 16 }}>
            <div className={`kpi-card ${result.cv >= 0 ? 'green' : 'red'}`}>
              <div className="kpi-label">Cost Variance (CV)</div>
              <div className="kpi-value" style={{ fontSize: '1.05rem' }}>{formatNaira(result.cv)}</div>
            </div>
            <div className={`kpi-card ${result.sv >= 0 ? 'green' : 'red'}`}>
              <div className="kpi-label">Schedule Variance (SV)</div>
              <div className="kpi-value" style={{ fontSize: '1.05rem' }}>{formatNaira(result.sv)}</div>
            </div>
            <div className={`kpi-card ${result.cpi === null ? '' : result.cpi >= 1 ? 'green' : 'red'}`}>
              <div className="kpi-label">Cost Performance Index (CPI)</div>
              <div className="kpi-value">{result.cpi ?? 'N/A'}</div>
            </div>
            <div className={`kpi-card ${result.spi === null ? '' : result.spi >= 1 ? 'green' : 'red'}`}>
              <div className="kpi-label">Schedule Performance Index (SPI)</div>
              <div className="kpi-value">{result.spi ?? 'N/A'}</div>
            </div>
            {result.eac !== null && (
              <>
                <div className="kpi-card">
                  <div className="kpi-label">Estimate at Completion (EAC)</div>
                  <div className="kpi-value" style={{ fontSize: '1.05rem' }}>{formatNaira(result.eac)}</div>
                </div>
                <div className={`kpi-card ${result.vac >= 0 ? 'green' : 'red'}`}>
                  <div className="kpi-label">Variance at Completion (VAC)</div>
                  <div className="kpi-value" style={{ fontSize: '1.05rem' }}>{formatNaira(result.vac)}</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Per-Task EVM Breakdown</h3>
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th className="num">PV</th><th className="num">EV</th><th className="num">AC</th>
              <th className="num">CV</th><th className="num">SV</th>
              <th className="num">CPI</th><th className="num">SPI</th>
            </tr>
          </thead>
          <tbody>
            {project.tasks.map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td className="num">{formatNaira(t.evm.pv)}</td>
                <td className="num">{formatNaira(t.evm.ev)}</td>
                <td className="num">{formatNaira(t.evm.ac)}</td>
                <VarianceCell value={t.evm.cv} />
                <VarianceCell value={t.evm.sv} />
                <td className="num">{t.evm.cpi ?? 'N/A'}</td>
                <td className="num">{t.evm.spi ?? 'N/A'}</td>
              </tr>
            ))}
            {project.tasks.length === 0 && (
              <tr><td colSpan={8} style={{ color: '#6b7480' }}>No tasks yet.</td></tr>
            )}
          </tbody>
          {project.tasks.length > 0 && (
            <tfoot>
              <tr style={{ fontWeight: 700 }}>
                <td>Project Roll-Up (BAC-aware)</td>
                <td className="num">{formatNaira(project.evmRollup.pv)}</td>
                <td className="num">{formatNaira(project.evmRollup.ev)}</td>
                <td className="num">{formatNaira(project.evmRollup.ac)}</td>
                <VarianceCell value={project.evmRollup.cv} />
                <VarianceCell value={project.evmRollup.sv} />
                <td className="num">{project.evmRollup.cpi ?? 'N/A'}</td>
                <td className="num">{project.evmRollup.spi ?? 'N/A'}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
