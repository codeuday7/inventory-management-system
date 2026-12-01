/**
 * utils/exportHelper.js
 *
 * Reusable CSV (with formula-injection protection) and PDFKit table report helpers.
 */

const PDFDocument = require('pdfkit');

/**
 * Escape a single CSV cell:
 *   1. Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) by prefixing "'".
 *   2. Quote cells containing commas, quotes, or newlines.
 *
 * @param {*} value
 * @returns {string}
 */
const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Formula-injection protection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Convert column headers and 2D row array into a UTF-8 CSV string.
 *
 * @param {string[]} headers
 * @param {Array<Array<*>>} rows
 * @returns {string}
 */
const toCsv = (headers, rows) => {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
};

/**
 * Format a Date into a clean human-readable timestamp (e.g. "Nov 30, 2026, 7:20 PM").
 */
const formatReadableTimestamp = (date = new Date()) =>
  date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

/**
 * Stream a clean landscape PDF table report directly to an Express response
 * with dynamic row heights so multi-line cell values never clip.
 *
 * @param {object} res
 * @param {object} opts
 * @param {string} opts.title
 * @param {string} [opts.filterSummary]
 * @param {Array<{ label: string, width: number, align?: 'left'|'right', padLeft?: number, padRight?: number }>} opts.columns
 * @param {Array<Array<*>>} opts.rows
 * @param {string} opts.filename
 */
const streamPdfReport = (res, { title, filterSummary, columns, rows, filename }) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: 36,
    bufferPages: true,
  });

  doc.pipe(res);

  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const startX = doc.page.margins.left;

  const drawReportHeader = () => {
    doc.fontSize(15).font('Helvetica-Bold').fillColor('#0F172A').text(title, startX, 32);
    doc
      .fontSize(8.5)
      .font('Helvetica')
      .fillColor('#475569')
      .text(`Generated: ${formatReadableTimestamp()}`, startX, 52);

    if (filterSummary) {
      doc.text(`Filters: ${filterSummary}`, startX, 64, { width: pageWidth });
    }
  };

  const drawTableHeader = (y) => {
    doc.rect(startX, y, pageWidth, 22).fill('#0F172A');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#F8FAFC');
    let x = startX;
    columns.forEach((col) => {
      const padLeft = col.padLeft ?? 6;
      const padRight = col.padRight ?? 6;
      doc.text(col.label, x + padLeft, y + 7, {
        width: col.width - padLeft - padRight,
        align: col.align || 'left',
        lineBreak: false,
      });
      x += col.width;
    });
    return y + 24;
  };

  drawReportHeader();
  let y = filterSummary ? 84 : 70;
  y = drawTableHeader(y);

  if (rows.length === 0) {
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#64748B')
      .text('No matching records found.', startX, y + 10);
  } else {
    rows.forEach((row, idx) => {
      doc.font('Helvetica').fontSize(8);

      // Measure wrapped height of every cell in this row
      let maxCellHeight = 0;
      columns.forEach((col, colIdx) => {
        const padLeft = col.padLeft ?? 6;
        const padRight = col.padRight ?? 6;
        const val = row[colIdx] === null || row[colIdx] === undefined ? '-' : String(row[colIdx]);
        const cellH = doc.heightOfString(val, {
          width: col.width - padLeft - padRight,
          align: col.align || 'left',
        });
        if (cellH > maxCellHeight) maxCellHeight = cellH;
      });

      const rowHeight = Math.max(24, Math.ceil(maxCellHeight) + 10);

      // Page break if row won't fit cleanly
      if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = drawTableHeader(doc.page.margins.top);
      }

      if (idx % 2 === 1) {
        doc.rect(startX, y, pageWidth, rowHeight).fill('#F1F5F9');
      }

      doc.font('Helvetica').fontSize(8).fillColor('#1E293B');
      let x = startX;
      columns.forEach((col, colIdx) => {
        const padLeft = col.padLeft ?? 6;
        const padRight = col.padRight ?? 6;
        const val = row[colIdx] === null || row[colIdx] === undefined ? '-' : String(row[colIdx]);
        doc.text(val, x + padLeft, y + 6, {
          width: col.width - padLeft - padRight,
          align: col.align || 'left',
        });
        x += col.width;
      });

      y += rowHeight;
    });
  }

  doc.end();
};

module.exports = {
  toCsv,
  streamPdfReport,
};
