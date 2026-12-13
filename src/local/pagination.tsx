import { useEffect, useState } from 'react';
import { Button } from '@carbon/react';

export const pageSizes = [10, 25, 100] as const;
export function pageBounds(count: number, page: number, size: number) {
  const pages = Math.max(1, Math.ceil(count / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return { pages, current, start, end: Math.min(start + size, count) };
}
export function useRegisterPagination(count: number) {
  const [size, setSize] = useState<number>(10), [page, setPage] = useState(1);
  const bounds = pageBounds(count, page, size);
  useEffect(() => { if (page !== bounds.current) setPage(bounds.current); }, [page, bounds.current]);
  return { ...bounds, count, size, setPage, changeSize: (value: number) => {
    if (value !== 10 && value !== 25 && value !== 100) return;
    setSize(value); setPage(1);
  } };
}
export function RegisterPagination({ id, state }: { id: string; state: ReturnType<typeof useRegisterPagination> }) {
  const { count, pages, current, start, end, setPage } = state;
  return <nav className="register-pagination" aria-label={id + ' pagination'}>
    <span className="register-record-count" aria-live="polite">{count ? start + 1 : 0}–{end} of {count}</span>
    <div className="register-page-buttons">
      <Button type="button" kind="ghost" size="sm" aria-label="First page" disabled={current === 1} onClick={() => setPage(1)}>{'<<'}</Button>
      <Button type="button" kind="ghost" size="sm" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}>{'<'}</Button>
      <span aria-current="page" aria-label={'Page ' + current + ' of ' + pages} className="register-page-number">{current}</span>
      <Button type="button" kind="ghost" size="sm" aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}>{'>'}</Button>
      <Button type="button" kind="ghost" size="sm" aria-label="Last page" disabled={current === pages} onClick={() => setPage(pages)}>{'>>'}</Button>
    </div>
  </nav>;
}
