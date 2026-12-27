export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const day = t => new Date(t || Date.now()).toLocaleDateString('en-CA');
export const text = html => new DOMParser().parseFromString((html || '').replace(/</g, ' <'), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
export const newNote = (p = {}) => ({ id: uid(), created_at: now(), updated_at: now(), title: day(), body: '', link_to_other_notes: [], to_do_items: [], categories: [], is_notebook: false, ...p });
export const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const pairs = w => Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2));
const close = (a, b) => { const x = pairs(a), y = pairs(b); return x.length && y.length ? 2 * x.filter(p => y.includes(p)).length / (x.length + y.length) : 0; };
export function search(notes, q) {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return notes.map(n => {
    const fields = [[n.title, 5], [(n.categories || []).join(' '), 3], [text(n.body), 1]].map(([s, w]) => [s.toLowerCase(), w]);
    let score = 0;
    for (const t of tokens) for (const [s, w] of fields)
      score += s.includes(t) ? w : s.split(/\W+/).some(word => close(t, word) > 0.6) ? w / 2 : 0;
    return [score, n];
  }).filter(r => r[0] > 0).sort((a, b) => b[0] - a[0]).map(r => r[1]);
}
export function matches(notes, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return search(notes, q).map(n => {
    const body = text(n.body);
    const found = [['title', n.title], ['category', (n.categories || []).join(', ')], ['body', body]].flatMap(([kind, value]) => {
      const i = words.map(w => value.toLowerCase().indexOf(w)).find(i => i >= 0);
      return i === undefined ? [] : [{ kind, snippet: (i > 30 ? '…' : '') + value.slice(Math.max(0, i - 30), i + 60) }];
    });
    return { n, found: found.length ? found : [{ kind: 'similar words', snippet: body.slice(0, 80) || n.title }] };
  });
}
export const items = (notes, todos) => [...notes, ...todos.map(t => ({ ...t, body: t.description, categories: [], isTodo: true }))];
export const short = (html, n = 80) => { const s = text(html); return s.length > n ? s.slice(0, n) + '…' : s; };
export function ding() {
  const c = new AudioContext();
  const now = c.currentTime;

  // Gentle ascending notes (C5 → E5 → G5)
  const notes = [
    { freq: 523.25, start: 0, duration: 0.35 },
    { freq: 659.25, start: 0.13, duration: 0.4 },
    { freq: 783.99, start: 0.26, duration: 0.65 }
  ];

  notes.forEach(({ freq, start, duration }) => {
    const osc = c.createOscillator();
    const gain = c.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);

    gain.gain.setValueAtTime(0, now + start);
    gain.gain.linearRampToValueAtTime(0.09, now + start + 0.025);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + start + duration
    );

    osc.connect(gain);
    gain.connect(c.destination);

    osc.start(now + start);
    osc.stop(now + start + duration);
  });

  setTimeout(() => c.close(), 1500);
}
