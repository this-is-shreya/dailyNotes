import React, { useState, useEffect } from 'react';
import { Bold, Italic, Underline as U, Highlighter, Heading1, Heading2, List, ListOrdered, Table as T, ImagePlus, Trash2, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import Row from '@tiptap/extension-table-row';
import Cell from '@tiptap/extension-table-cell';
import Header from '@tiptap/extension-table-header';

import { CellSelection, cellAround } from '@tiptap/pm/tables';
import TextAlign from '@tiptap/extension-text-align';

const Picture = Image.extend({
  addAttributes() { return { ...this.parent?.(), width: { default: null } }; },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('div'), img = document.createElement('img'), grip = document.createElement('span');
      dom.className = 'imgbox'; img.src = node.attrs.src; if (node.attrs.width) img.width = node.attrs.width;
      grip.title = 'Drag to resize';
      grip.onpointerdown = e => {
        e.preventDefault(); grip.setPointerCapture(e.pointerId);
        const x = e.clientX, w = img.offsetWidth;
        grip.onpointermove = m => { img.width = Math.max(60, w + m.clientX - x); };
        grip.onpointerup = () => { grip.onpointermove = null; editor.commands.command(({ tr }) => { tr.setNodeMarkup(getPos(), undefined, { ...node.attrs, width: img.width }); return true; }); };
      };
      dom.append(img, grip);
      return { dom, stopEvent: e => e.target === grip, ignoreMutation: () => true };
    };
  }
});

export default function Editor({ body, onChange }) {
  const [url, setUrl] = useState('');
  const addImages = files => [...files].filter(f => f.type.startsWith('image/')).map(f => {
    const r = new FileReader();
    r.onload = () => ed.chain().focus().setImage({ src: r.result }).run();
    r.readAsDataURL(f);
  }).length > 0;
  const ed = useEditor({
    extensions: [StarterKit, Underline, Highlight, Link.configure({ openOnClick: false }), Picture.configure({ allowBase64: true }), Table, Row, Cell, Header, TextAlign.configure({ types: ['heading', 'paragraph'] })],
    content: body,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      handlePaste: (_, e) => addImages(e.clipboardData.files),
      handleDrop: (_, e) => addImages(e.dataTransfer.files)
    }
  });
  useEffect(() => { if (ed && body !== ed.getHTML()) ed.commands.setContent(body, false); }, [body, ed]);
  if (!ed) return null;
  const c = () => ed.chain().focus();
  const sel = ed.state.selection;
  const inTable = ed.isActive('table') || sel instanceof CellSelection;
  const align = a => {
    if (!(sel instanceof CellSelection)) return c().setTextAlign(a);
    return c().command(({ tr }) => {
      sel.forEachCell((cell, pos) => cell.descendants((node, p) => { if (['paragraph', 'heading'].includes(node.type.name)) tr.setNodeMarkup(pos + 1 + p, undefined, { ...node.attrs, textAlign: a }); }));
      return true;
    });
  };
  const select = kind => {
    const cell = sel.$anchorCell || cellAround(sel.$from);
    if (cell) ed.view.dispatch(ed.state.tr.setSelection(CellSelection[kind](cell)));
    ed.view.focus();
  };
  const number = () => c().command(({ tr, state }) => {
    const { $from } = state.selection, { schema } = state;
    let d = $from.depth;
    while (d > 0 && $from.node(d).type.name !== 'table') d--;
    if (!d) return false;
    const rows = [];
    $from.node(d).forEach((row, offset) => rows.push({ row, pos: $from.start(d) + offset + 1 }));
    const top = rows[0].row.firstChild, header = top.type.name === 'tableHeader', has = top.textContent === '#';
    for (let i = rows.length - 1; i >= 0; i--) {
      const { row, pos } = rows[i];
      const para = schema.nodes.paragraph.create(null, schema.text(header && i === 0 ? '#' : String(header ? i : i + 1)));
      if (has) tr.replaceWith(pos + 1, pos + row.firstChild.nodeSize - 1, para);
      else tr.insert(pos, (header && i === 0 ? schema.nodes.tableHeader : schema.nodes.tableCell).create(null, para));
    }
    return true;
  });
  const tools = [['Bold', Bold, () => c().toggleBold(), 'bold'], ['Italic', Italic, () => c().toggleItalic(), 'italic'], ['Underline', U, () => c().toggleUnderline(), 'underline'], ['Highlight', Highlighter, () => c().toggleHighlight(), 'highlight'],
    ['Heading 1', Heading1, () => c().toggleHeading({ level: 1 })], ['Heading 2', Heading2, () => c().toggleHeading({ level: 2 })], ['Bullet list', List, () => c().toggleBulletList(), 'bulletList'], ['Numbered list', ListOrdered, () => c().toggleOrderedList(), 'orderedList'],
    ['Align left', AlignLeft, () => align('left')], ['Align center', AlignCenter, () => align('center')], ['Align right', AlignRight, () => align('right')],
    ['Insert table', T, () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true })]];
  const table = [['Select row', () => ({ run: () => select('rowSelection') })], ['Select column', () => ({ run: () => select('colSelection') })], ['Number rows', number], ['Add row', () => c().addRowAfter()], ['Add column', () => c().addColumnAfter()], ['Delete row', () => c().deleteRow(), 1], ['Delete column', () => c().deleteColumn(), 1], ['Delete table', () => c().deleteTable(), 1]];
  return <>
    <div className="bar toolbar">
      {tools.map(([label, Icon, cmd, mark]) => <button key={label} title={label} aria-label={label} className={mark && ed.isActive(mark) ? 'on' : ''} onClick={() => cmd().run()}><Icon /></button>)}
      <label className="btn" title="Insert image"><ImagePlus /><input type="file" accept="image/*" hidden onChange={e => { addImages(e.target.files); e.target.value = ''; }} /></label>
      {inTable && table.map(([label, cmd, red]) => <button key={label} className={red ? 'danger' : ''} onClick={() => cmd().run()}>{red && <Trash2 />}{label}</button>)}
      <input placeholder="Paste URL, press Enter" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => {
        if (e.key !== 'Enter' || !url) return;
        if (ed.state.selection.empty) c().insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
        else c().setLink({ href: url }).run();
        setUrl('');
      }} />
    </div>
    <EditorContent editor={ed} className="page" />
  </>;
}
