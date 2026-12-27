import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import Editor from './Editor';
import { Notes, Todos, Graph, Quick } from './views';
import { newNote, now, uid, day, escape, text, items, ding } from './util';
import { CalendarDays, Book, ListTodo, Settings, Search, Pencil, Check, Share2, Trash2 } from 'lucide-react';
import '@fontsource/inter'; import '@fontsource/lora'; import '@fontsource/nunito'; import '@fontsource/jetbrains-mono';
import './styles.css';
import { Dropdown, Chips, Categories } from './ui';

const fontOf = s => `"${s.font || 'Inter'}", system-ui, sans-serif`;
function LinkPicker({ options, pick, placeholder = 'Search a note to link' }) {
  const [q, setQ] = useState('');
  return <span className="picker"><input placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} />
    {q && <span className="menu">{options.filter(n => n.title.toLowerCase().includes(q.toLowerCase())).slice(0, 6).map(n => <button key={n.id} onClick={() => { pick(n.id); setQ(''); }}>{n.title}: {text(n.body).slice(0, 40)}</button>)}</span>}</span>;
}
function QuickWindow() {
  const [s, setS] = useState({ n: 0, db: null });
  useEffect(() => { window.api.onShow(db => setS(p => ({ n: p.n + 1, db }))); }, []);
  if (!s.db) return null;
  return <div className="app floating" data-theme={s.db.settings.theme} style={{ fontFamily: fontOf(s.db.settings) }}>
    <Quick key={s.n} notes={items(s.db.notes, s.db.todos)} open={id => window.api.act({ type: 'open', id })} save={text => window.api.act({ type: 'save', text })} close={() => window.api.act(null)} /></div>;
}

const EMPTY = { notes: [], todos: [], settings: { theme: 'cream', sound: true, shortcut: 'Control+Space' } };

function App() {
  const [db, setDb] = useState(null);
  const [view, setView] = useState('daily');
  const [tabs, setTabs] = useState([]);
  const [active, setActive] = useState(null);
  const [graph, setGraph] = useState(false);
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState(null);
  const [focus, setFocus] = useState(null);
  const [path, setPath] = useState('');
  const [keyError, setKeyError] = useState('');
  const latest = useRef(null);
  const action = useRef(null);
  latest.current = db;

  useEffect(() => {
    window.api.load().then(d => setDb(d ? { ...d, notes: d.notes.map(({ category, ...n }) => ({ ...n, categories: n.categories || (category ? [category] : []), link_to_other_notes: [...new Set(n.link_to_other_notes)] })) } : EMPTY));
    const flush = () => latest.current && window.api.save(latest.current);
    window.addEventListener('beforeunload', flush);
    window.api.path().then(setPath);
    const off = window.api.onAction(a => action.current?.(a));
    return () => { off(); window.removeEventListener('beforeunload', flush); };
  }, []);
  useEffect(() => { if (!db) return; const t = setTimeout(() => window.api.save(db), 300); return () => clearTimeout(t); }, [db]);
  const key = db?.settings.shortcut;
  useEffect(() => { if (key) window.api.shortcut(key).then(ok => setKeyError(ok ? '' : 'That shortcut is unavailable. Choose another.')); }, [key]);
  useEffect(() => { document.querySelector('header .tab.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [active, tabs]);
  if (!db) return null;

  const { notes, todos, settings } = db;
  const patch = (id, p) => setDb(d => ({ ...d, notes: d.notes.map(n => n.id === id ? { ...n, ...p, updated_at: now() } : n) }));
  const setting = p => setDb(d => ({ ...d, settings: { ...d.settings, ...p } }));
  const section = n => n.is_notebook ? 'notebook' : 'daily';
  const open = id => {
    if (todos.some(t => t.id === id)) { setView('todo'); setActive(null); setQuick(false); setModal({ id }); return; }
    const n = notes.find(x => x.id === id);
    if (n) setView(section(n));
    setTabs(t => t.includes(id) ? t : [...t, id]); setActive(id); setEditing(null); setGraph(false); setQuick(false);
  };
  const create = (p, edit = true) => { const n = newNote(p); setDb(d => ({ ...d, notes: [...d.notes, n] })); setView(section(n)); open(n.id); if (edit) setEditing(n.id); };
  const quickSave = s => {
    const html = `<p>${escape(s)}</p>`;
    const today = notes.find(n => !n.is_notebook && day(n.created_at) === day());
    if (today) { patch(today.id, { body: today.body + html }); open(today.id); }
    else create({ body: html }, false);
  };
  action.current = a => a.type === 'open' ? open(a.id) : quickSave(a.text);
  const note = notes.find(n => n.id === active);
  const go = v => { setView(v); setActive(null); setFocus(null); };

  const addTask = e => {
    const title = e.target.value.trim();
    if (e.key !== 'Enter' || !title) return;
    const t = { id: uid(), title, description: '', created_at: now(), updated_at: now(), status: 'todo' };
    setDb(d => ({ ...d, todos: [...d.todos, t] }));
    patch(note.id, { to_do_items: [...note.to_do_items, t.id] });
    e.target.value = '';
  };
  const remove = () => {
    if (!confirm('Delete this note?')) return;
    setDb(d => ({ ...d, notes: d.notes.filter(n => n.id !== note.id).map(n => ({ ...n, link_to_other_notes: n.link_to_other_notes.filter(i => i !== note.id) })) }));
    setTabs(tabs.filter(i => i !== note.id)); setActive(null);
  };

  const linked = note ? notes.filter(n => n.id !== note.id && (note.link_to_other_notes.includes(n.id) || n.link_to_other_notes.includes(note.id))) : [];
  const unlink = id => setDb(d => ({ ...d, notes: d.notes.map(n => n.id === note.id ? { ...n, link_to_other_notes: n.link_to_other_notes.filter(i => i !== id) } : n.id === id ? { ...n, link_to_other_notes: n.link_to_other_notes.filter(i => i !== note.id) } : n) }));
  const setTodos = fn => setDb(d => ({ ...d, todos: fn(d.todos) }));
  const updateTodo = (id, p) => {
    if (settings.sound && p.status === 'done' && todos.find(t => t.id === id)?.status !== 'done') ding();
    setTodos(l => l.map(t => t.id === id ? { ...t, ...p, updated_at: now() } : t));
  };
  const addTodo = title => { const t = { id: uid(), title, description: '', created_at: now(), updated_at: now(), status: 'todo' }; setTodos(l => [...l, t]); setModal({ id: t.id, edit: true }); };
  const removeTodo = id => confirm('Delete this task?') && setDb(d => ({ ...d, todos: d.todos.filter(t => t.id !== id), notes: d.notes.map(n => ({ ...n, to_do_items: n.to_do_items.filter(i => i !== id) })) }));
  const link = (n, id, on) => patch(n.id, { to_do_items: on ? [...new Set([...n.to_do_items, id])] : n.to_do_items.filter(i => i !== id) });
  const task = todos.find(t => t.id === modal?.id);
  let main;
  if (note && graph) main = <><button onClick={() => setGraph(false)}>Back to note</button><Graph notes={notes} root={note.id} open={open} /></>;
  else if (note) {
    const edit = editing === note.id;
    main = <div key={note.id}>
      <div className="bar">
        {edit ? <input className="title" value={note.title} onChange={e => patch(note.id, { title: e.target.value })} /> : <h1>{note.title}</h1>}
        <button className="primary" onClick={() => setEditing(edit ? null : note.id)}>{edit ? <Check /> : <Pencil />}{edit ? 'Done' : 'Edit'}</button>
        <button onClick={() => setGraph(true)}><Share2 />Graph</button>
        <button className="danger" onClick={remove}><Trash2 />Delete</button>
      </div>
      <div className="bar">
        {edit ? <><Categories value={note.categories} all={[...new Set(notes.flatMap(n => n.categories))]} onChange={categories => patch(note.id, { categories })} />
          <LinkPicker options={notes.filter(n => n.id !== note.id && !linked.includes(n))} pick={id => patch(note.id, { link_to_other_notes: [...new Set([...note.link_to_other_notes, id])] })} />
          {linked.map(n => <span className="tab" key={n.id}><button onClick={() => open(n.id)}>{n.title}</button><button className="x" title="Unlink" onClick={() => unlink(n.id)}>×</button></span>)}</> : <Chips list={note.categories} />}
      </div>
      {edit ? <Editor body={note.body} onChange={body => patch(note.id, { body })} /> : <div className="page" dangerouslySetInnerHTML={{ __html: note.body }} />}
      {!edit && <><h3>Linked notes</h3>{linked.length ? <ul>{linked.map(n => <li key={n.id}><a href="#" onClick={e => { e.preventDefault(); open(n.id); }}>{n.title}</a> {text(n.body).slice(0, 60)}</li>)}</ul> : <p>No notes linked. Click Edit to link one.</p>}</>}
      <h3>To-do items</h3>
      <ul>{todos.filter(t => note.to_do_items.includes(t.id)).map(t => <li key={t.id}><a href="#" onClick={e => { e.preventDefault(); setModal({ id: t.id }); }}>{t.title}</a> <span className="status" data-s={t.status}>{t.status}</span>{edit && <button className="plain" title="Unlink" onClick={() => link(note, t.id, false)}>×</button>}</li>)}</ul>
      <div className="bar"><input placeholder="Add a task, press Enter" onKeyDown={addTask} />
        <LinkPicker placeholder="Link an existing task" options={todos.filter(t => !note.to_do_items.includes(t.id)).map(t => ({ ...t, body: t.description }))} pick={id => link(note, id, true)} /></div>
    </div>;
  }
  else if (view === 'todo') main = <Todos todos={todos} add={addTodo} update={updateTodo} remove={removeTodo} show={(id, edit) => setModal({ id, edit })} />;
  else if (view === 'settings') main = <><h1>Settings</h1>
    <p>Font <Dropdown value={settings.font || 'Inter'} options={['Inter', 'Lora', 'Nunito', 'JetBrains Mono']} onChange={font => setting({ font })} /> </p>
    <p>Your notes are stored in <code>{path}</code> <button onClick={() => window.api.reveal()}>Show in folder</button></p>
    <p>Theme <Dropdown value={settings.theme} options={['light', 'dark', 'cream', 'sage', 'ocean']} onChange={theme => setting({ theme })} /></p>
    <p><label><input type="checkbox" checked={settings.sound} onChange={e => setting({ sound: e.target.checked })} /> Play sound when a task moves to done</label></p>
    <p>Search shortcut <input readOnly value={settings.shortcut} onKeyDown={e => {
      e.preventDefault();
      const k = e.code.replace(/^(Key|Digit)/, '');
      const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
      if (mods.length && /^([A-Z0-9]|Space|F\d+)$/.test(k)) setting({ shortcut: [...mods, k].join('+') });
    }} /> Click the box and press the new keys.</p><p role="alert">{keyError}</p></>;
  else main = <Notes key={view} notes={notes} isNotebook={view === 'notebook'} open={open} create={create} />;

  return <div className="app" data-theme={settings.theme} style={{ fontFamily: fontOf(settings) }}>
    <nav><button onClick={() => setQuick(true)}><Search />Search</button>
      {[['daily', 'Daily notes', CalendarDays], ['notebook', 'Notebook', Book], ['todo', 'To-do', ListTodo], ['settings', 'Settings', Settings]].map(([v, l, Icon]) => <button key={v} className={view === v ? 'on' : ''} onClick={() => go(v)}><Icon />{l}</button>)}</nav>
    <div className="content">
      <header className="tabs" onWheel={e => { e.currentTarget.scrollLeft += e.deltaY; }}>{tabs.map(id => <span key={id} className={id === active ? 'tab on' : 'tab'}><button onClick={() => open(id)}>{notes.find(n => n.id === id)?.title || 'Untitled'}</button><button className="x" title="Close tab" onClick={() => { setTabs(tabs.filter(i => i !== id)); if (id === active) setActive(null); }}>×</button></span>)}</header>
      <main>{main}</main>
    </div>
    {task && <div className="overlay" onKeyDown={e => e.key === 'Escape' && setModal(null)}><div className="quick modal">
      {modal.edit ? <input className="title" autoFocus aria-label="Title" value={task.title} onChange={e => updateTodo(task.id, { title: e.target.value })} /> : <h2>{task.title}</h2>}
      <div><Dropdown status value={task.status} options={['todo', 'in progress', 'done']} onChange={status => updateTodo(task.id, { status })} /></div>
      {modal.edit ? <Editor key={task.id} body={task.description} onChange={description => updateTodo(task.id, { description })} /> : <div className="page" dangerouslySetInnerHTML={{ __html: task.description || '<p>No description yet.</p>' }} />}
      <h4>Linked notes</h4>
      <div className="bar">{notes.filter(n => n.to_do_items.includes(task.id)).map(n => <span className="tab" key={n.id}><button onClick={() => { setModal(null); open(n.id); }}>{n.title}</button><button className="x" title="Unlink" onClick={() => link(n, task.id, false)}>×</button></span>)}
        <LinkPicker options={notes.filter(n => !n.to_do_items.includes(task.id))} pick={id => link(notes.find(n => n.id === id), task.id, true)} /></div>
      <div className="bar"><button className="primary" onClick={() => setModal({ id: task.id, edit: !modal.edit })}>{modal.edit ? 'Done' : 'Edit'}</button><button autoFocus={!modal.edit} onClick={() => setModal(null)}>Close</button></div>
    </div></div>}
    {quick && <Quick notes={items(notes, todos)} open={open} save={quickSave} close={() => setQuick(false)} />}
  </div>;
}
createRoot(document.getElementById('root')).render(location.hash === '#quick' ? <QuickWindow /> : <App />);
