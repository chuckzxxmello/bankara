import { Search, Select, SelectItem } from '@carbon/react';
import { pageSizes, type useRegisterPagination } from './pagination';
import './table-controls.css';

type Paging = ReturnType<typeof useRegisterPagination>;
export function TableSearch({ id, value, onChange, paging }: { id: string; value: string; onChange: (value: string) => void; paging?: Paging }) {
  return <div className="bankara-table-toolbar">
    <div className="bankara-table-search">
      <Search id={id + '-search'} labelText={'Search ' + id} placeholder="Search records" value={value} onChange={e => onChange(e.target.value)} size="md" />
    </div>
    {paging && <div className="bankara-table-size"><Select id={id + '-page-size'} labelText="Rows per page" value={String(paging.size)} onChange={e => paging.changeSize(Number(e.target.value))}>
      {pageSizes.map(n => <SelectItem key={n} value={String(n)} text={String(n)} />)}</Select></div>}
  </div>;
}
