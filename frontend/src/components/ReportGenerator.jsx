import React, { useState } from 'react';
import api from '../utils/api.js';
import { formatNaira } from '../utils/currency.js';
import SustainabilityBadge from './SustainabilityBadge.jsx';

async function downloadFile(url, fallbackName) {
  const { data, headers } = await api.get(url, { responseType: 'blob' });
  const disposition = headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const fileName = match ? match[1] : fallbackName;

  const blobUrl = window.URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default function ReportGenerator({ project }) {
  const [downloading, setDownloading] = useState(null); // 'docx' | 'pdf' | null
  const [error, setError] = useState('');

  const handleDownload = async (format) => {
    setDownloading(format);
    setError('');
    try {
      await downloadFile(`/projects/${project.id}/report/${format}`, `GreenPM_Report.${format}`);
    } catch (err) {
      setError(`Failed to generate ${format.toUpperCase()} report. ${err.response?.data?.error || ''}`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 18 }}>
        <h3 style={{ marginTop: 0 }}>Generate Report</h3>
        <p style={{ color: '#6b7480', fontSize: '0.85rem' }}>
          Compiles the project summary, EVM metrics (PV, EV, AC, CV, SV, CPI, SPI, EAC, VAC), and environmental
          sustainability status into a downloadable document.
        </p>
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button className="btn btn-primary" onClick={() => handleDownload('docx')} disabled={downloading !== null}>
            {downloading === 'docx' ? 'Generating…' : '⬇ Download as Word (.docx)'}
          </button>
          <button className="btn btn-outline" onClick={() => handleDownload('pdf')} disabled={downloading !== null}>
            {downloading === 'pdf' ? 'Generating…' : '⬇ Download as PDF'}
          </button>
        </div>
        {error && <div className="error" style={{ marginTop: 10 }}>{error}</div>}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Report Preview</h3>
        <h4>{project.name}</h4>
        <p style={{ color: '#6b7480', fontSize: '0.85rem', marginTop: -8 }}>
          {project.location || 'N/A'} &nbsp;·&nbsp; {project.start_date} to {project.end_date} &nbsp;·&nbsp; BAC: {formatNaira(project.budget_at_completion)}
        </p>

        <h4>EVM Summary</h4>
        <table>
          <tbody>
            <tr><td>Planned Value (PV)</td><td className="num">{formatNaira(project.evmRollup.pv)}</td></tr>
            <tr><td>Earned Value (EV)</td><td className="num">{formatNaira(project.evmRollup.ev)}</td></tr>
            <tr><td>Actual Cost (AC)</td><td className="num">{formatNaira(project.evmRollup.ac)}</td></tr>
            <tr><td>Cost Variance (CV)</td><td className="num">{formatNaira(project.evmRollup.cv)}</td></tr>
            <tr><td>Schedule Variance (SV)</td><td className="num">{formatNaira(project.evmRollup.sv)}</td></tr>
            <tr><td>CPI</td><td className="num">{project.evmRollup.cpi ?? 'N/A'}</td></tr>
            <tr><td>SPI</td><td className="num">{project.evmRollup.spi ?? 'N/A'}</td></tr>
            <tr><td>Estimate at Completion (EAC)</td><td className="num">{project.evmRollup.eac !== null ? formatNaira(project.evmRollup.eac) : 'N/A'}</td></tr>
          </tbody>
        </table>

        <h4>Green Status</h4>
        <p>
          Carbon Footprint: {project.sustainability[0]?.carbon_footprint_tco2e ?? 0} tCO2e &nbsp;·&nbsp;
          Waste Diversion: {project.sustainability[0]?.waste_diversion_rate ?? 0}%
        </p>
        <SustainabilityBadge badge={project.sustainabilityScore?.badge} label={project.sustainabilityScore?.label} />
      </div>
    </div>
  );
}
