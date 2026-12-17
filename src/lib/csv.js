import Papa from 'papaparse';

// Rows (first row = headings) to CSV text. The BOM makes Excel read ₹ and Hindi as UTF-8, and escapeFormulae
// stops a cell such as "=SUM(...)" or "-5 is the answer" from running as a formula when the file is opened.
export const toCsv = (rows) => `﻿${Papa.unparse(rows, { newline: '\r\n', escapeFormulae: true })}`;

export function downloadCsv(filename, rows) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
