export function formatVnDateOnly(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value).trim();
  if (!s) return '';

  // Already DD/MM/YYYY or D/M/YYYY (possibly followed by time)
  const vnMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+.*)?$/);
  if (vnMatch) {
    return `${vnMatch[1].padStart(2, '0')}/${vnMatch[2].padStart(2, '0')}/${vnMatch[3]}`;
  }

  // ISO YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss...
  const isoDateOnly = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) {
    return `${isoDateOnly[3]}/${isoDateOnly[2]}/${isoDateOnly[1]}`;
  }

  if (/^\d{4}-\d{2}-\d{2}T/.test(s) || /GMT/i.test(s)) {
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).formatToParts(parsed);
      const day = parts.find((p) => p.type === 'day')?.value || '';
      const month = parts.find((p) => p.type === 'month')?.value || '';
      const year = parts.find((p) => p.type === 'year')?.value || '';
      if (day && month && year) return `${day}/${month}/${year}`;
    }
  }

  // YYYY-MM-DD HH:mm:ss
  const sqlDate = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+\d{2}:\d{2}/);
  if (sqlDate) {
    return `${sqlDate[3]}/${sqlDate[2]}/${sqlDate[1]}`;
  }

  return s;
}
