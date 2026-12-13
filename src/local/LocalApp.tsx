import { useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Tile, TextInput, Select, SelectItem, InlineNotification, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Stack } from '@carbon/react';
import { useReactTable, getCoreRowModel, flexRender, type ColumnDef } from '@tanstack/react-table';
import { request, currencies, money, parseAmount, type Currency, type Account, type Entry, type Summary, type EntryKind, type AccountKind } from './api';
import './local.css';

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const accountKinds: AccountKind[] = ['bank','digital_bank','wallet','cash','savings','investment','other'];
const today = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
};
function CurrencySelect({ id, value, onChange }: {id:string; value:Currency; onChange:(c:Currency)=>void}) {
  return <Select id={id} labelText="Currency" value={value} onChange={e=>onChange(e.target.value as Currency)}>
    {currencies.map(c=><SelectItem key={c} value={c} text={c}/>)}
  </Select>;
}
function ErrorNotice({error}:{error:unknown}) {
  return error ? <InlineNotification kind="error" title="Unable to complete request" subtitle={error instanceof Error?error.message:typeof error==='string'?error:'Unknown error'} hideCloseButton /> : null;
}
function Accounts({ accounts }: {accounts:Account[]}) {
  const qc=useQueryClient();
  const [name,setName]=useState(''), [institution,setInstitution]=useState(''), [kind,setKind]=useState<AccountKind>('bank'), [currency,setCurrency]=useState<Currency>('PHP'), [opening,setOpening]=useState('0');
  const [error,setError]=useState('');
  const mutation=useMutation({
    mutationFn:(body:object)=>request<Account>('accounts',body),
    onSuccess:()=>{setName('');setInstitution('');setOpening('0');void qc.invalidateQueries({queryKey:['accounts']});void qc.invalidateQueries({queryKey:['summary']});}
  });
  function save(e:FormEvent) {
    e.preventDefault();setError('');mutation.reset();
    try {mutation.mutate({name,institution,kind,currency,openingMinor:parseAmount(opening,currency)});}
    catch(err){setError((err as Error).message);}
  }
  return <>
    <Tile><h2>Account register</h2><p>Record where money is held. Balances are calculated from your journal, not externally verified.</p>
      <div className="local-table"><Table><TableHead><TableRow>{['Account','Institution','Type','Currency','Opening balance','Recorded balance'].map(h=><TableHeader key={h}>{h}</TableHeader>)}</TableRow></TableHead>
      <TableBody>{accounts.map(a=><TableRow key={a.id}><TableCell>{a.name}</TableCell><TableCell>{a.institution||'—'}</TableCell><TableCell>{a.kind}</TableCell><TableCell>{a.currency}</TableCell><TableCell>{money(a.openingMinor,a.currency)}</TableCell><TableCell>{money(a.balanceMinor,a.currency)}</TableCell></TableRow>)}</TableBody></Table></div>
      {!accounts.length&&<p>No accounts recorded.</p>}
    </Tile>
    <Tile><h2>Add account</h2><form onSubmit={save}><Stack gap={5}>
      <TextInput id="account-name" labelText="Account name" value={name} required onChange={e=>setName(e.target.value)}/>
      <TextInput id="institution" labelText="Institution (optional)" value={institution} onChange={e=>setInstitution(e.target.value)}/>
      <Select id="account-kind" labelText="Account type" value={kind} onChange={e=>setKind(e.target.value as AccountKind)}>{accountKinds.map(k=><SelectItem key={k} value={k} text={k.replace('_',' ')}/>)}</Select>
      <CurrencySelect id="account-currency" value={currency} onChange={c=>{setCurrency(c);setOpening('0');}}/>
      <TextInput id="opening" labelText="Opening balance (in selected currency)" value={opening} required onChange={e=>setOpening(e.target.value)}/>
      <ErrorNotice error={error||mutation.error}/><Button type="submit" disabled={mutation.isPending}>Create account</Button>
    </Stack></form></Tile>
  </>;
}
function Journal({accounts,entries}:{accounts:Account[];entries:Entry[]}) {
  const qc=useQueryClient();
  const [kind,setKind]=useState<EntryKind>('income'), [currency,setCurrency]=useState<Currency>('PHP'), [source,setSource]=useState(''), [destination,setDestination]=useState(''), [amount,setAmount]=useState(''), [category,setCategory]=useState(''), [description,setDescription]=useState(''), [reference,setReference]=useState(''), [date,setDate]=useState(today), [error,setError]=useState('');
  const mutation=useMutation({mutationFn:(body:object)=>request<Entry>('journal',body),onSuccess:()=>{setAmount('');setDescription('');setReference('');for(const k of ['journal','accounts','summary'])void qc.invalidateQueries({queryKey:[k]});}});
  function save(e:FormEvent){
    e.preventDefault();setError('');mutation.reset();
    try {const amountMinor=parseAmount(amount,currency);if(amountMinor<=0)throw new Error('Amount must be positive.');
      mutation.mutate({kind,currency,amountMinor,sourceId:kind==='income'?null:source,destinationId:kind==='expense'?null:destination,category,description,reference,occurredOn:date});}
    catch(err){setError((err as Error).message);}
  }
  const options=accounts.filter(a=>a.currency===currency);
  const name=(id:string|null)=>accounts.find(a=>a.id===id)?.name||'—';
  const columns:ColumnDef<Entry>[]=[
    {accessorKey:'occurredOn',header:'Date'},{accessorKey:'kind',header:'Type'},{accessorKey:'category',header:'Category'},
    {accessorKey:'description',header:'Description'},{id:'source',header:'From',cell:info=>name(info.row.original.sourceId)},
    {id:'destination',header:'To',cell:info=>name(info.row.original.destinationId)},
    {id:'amount',header:'Amount',cell:info=>money(info.row.original.amountMinor,info.row.original.currency)},
    {accessorKey:'reference',header:'Reference'}
  ];
  const table=useReactTable({data:entries,columns,getCoreRowModel:getCoreRowModel()});
  return <>
    <Tile><h2>Transaction journal</h2><p>Record completed movements. Internal transfers do not count as income or expenses. Entries are recorded, not reconciled.</p>
      <div className="local-table"><Table><TableHead>{table.getHeaderGroups().map(g=><TableRow key={g.id}>{g.headers.map(h=><TableHeader key={h.id}>{flexRender(h.column.columnDef.header,h.getContext())}</TableHeader>)}</TableRow>)}</TableHead>
      <TableBody>{table.getRowModel().rows.map(r=><TableRow key={r.id}>{r.getVisibleCells().map(c=><TableCell key={c.id}>{flexRender(c.column.columnDef.cell,c.getContext())}</TableCell>)}</TableRow>)}</TableBody></Table></div>
      {!entries.length&&<p>No transactions recorded.</p>}
    </Tile>
    <Tile><h2>Record a transaction</h2><form onSubmit={save}><Stack gap={5}>
      <Select id="entry-kind" labelText="Transaction type" value={kind} onChange={e=>{setKind(e.target.value as EntryKind);setSource('');setDestination('');}}>
        <SelectItem value="income" text="Income received"/><SelectItem value="expense" text="Expense paid"/><SelectItem value="transfer" text="Internal transfer already made"/>
      </Select>
      <CurrencySelect id="entry-currency" value={currency} onChange={c=>{setCurrency(c);setSource('');setDestination('');setAmount('');}}/>
      {kind!=='income'&&<Select id="source-account" labelText="Source account" required value={source} onChange={e=>setSource(e.target.value)}><SelectItem value="" text="Select account"/>{options.map(a=><SelectItem key={a.id} value={a.id} text={a.name}/>)}</Select>}
      {kind!=='expense'&&<Select id="destination-account" labelText="Destination account" required value={destination} onChange={e=>setDestination(e.target.value)}><SelectItem value="" text="Select account"/>{options.map(a=><SelectItem key={a.id} value={a.id} text={a.name}/>)}</Select>}
      <TextInput id="entry-date" type="date" labelText="Transaction date" value={date} required onChange={e=>setDate(e.target.value)}/>
      <TextInput id="entry-amount" labelText="Amount (in selected currency)" value={amount} required onChange={e=>setAmount(e.target.value)}/>
      <TextInput id="entry-category" labelText="Category" value={category} required onChange={e=>setCategory(e.target.value)}/>
      <TextInput id="entry-description" labelText="Description" value={description} required onChange={e=>setDescription(e.target.value)}/>
      <TextInput id="entry-reference" labelText="Reference (optional)" value={reference} onChange={e=>setReference(e.target.value)}/>
      <ErrorNotice error={error||mutation.error}/><Button type="submit" disabled={mutation.isPending||!options.length}>Record movement</Button>
    </Stack></form></Tile>
  </>;
}
function Workstation(){
  const [page,setPage]=useState<'overview'|'accounts'|'journal'>('overview');
  const accounts=useQuery({queryKey:['accounts'],queryFn:()=>request<Account[]>('accounts')});
  const journal=useQuery({queryKey:['journal'],queryFn:()=>request<Entry[]>('journal')});
  const summary=useQuery({queryKey:['summary'],queryFn:()=>request<Summary[]>('summary')});
  return <div className="local-shell">
    <header className="local-header"><img src="/bankara_logo.png" alt="" width="32" height="32"/><strong>BANKARA</strong><span>Personal financial workstation</span></header>
    <nav className="local-nav" aria-label="Financial registers">
      {(['overview','accounts','journal'] as const).map(key=><Button key={key} kind={page===key?'primary':'ghost'} onClick={()=>setPage(key)} aria-current={page===key?'page':undefined}>{key==='overview'?'Overview':key==='accounts'?'Accounts':'Journal'}</Button>)}
    </nav>
    <main className="local-main"><p className="local-caption">Local mode · Financial foundation · Single user</p>
      <ErrorNotice error={accounts.error||journal.error||summary.error}/>
      {(accounts.isPending||journal.isPending||summary.isPending)?<p>Loading financial records…</p>:
      accounts.isError||journal.isError||summary.isError?<Button onClick={()=>{void accounts.refetch();void journal.refetch();void summary.refetch();}}>Retry</Button>:
      page==='accounts'?<Accounts accounts={accounts.data??[]}/>:page==='journal'?<Journal accounts={accounts.data??[]} entries={journal.data??[]}/>:<Tile><h2>Recorded financial position</h2><p>All recorded dates; balances and cash flow are separated by currency. Not net worth, verified balances or available surplus.</p>
      <div className="local-table"><Table><TableHead><TableRow>{['Currency','Recorded balance','Income received','Expenses paid','Net cash flow'].map(h=><TableHeader key={h}>{h}</TableHeader>)}</TableRow></TableHead><TableBody>{summary.data?.map(s=><TableRow key={s.currency}><TableCell>{s.currency}</TableCell><TableCell>{money(s.balanceMinor,s.currency)}</TableCell><TableCell>{money(s.incomeMinor,s.currency)}</TableCell><TableCell>{money(s.expenseMinor,s.currency)}</TableCell><TableCell>{money(s.netFlowMinor,s.currency)}</TableCell></TableRow>)}</TableBody></Table></div>
      {!summary.data?.length&&<p>No records yet. Start by creating an account with its opening balance.</p>}<Button onClick={()=>setPage('accounts')}>Open account register</Button></Tile>}
    </main>
  </div>;
}
export function LocalApp(){return <QueryClientProvider client={client}><Workstation/></QueryClientProvider>;}
