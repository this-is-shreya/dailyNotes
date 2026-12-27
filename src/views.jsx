import React, { useState } from 'react';
import { text, day, now, uid, matches, short, search } from './util';
import { Pencil, Trash2 } from 'lucide-react';
import { Dropdown, Chips } from './ui';

export function Notes({ notes, isNotebook, open, create }) {
  const [mode, setMode] = useState('cards');
  const [f, setF] = useState({ title: '', date: '', category: '' });
  const all = notes.filter(n => n.is_notebook === isNotebook).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const list = all.filter(n => n.title.toLowerCase().includes(f.title.toLowerCase()) && (!f.date || day(n.created_at) === f.date) && (!f.category || n.categories.includes(f.category)));
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <>
    <div className="bar">
      <h1>{isNotebook ? 'Notebook' : 'Daily notes'}</h1>
      <button className="primary" onClick={() => create({ is_notebook: isNotebook })}>New note</button>
      <input placeholder="Filter by title" value={f.title} onChange={set('title')} />
      <input type="date" value={f.date} onChange={set('date')} />
      <Dropdown value={f.category} placeholder="All categories" options={[...new Set(all.flatMap(n => n.categories))]} onChange={category => setF({ ...f, category })} />
      <button onClick={() => setMode(mode === 'cards' ? 'alt' : 'cards')}>{mode !== 'cards' ? 'View as cards' : isNotebook ? 'View as table' : 'Scrollable view'}</button>
    </div>
    {!list.length && <p>No notes here. Create one with “New note”.</p>}
    {mode === 'cards' ? <div className="cards">{list.map(n => <article key={n.id} onClick={() => open(n.id)}><h3>{n.title}</h3><p>{text(n.body).slice(0, 140)}</p><small>{day(n.created_at)}</small> <Chips list={n.categories} /></article>)}</div>
    : isNotebook ? <table><thead><tr><th>Title</th><th>Category</th><th>Created</th></tr></thead><tbody>{list.map(n => <tr key={n.id} onClick={() => open(n.id)}><td>{n.title}</td><td><Chips list={n.categories} /></td><td>{day(n.created_at)}</td></tr>)}</tbody></table>
    : list.map(n => <section key={n.id} className="page entry"><h2 onClick={() => open(n.id)}>{n.title}</h2><small>{day(n.created_at)}</small> <Chips list={n.categories} /><div dangerouslySetInnerHTML={{ __html: n.body }} /></section>)}
  </>;
}

const STATUS = ['todo', 'in progress', 'done'];
export function Todos({ todos, add, update, remove, show }) {
  const [board, setBoard] = useState(true);
  const [title, setTitle] = useState('');
  const [q, setQ] = useState('');
  const found = q.trim() ? search(todos.map(t => ({ ...t, body: t.description })), q).map(t => t.id) : null;
  const list = found ? todos.filter(t => found.includes(t.id)) : todos;
  const status = t => <span onClick={e => e.stopPropagation()}><Dropdown status value={t.status} options={STATUS} onChange={s => update(t.id, { status: s })} /></span>;
  const actions = t => <span className="actions" onClick={e => e.stopPropagation()}><button title="Edit" aria-label="Edit" onClick={() => show(t.id, true)}><Pencil /></button><button className="danger" title="Delete" aria-label="Delete" onClick={() => remove(t.id)}><Trash2 /></button></span>;
  return <>
    <div className="bar"><h1>To-do</h1><input placeholder="Search tasks" value={q} onChange={e => setQ(e.target.value)} />
      <input placeholder="Add a task, press Enter" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && title.trim()) { add(title.trim()); setTitle(''); } }} />
      <button onClick={() => setBoard(!board)}>{board ? 'View as table' : 'View as board'}</button></div>
    {board ? <div className="board">{STATUS.map(s => <div key={s} className="col" onDragOver={e => e.preventDefault()} onDrop={e => update(e.dataTransfer.getData('id'), { status: s })}>
      <h3 data-s={s}>{s}</h3>{list.filter(t => t.status === s).map(t => <article key={t.id} draggable onDragStart={e => e.dataTransfer.setData('id', t.id)} onClick={() => show(t.id)}><b>{t.title}</b><p className="clip">{short(t.description)}</p>{actions(t)}</article>)}</div>)}</div>
    : <table><thead><tr><th>Title</th><th>Description</th><th>Status</th><th>Created</th><th>Updated</th><th /></tr></thead><tbody>{list.map(t => <tr key={t.id} onClick={() => show(t.id)}><td>{t.title}</td><td><div className="clip">{short(t.description)}</div></td><td>{status(t)}</td><td>{day(t.created_at)}</td><td>{day(t.updated_at)}</td><td>{actions(t)}</td></tr>)}</tbody></table>}
  </>;
}

export function Graph({ notes, root, open }) {
  const depth = { [root]: 0 }, queue = [root], edges = [];
  for (const id of queue) for (const n of notes) {
    const a = notes.find(x => x.id === id);
    if (a.link_to_other_notes.includes(n.id) || n.link_to_other_notes.includes(id)) {
      if (!(n.id in depth)) { depth[n.id] = depth[id] + 1; queue.push(n.id); }
      edges.push([id, n.id]);
    }
  }
  const pos = {};
  queue.forEach(id => {
    const ring = queue.filter(x => depth[x] === depth[id]), a = 2 * Math.PI * ring.indexOf(id) / ring.length + depth[id];
    pos[id] = [400 + Math.cos(a) * depth[id] * 140, 300 + Math.sin(a) * depth[id] * 110];
  });
  const far = Math.max(2, ...Object.values(depth));
  return <svg className="graph" viewBox={`${400 - far * 160} ${300 - far * 130} ${far * 320} ${far * 260}`}>
    {edges.map(([a, b], i) => <line key={i} x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} />)}
    {queue.map(id => <g key={id} onClick={() => open(id)}><circle cx={pos[id][0]} cy={pos[id][1]} r={id === root ? 16 : 11} /><text x={pos[id][0]} y={pos[id][1] + 32}>{notes.find(n => n.id === id).title}</text></g>)}
  </svg>;
}

export function Quick({ notes, open, save, close }) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const hits = matches(notes, q);
  return <div className="overlay" onClick={close}><div className="quick" onClick={e => e.stopPropagation()} onKeyDown={e => e.key === 'Escape' && close()}>
    <input autoFocus placeholder="Search notes or jot something down" value={q} onChange={e => { setQ(e.target.value); setAll(false); }} onKeyDown={e => {
      if (e.key === 'Enter' && q.trim()) hits[0] && !e.shiftKey ? open(hits[0].n.id) : save(q.trim());
    }} />
    <div className="hits">{(all ? hits : hits.slice(0, 10)).map(({ n, found }) => <button className="hit" key={n.id} onClick={() => open(n.id)}><b>{n.title}</b><em>{n.isTodo ? 'To-do' : n.is_notebook ? 'Notebook' : 'Daily notes'}</em>{found.map(f => <span key={f.kind}><em>{f.kind}:</em> {f.snippet}</span>)}</button>)}</div>
    {!all && hits.length > 10 && <button onClick={() => setAll(true)}>Show all {hits.length} results</button>}
    {q.trim() && <button className="primary" onClick={() => save(q.trim())}>Save in today’s note (Shift+Enter)</button>}
  </div></div>;
}
