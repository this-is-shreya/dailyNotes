import React, { useState } from 'react';
export function Dropdown({ value, options, onChange, placeholder, status }) {
  const [open, setOpen] = useState(false);
  return <span className="picker" onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
    <button data-s={status ? value : undefined} onClick={() => setOpen(!open)}>{value || placeholder} ▾</button>
    {open && <span className="menu">{(placeholder ? ['', ...options] : options).map(o => <button key={o} onClick={() => { onChange(o); setOpen(false); }}>{o || placeholder}</button>)}</span>}
  </span>;
}
export const Chips = ({ list = [], remove }) => <span className="chips">{list.map(c => <span className="chip" key={c}>{c}{remove && <button aria-label={'Remove ' + c} onClick={() => remove(c)}>×</button>}</span>)}</span>;
export function Categories({ value, all, onChange }) {
  const [q, setQ] = useState('');
  const add = c => { c = c.trim(); if (c && !value.some(v => v.toLowerCase() === c.toLowerCase())) onChange([...value, c]); setQ(''); };
  const options = all.filter(c => !value.includes(c) && c.toLowerCase().includes(q.toLowerCase()));
  return <><Chips list={value} remove={c => onChange(value.filter(v => v !== c))} />
    <span className="picker focusmenu"><input placeholder="Add category, press Enter" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && add(q)} />
      {options.length > 0 && <span className="menu">{options.map(c => <button key={c} onClick={() => add(c)}>{c}</button>)}</span>}</span></>;
}
