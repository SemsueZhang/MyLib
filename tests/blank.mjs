export function blankPdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 3 /Kids [3 0 R 4 0 R 5 0 R] >>',
    ...Array(3).fill('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 150] /Resources << >> >>'),
  ]
  let s = '%PDF-1.4\n',
    xref = 'xref\n0 6\n0000000000 65535 f \n'
  objects.forEach((obj, i) => {
    xref += String(s.length).padStart(10, '0') + ' 00000 n \n'
    s += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  })
  return s + xref + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + s.length + '\n%%EOF\n'
}
