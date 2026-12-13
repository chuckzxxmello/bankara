// Same-origin requests only. Add the local browser guard without changing the legacy API contract.
export function apiFetch(input: string, init: RequestInit = {}) {
  if (!input.startsWith('/api/')) throw new Error('Expected same-origin API path');
  const headers = new Headers(init.headers);
  if (import.meta.env.MODE !== 'legacy') headers.set('x-bankara-local','1');
  return fetch(input, {...init, headers, credentials:'same-origin'});
}
