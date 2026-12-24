export function triggerDownload(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getMimeForLanguage(lang: string): string {
  switch (lang) {
    case 'json':
      return 'application/json;charset=utf-8';
    case 'csv':
      return 'text/csv;charset=utf-8';
    case 'html':
      return 'text/html;charset=utf-8';
    case 'markdown':
      return 'text/markdown;charset=utf-8';
    case 'sql':
    case 'python':
    default:
      return 'text/plain;charset=utf-8';
  }
}
