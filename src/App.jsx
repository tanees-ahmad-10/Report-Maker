import { useEffect, useMemo, useState } from 'react';
import {
  Archive, CalendarDays, FilePlus2, FileText, FolderOpen, Printer,
  Search, Trash2, Download, Menu, X, CheckCircle2, FileDown
} from 'lucide-react';
import { getDocuments, saveDocument, deleteDocument } from './services/database';
import { createPdf, openPdf } from './services/pdfService';

const today = () => new Date().toISOString().slice(0, 10);
const categories = ['General', 'Office', 'Personal', 'Education', 'Business', 'Other'];

function App() {
  const [page, setPage] = useState('create');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [date, setDate] = useState(today());
  const [content, setContent] = useState('');
  const [documents, setDocuments] = useState([]);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    try { setDocuments(await getDocuments()); }
    catch { setNotice('Could not access local document storage. Try a modern browser.'); }
  }

  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(d =>
      [d.name, d.category, d.date, d.content].some(v => String(v || '').toLowerCase().includes(q))
    );
  }, [documents, query]);

  async function generate(save = true) {
    if (!content.trim()) {
      setNotice('Please paste or type some text first.');
      return;
    }
    const docName = name.trim() || `Document ${date}`;
    const blob = createPdf({ name: docName, category, date, content });
    if (save) {
      const record = {
        id: crypto.randomUUID(),
        name: docName,
        category,
        date,
        content,
        blob,
        createdAt: Date.now()
      };
      await saveDocument(record);
      await refresh();
      setNotice('PDF generated and saved to your history.');
    }
    openPdf(blob);
  }

  async function reprint(doc) {
    if (doc.blob) {
      openPdf(doc.blob);
      return;
    }
    openPdf(createPdf(doc));
  }

  async function remove(id) {
    if (!confirm('Delete this saved document record?')) return;
    await deleteDocument(id);
    await refresh();
    setNotice('Document removed.');
  }

  const nav = [
    { id: 'create', label: 'Create PDF', icon: FilePlus2 },
    { id: 'history', label: 'PDF History', icon: Archive }
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><FileDown size={22} /></div>
          <div><strong>Text to PDF</strong><span>Document manager</span></div>
          <button className="icon-button close-menu" onClick={() => setMobileMenu(false)}><X /></button>
        </div>
        <div className="nav-label">WORKSPACE</div>
        {nav.map(item => {
          const Icon = item.icon;
          return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`}
            onClick={() => { setPage(item.id); setMobileMenu(false); }}>
            <Icon size={18} /> {item.label}
          </button>;
        })}
        <div className="sidebar-bottom">
          <div className="offline-note"><span className="online-dot" /> Local storage active</div>
          <p>Your documents stay on this device.</p>
        </div>
      </aside>

      {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileMenu(true)}><Menu /></button>
          <div className="breadcrumb">Workspace <span>/</span> {page === 'create' ? 'Create PDF' : 'PDF History'}</div>
          <div className="top-date"><CalendarDays size={15} /> {new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
        </header>

        <div className="content">
          {notice && <div className="notice"><CheckCircle2 size={17} /> {notice}<button onClick={() => setNotice('')}>×</button></div>}

          {page === 'create' ? (
            <>
              <div className="page-heading">
                <div><div className="eyebrow">DOCUMENT WORKSPACE</div><h1>Create a PDF</h1>
                  <p>Paste your text, organize the record, and generate a print-ready A4 document.</p></div>
                <div className="heading-icon"><FileText size={25} /></div>
              </div>

              <div className="editor-layout">
                <section className="panel editor-panel">
                  <div className="panel-heading"><div><h2>Document details</h2><p>Give your document a name and category.</p></div><span className="step">01</span></div>
                  <label>DOCUMENT NAME</label>
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Monthly report, Application..." />
                  <div className="field-row">
                    <div className="field">
                      <label>CATEGORY</label>
                      <select value={category} onChange={e => setCategory(e.target.value)}>
                        {categories.map(c => <option key={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>DOCUMENT DATE</label>
                      <input type="date" value={date} onChange={e => setDate(e.target.value)} />
                    </div>
                  </div>
                  <div className="panel-heading text-heading"><div><h2>Document text</h2><p>Paste or type the content you want to print.</p></div><span className="step">02</span></div>
                  <textarea value={content} onChange={e => setContent(e.target.value)}
                    placeholder={'Paste your text here...\n\nYour content will be arranged on A4 pages automatically.'} />
                  <div className="editor-footer"><span>{content.length.toLocaleString()} characters</span><button className="text-button" onClick={() => setContent('')}>Clear text</button></div>
                  <div className="action-row">
                    <button className="primary-button" onClick={() => generate(true)}><FileDown size={17} /> Generate & save PDF</button>
                    <button className="secondary-button" onClick={() => generate(false)}><Printer size={17} /> Preview / Print</button>
                  </div>
                </section>

                <aside className="side-column">
                  <div className="panel paper-panel">
                    <div className="panel-heading"><div><h2>Page setup</h2><p>Print layout</p></div><span className="a4-tag">A4</span></div>
                    <div className="paper-wrap"><div className="paper">
                      <div className="paper-meta">{date || today()}<br />{category}</div>
                      <div className="paper-rule" />
                      <div className="paper-title">{name || 'Document title'}</div>
                      <div className="paper-content">{content || 'Your document text will appear here. Paste content in the editor to see a preview.'}</div>
                      <div className="paper-page">Page 1</div>
                    </div></div>
                    <div className="paper-spec"><span><i /> A4 · Portrait</span><span>210 × 297 mm</span></div>
                  </div>
                  <div className="tip-card"><div className="tip-icon"><Archive size={18} /></div><div><strong>Automatic history</strong><p>Generated PDFs are saved on this device so you can find and reprint them later.</p></div></div>
                </aside>
              </div>
            </>
          ) : (
            <>
              <div className="page-heading">
                <div><div className="eyebrow">YOUR DOCUMENTS</div><h1>PDF History</h1>
                  <p>Search, reopen, and print your previously saved documents.</p></div>
                <div className="heading-icon"><Archive size={25} /></div>
              </div>
              <div className="stats-row">
                <div className="stat-card"><span>Total documents</span><strong>{documents.length}</strong><FileText /></div>
                <div className="stat-card"><span>Categories</span><strong>{new Set(documents.map(d => d.category)).size}</strong><FolderOpen /></div>
                <div className="stat-card"><span>Created today</span><strong>{documents.filter(d => d.date === today()).length}</strong><CalendarDays /></div>
              </div>
              <div className="panel history-panel">
                <div className="history-toolbar"><div><h2>Saved documents</h2><p>{filtered.length} record{filtered.length === 1 ? '' : 's'} found</p></div>
                  <div className="search-box"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, category, date..." /></div>
                </div>
                {filtered.length ? <div className="document-list">
                  {filtered.map(doc => <div className="document-row" key={doc.id}>
                    <div className="doc-icon"><FileText size={20} /></div>
                    <div className="doc-info"><strong>{doc.name}</strong><span>{doc.category} <i /> {doc.date}</span></div>
                    <div className="doc-actions"><button className="secondary-button small" onClick={() => reprint(doc)}><Printer size={15} /> Reprint</button>
                      <button className="icon-button delete-button" title="Delete record" onClick={() => remove(doc.id)}><Trash2 size={17} /></button></div>
                  </div>)}
                </div> : <div className="empty-state"><div><FolderOpen size={28} /></div><strong>{query ? 'No matching documents' : 'No documents yet'}</strong><p>{query ? 'Try a different search term.' : 'Your generated PDFs will appear here.'}</p>
                  {!query && <button className="primary-button" onClick={() => setPage('create')}><FilePlus2 size={16} /> Create your first PDF</button>}</div>}
              </div>
            </>
          )}
          <footer>Text-to-PDF Manager <span>·</span> Your documents are stored locally</footer>
        </div>
      </main>
    </div>
  );
}

export default App;
