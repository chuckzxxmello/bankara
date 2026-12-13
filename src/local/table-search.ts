// Search the displayed values without changing the underlying records.
const normalize = (value: unknown) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/(\d),(?=\d)/g, '$1');
export function matchesTableSearch(query: string, fields: readonly unknown[]): boolean {
  const tokens = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = fields.map(normalize).join(' ');
  return tokens.every(token => haystack.includes(token));
}
export function monthSearchLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) return month;
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1));
}
