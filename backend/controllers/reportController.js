// controllers/reportController.js
// Generates a Project + EVM + Sustainability summary report as a real
// downloadable .docx (via the `docx` library) or .pdf (via `pdfkit`).
// Files are streamed directly in the HTTP response (not left on disk)
// except for a lightweight audit entry in report_log.

const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, WidthType, AlignmentType, ShadingType } = require('docx');
const PDFDocument = require('pdfkit');
const db = require('../config/db');
const logger = require('../utils/logger');
const { formatNaira } = require('../utils/currency');
const { aggregateEVM, calculateSustainabilityScore } = require('../utils/evmCalculations');

function gatherReportData(projectId) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return null;
  const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY planned_start ASC').all(projectId);
  const latestSustainability = db.prepare(
    'SELECT * FROM sustainability_metrics WHERE project_id = ? ORDER BY recorded_date DESC LIMIT 1'
  ).get(projectId);

  const evmRollup = aggregateEVM(tasks, project.budget_at_completion);
  const sustainabilityScore = calculateSustainabilityScore({
    cpi: evmRollup.cpi,
    wasteDiversionRate: latestSustainability ? latestSustainability.waste_diversion_rate : 0
  });

  return { project, tasks, evmRollup, latestSustainability, sustainabilityScore };
}

function logReport(projectId, userId, format, fileName, evmRollup) {
  db.prepare(`
    INSERT INTO report_log (project_id, generated_by, report_format, file_name, snapshot_cpi, snapshot_spi)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(projectId, userId || null, format, fileName, evmRollup.cpi, evmRollup.spi);
}

const BADGE_COLOR = { GREEN: '2E7D32', YELLOW: 'F9A825', RED: 'C62828' };

// ---------------------------------------------------------------------
// DOCX
// ---------------------------------------------------------------------
async function generateDocx(req, res, next) {
  try {
    const data = gatherReportData(req.params.projectId);
    if (!data) return res.status(404).json({ error: 'Project not found.' });
    const { project, evmRollup, latestSustainability, sustainabilityScore } = data;

    const evmRows = [
      ['Planned Value (PV)', formatNaira(evmRollup.pv)],
      ['Earned Value (EV)', formatNaira(evmRollup.ev)],
      ['Actual Cost (AC)', formatNaira(evmRollup.ac)],
      ['Cost Variance (CV)', formatNaira(evmRollup.cv)],
      ['Schedule Variance (SV)', formatNaira(evmRollup.sv)],
      ['Cost Performance Index (CPI)', evmRollup.cpi ?? 'N/A'],
      ['Schedule Performance Index (SPI)', evmRollup.spi ?? 'N/A'],
      ['Estimate at Completion (EAC)', evmRollup.eac !== null ? formatNaira(evmRollup.eac) : 'N/A'],
      ['Variance at Completion (VAC)', evmRollup.vac !== null ? formatNaira(evmRollup.vac) : 'N/A']
    ];

    const makeRow = (label, value, header = false) => new TableRow({
      children: [
        new TableCell({ width: { size: 60, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: label, bold: header })] })] }),
        new TableCell({ width: { size: 40, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: String(value), bold: header })] })] })
      ]
    });

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({ text: 'GreenPM Project Report', heading: HeadingLevel.TITLE }),
          new Paragraph({ text: project.name, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ text: `Location: ${project.location || 'N/A'}   |   Status: ${project.status}` }),
          new Paragraph({ text: `Date Range: ${project.start_date} to ${project.end_date}` }),
          new Paragraph({ text: `Budget at Completion (BAC): ${formatNaira(project.budget_at_completion)}` }),
          new Paragraph({ text: '' }),

          new Paragraph({ text: 'Earned Value Management (EVM) Summary', heading: HeadingLevel.HEADING_2 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [makeRow('Metric', 'Value', true), ...evmRows.map(([l, v]) => makeRow(l, v))]
          }),
          new Paragraph({ text: '' }),

          new Paragraph({ text: 'Environmental Sustainability', heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: `Carbon Footprint: ${latestSustainability ? latestSustainability.carbon_footprint_tco2e : 0} tCO2e` }),
          new Paragraph({ text: `Waste Diversion Rate: ${latestSustainability ? latestSustainability.waste_diversion_rate : 0}%` }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Sustainability Score: ', bold: true }),
              new TextRun({ text: `${sustainabilityScore.badge} - ${sustainabilityScore.label}`, bold: true, color: BADGE_COLOR[sustainabilityScore.badge] })
            ]
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Generated by GreenPM on ${new Date().toISOString().slice(0, 10)}`, alignment: AlignmentType.RIGHT })
        ]
      }]
    });

    const buffer = await Packer.toBuffer(doc);
    const fileName = `GreenPM_Report_${project.name.replace(/[^a-z0-9]/gi, '_')}.docx`;
    logReport(project.id, req.user ? req.user.id : null, 'docx', fileName, evmRollup);
    logger.info(`DOCX report generated for project ${project.id}: ${fileName}`);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

// ---------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------
function generatePdf(req, res, next) {
  try {
    const data = gatherReportData(req.params.projectId);
    if (!data) return res.status(404).json({ error: 'Project not found.' });
    const { project, evmRollup, latestSustainability, sustainabilityScore } = data;

    const fileName = `GreenPM_Report_${project.name.replace(/[^a-z0-9]/gi, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(20).fillColor('#0B2545').text('GreenPM Project Report', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(16).fillColor('#000').text(project.name);
    doc.fontSize(10).fillColor('#444')
      .text(`Location: ${project.location || 'N/A'}    Status: ${project.status}`)
      .text(`Date Range: ${project.start_date} to ${project.end_date}`)
      .text(`Budget at Completion (BAC): ${formatNaira(project.budget_at_completion)}`);
    doc.moveDown();

    doc.fontSize(14).fillColor('#0B2545').text('Earned Value Management (EVM) Summary');
    doc.moveDown(0.3);
    const rows = [
      ['Planned Value (PV)', formatNaira(evmRollup.pv)],
      ['Earned Value (EV)', formatNaira(evmRollup.ev)],
      ['Actual Cost (AC)', formatNaira(evmRollup.ac)],
      ['Cost Variance (CV)', formatNaira(evmRollup.cv)],
      ['Schedule Variance (SV)', formatNaira(evmRollup.sv)],
      ['CPI', evmRollup.cpi ?? 'N/A'],
      ['SPI', evmRollup.spi ?? 'N/A'],
      ['Estimate at Completion (EAC)', evmRollup.eac !== null ? formatNaira(evmRollup.eac) : 'N/A'],
      ['Variance at Completion (VAC)', evmRollup.vac !== null ? formatNaira(evmRollup.vac) : 'N/A']
    ];
    doc.fontSize(10).fillColor('#000');
    rows.forEach(([label, value]) => {
      doc.text(`${label}:`, { continued: true, width: 300 });
      doc.text(`  ${value}`);
    });
    doc.moveDown();

    doc.fontSize(14).fillColor('#0B2545').text('Environmental Sustainability');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#000')
      .text(`Carbon Footprint: ${latestSustainability ? latestSustainability.carbon_footprint_tco2e : 0} tCO2e`)
      .text(`Waste Diversion Rate: ${latestSustainability ? latestSustainability.waste_diversion_rate : 0}%`);
    doc.moveDown(0.3);
    const badgeColors = { GREEN: '#2E7D32', YELLOW: '#F9A825', RED: '#C62828' };
    doc.fontSize(12).fillColor(badgeColors[sustainabilityScore.badge])
      .text(`Sustainability Score: ${sustainabilityScore.badge} - ${sustainabilityScore.label}`, { underline: true });

    doc.moveDown(2);
    doc.fontSize(8).fillColor('#888').text(`Generated by GreenPM on ${new Date().toISOString().slice(0, 10)}`, { align: 'right' });

    doc.end();
    logReport(project.id, req.user ? req.user.id : null, 'pdf', fileName, evmRollup);
    logger.info(`PDF report generated for project ${project.id}: ${fileName}`);
  } catch (err) {
    next(err);
  }
}

module.exports = { generateDocx, generatePdf };
