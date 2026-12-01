import { useEffect, useMemo, useState } from 'react';
import {
  Archive, CalendarDays, FilePlus2, FileText, FolderOpen, Printer,
  Search, Trash2, Menu, X, CheckCircle2, FileDown, Plus, UserRound, Minus
} from 'lucide-react';
import { getDocuments, saveDocument, deleteDocument, getEmployees, saveEmployee } from './services/database';
import { createPdf, createPeriodPdf, openPdf } from './services/pdfService';

const today = () => new Date().toISOString().slice(0, 10);
const categories = ['Daily HR Report', 'General', 'Office', 'Operations', 'Sales', 'Other'];
const blankEmployee = () => ({ id: crypto.randomUUID(), name: '', report: '' });

function App() {
  const [page, setPage] = useState('create');
  const [periodType, setPeriodType] = useState('weekly');
  const [periodStart, setPeriodStart] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return d.toISOString().slice(0, 10); });
  const [periodEnd, setPeriodEnd] = useState(today());
  const [mobileMenu, setMobileMenu] = useState(false);
  const [docTitle, setDocTitle] = useState('Daily Work Report');
  const [category, setCategory] = useState('Daily HR Report');
  const [date, setDate] = useState(today());
  const [employees, setEmployees] = useState([blankEmployee()]);
  const [documents, setDocuments] = useState([]);
  const [savedEmployees, setSavedEmployees] = useState([]);
  const [activeEmployeeId, setActiveEmployeeId] = useState(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    try {
      const [savedDocs, people] = await Promise.all([getDocuments(), getEmployees()]);
      setDocuments(savedDocs);
      const knownNames = new Set(people.map(person => person.id));
      const legacyNames = new Map();
      savedDocs.forEach(doc => (doc.employees || []).forEach(employee => {
        const cleanName = String(employee.name || '').trim().replace(/\s+/g, ' ');
        const id = cleanName.toLocaleLowerCase();
        if (cleanName && !knownNames.has(id)) {
          const previous = legacyNames.get(id);
          if (!previous || (doc.createdAt || 0) > previous.lastUsedAt) legacyNames.set(id, { name: cleanName, lastUsedAt: doc.createdAt || 0 });
        }
      }));
      if (legacyNames.size) await Promise.all([...legacyNames.values()].map(person => saveEmployee(person.name, person.lastUsedAt)));
      setSavedEmployees(await getEmployees());
    }
    catch { setNotice('Could not access local document storage. Try a modern browser.'); }
  }
  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(d => {
      const employeeText = (d.employees || []).map(e => `${e.name} ${e.report}`).join(' ');
      const periodText = (d.periodEntries || []).map(person => `${person.name} ${(person.reports || []).map(entry => entry.report).join(' ')}`).join(' ');
      return [d.name, d.category, d.date, d.dateStart, d.dateEnd, d.content, employeeText, periodText]
        .some(v => String(v || '').toLowerCase().includes(q));
    });
  }, [documents, query]);

  function updateEmployee(id, field, value) {
    setEmployees(current => current.map(e => e.id === id ? { ...e, [field]: value } : e));
  }
  function addEmployee() {
    const next = blankEmployee();
    setEmployees(current => [...current, next]);
    setActiveEmployeeId(next.id);
  }
  function chooseSavedEmployee(name) {
    const targetId = activeEmployeeId || employees[0]?.id;
    if (!targetId) return;
    updateEmployee(targetId, 'name', name);
  }
  function removeEmployee(id) {
    setEmployees(current => current.length > 1 ? current.filter(e => e.id !== id) : current);
  }

  async function generate(save = true) {
    const validEmployees = employees.filter(e => e.name.trim() || e.report.trim());
    if (!validEmployees.length || validEmployees.some(e => !e.name.trim() || !e.report.trim())) {
      setNotice('Please enter both a person’s name and work report in each used block.');
      return;
    }
    const record = {
      id: crypto.randomUUID(),
      name: docTitle.trim() || 'Daily Work Report',
      category,
      date,
      employees: validEmployees.map(({ name, report }) => ({ name: name.trim(), report: report.trim() })),
      createdAt: Date.now()
    };
    const blob = createPdf(record);
    if (save) {
      await saveDocument({ ...record, blob });
      await Promise.all(validEmployees.map(e => saveEmployee(e.name)));
      await refresh();
      setNotice('Daily report PDF generated and saved to your history.');
    }
    openPdf(blob, `${record.name.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'daily-report'}.pdf`);
  }

  function reprint(doc) {
    if (doc.blob) openPdf(doc.blob, `${doc.name || 'daily-report'}.pdf`);
    else if (doc.reportType === 'period') openPdf(createPeriodPdf(doc), `${doc.name || 'period-report'}.pdf`);
    else openPdf(createPdf(doc), `${doc.name || 'daily-report'}.pdf`);
  }

  function buildPeriodEntries() {
    const grouped = new Map();
    documents.filter(doc => doc.date >= periodStart && doc.date <= periodEnd).forEach(doc => {
      (doc.employees || []).forEach(employee => {
        const name = String(employee.name || '').trim().replace(/\s+/g, ' ');
        if (!name || !employee.report?.trim()) return;
        const key = name.toLocaleLowerCase();
        if (!grouped.has(key)) grouped.set(key, { name, reports: [] });
        grouped.get(key).reports.push({ date: doc.date, report: employee.report.trim() });
      });
    });
    return [...grouped.values()].map(person => ({ ...person, reports: person.reports.sort((a, b) => a.date.localeCompare(b.date)) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function generatePeriodReport() {
    if (!periodStart || !periodEnd || periodStart > periodEnd) { setNotice('Please select a valid start and end date.'); return; }
    const periodEntries = buildPeriodEntries();
    if (!periodEntries.length) { setNotice('No saved employee reports were found in this date range.'); return; }
    const label = periodType === 'weekly' ? 'Weekly' : 'Monthly';
    const record = { id: crypto.randomUUID(), name: `${label} Employee Work Report`, category: `${label} HR Report`, date: periodEnd, dateStart: periodStart, dateEnd: periodEnd, reportType: 'period', periodEntries, createdAt: Date.now() };
    const blob = createPeriodPdf(record);
    await saveDocument({ ...record, blob });
    await refresh();
    setNotice(`${label} report generated and saved to your history.`);
    openPdf(blob, `${label.toLowerCase()}-employee-report.pdf`);
  }
  async function remove(id) {
    if (!confirm('Delete this saved report?')) return;
    await deleteDocument(id);
    await refresh();
    setNotice('Report removed.');
  }

  const nav = [
    { id: 'create', label: 'Create Daily Report', icon: FilePlus2 },
    { id: 'period', label: 'Weekly / Monthly', icon: CalendarDays },
    { id: 'history', label: 'Report History', icon: Archive }
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><FileDown size={22} /></div>
          <div><strong>Daily Report</strong><span>HR report manager</span></div>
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
          <p>Reports are saved on this device.</p>
        </div>
      </aside>
      {mobileMenu && <div className="scrim" onClick={() => setMobileMenu(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileMenu(true)}><Menu /></button>
          <div className="breadcrumb">HR Workspace <span>/</span> {page === 'create' ? 'Create Daily Report' : page === 'period' ? 'Weekly / Monthly Reports' : 'Report History'}</div>
          <div className="top-date"><CalendarDays size={15} /> {new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
        </header>
        <div className="content">
          {notice && <div className="notice"><CheckCircle2 size={17} /> {notice}<button onClick={() => setNotice('')}>×</button></div>}
          {page === 'create' ? <>
            <div className="page-heading">
              <div><div className="eyebrow">HUMAN RESOURCES</div><h1>Create daily work report</h1>
                <p>Add each person’s daily update. All employee blocks will be combined into one CEO-ready PDF.</p></div>
              <div className="heading-icon"><FileText size={25} /></div>
            </div>
            <div className="editor-layout">
              <section className="panel editor-panel">
                <div className="panel-heading"><div><h2>Report details</h2><p>Set the report title, date and category.</p></div><span className="step">01</span></div>
                <label>DOCUMENT TITLE</label>
                <input value={docTitle} onChange={e => setDocTitle(e.target.value)} placeholder="Daily Work Report" />
                <div className="field-row">
                  <div className="field"><label>CATEGORY</label>
                    <select value={category} onChange={e => setCategory(e.target.value)}>
                      {categories.map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field"><label>REPORT DATE</label>
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} />
                  </div>
                </div>

                <div className="employee-section-heading">
                  <div><div className="panel-heading text-heading"><div><h2>Employee work reports</h2><p>One block per person, in the order shown below.</p></div><span className="step">02</span></div></div>
                  <span className="employee-count">{employees.length} {employees.length === 1 ? 'person' : 'people'}</span>
                </div>

                {savedEmployees.length > 0 && (
                  <div className="recent-employees">
                    <div className="recent-employees-heading">
                      <div><strong>Recently used employees</strong><span>Names are saved when you save a report. Tap one to reuse it.</span></div>
                      <span className="recent-count">{savedEmployees.length} saved</span>
                    </div>
                    <div className="recent-employee-tools">
                      <div className="recent-search"><Search size={14} /><input value={employeeSearch} onChange={e => setEmployeeSearch(e.target.value)} placeholder="Find a saved employee..." /></div>
                      <div className="recent-name-list">
                        {savedEmployees.filter(person => person.name.toLowerCase().includes(employeeSearch.trim().toLowerCase())).slice(0, 10).map(person => (
                          <button type="button" className="recent-name-chip" key={person.id} onClick={() => chooseSavedEmployee(person.name)}><UserRound size={13} /> {person.name}</button>
                        ))}
                        {savedEmployees.filter(person => person.name.toLowerCase().includes(employeeSearch.trim().toLowerCase())).length === 0 && <span className="no-recent-names">No saved names match.</span>}
                      </div>
                    </div>
                  </div>
                )}

                <div className="employee-blocks">
                  {employees.map((employee, index) => (
                    <div className="employee-entry" key={employee.id}>
                      <div className="employee-entry-top">
                        <div className="employee-label"><span>{String(index + 1).padStart(2, '0')}</span><UserRound size={15} /> Employee report</div>
                        <button className="remove-entry" onClick={() => removeEmployee(employee.id)} disabled={employees.length === 1} title="Remove this person"><Minus size={15} /> Remove</button>
                      </div>
                      <label>PERSON'S NAME</label>
                      <input value={employee.name} onFocus={() => setActiveEmployeeId(employee.id)} onChange={e => { setActiveEmployeeId(employee.id); updateEmployee(employee.id, 'name', e.target.value); }} placeholder="Enter employee full name" />
                      <label className="report-label">DAILY WORK REPORT</label>
                      <textarea className="employee-textarea" value={employee.report}
                        onChange={e => updateEmployee(employee.id, 'report', e.target.value)}
                        placeholder={'Write this person’s completed tasks, progress, pending work, or remarks...'} />
                    </div>
                  ))}
                </div>
                <button className="add-employee-button" onClick={addEmployee}><Plus size={17} /> Add another person</button>
                <div className="action-row">
                  <button className="primary-button" onClick={() => generate(true)}><FileDown size={17} /> Generate & save PDF</button>
                  <button className="secondary-button" onClick={() => generate(false)}><Printer size={17} /> Preview / Print</button>
                </div>
              </section>
              <aside className="side-column">
                <div className="panel paper-panel">
                  <div className="panel-heading"><div><h2>PDF structure</h2><p>Preview of the report layout</p></div><span className="a4-tag">A4</span></div>
                  <div className="paper-wrap"><div className="paper report-paper">
                    <div className="paper-date">{date || today()}</div>
                    <div className="paper-report-title">{docTitle || 'Daily Work Report'}</div>
                    <div className="paper-rule" />
                    {employees.slice(0, 3).map((e, i) => <div className="paper-employee" key={e.id}>
                      <div className="paper-person">{e.name || `Person ${i + 1}`}</div>
                      <div className="paper-work">{e.report || 'Employee work report will appear here.'}</div>
                      <div className="paper-rule" />
                    </div>)}
                    {employees.length > 3 && <div className="paper-work">+ {employees.length - 3} more employee reports</div>}
                    <div className="paper-page">Page 1</div>
                  </div></div>
                  <div className="paper-spec"><span><i /> A4 · Portrait</span><span>One combined PDF</span></div>
                </div>
                <div className="tip-card"><div className="tip-icon"><Archive size={18} /></div><div><strong>One daily report, many people</strong><p>Each person gets a name heading and work section, separated by horizontal rules. Long reports continue onto additional A4 pages.</p></div></div>
              </aside>
            </div>
          </> : page === 'period' ? <>
            <div className="page-heading"><div><div className="eyebrow">CONSOLIDATED REPORTS</div><h1>Weekly / monthly reports</h1><p>Combine saved daily reports into one employee-wise PDF for the selected period.</p></div><div className="heading-icon"><CalendarDays size={25} /></div></div>
            <div className="period-layout">
              <section className="panel period-panel">
                <div className="panel-heading"><div><h2>Choose report period</h2><p>Existing daily reports are grouped automatically by employee.</p></div><span className="step">01</span></div>
                <div className="period-toggle"><button className={periodType === 'weekly' ? 'selected' : ''} onClick={() => { setPeriodType('weekly'); const d = new Date(); setPeriodEnd(d.toISOString().slice(0,10)); d.setDate(d.getDate()-6); setPeriodStart(d.toISOString().slice(0,10)); }}>Weekly report</button><button className={periodType === 'monthly' ? 'selected' : ''} onClick={() => { setPeriodType('monthly'); const d = new Date(); setPeriodEnd(d.toISOString().slice(0,10)); d.setDate(1); setPeriodStart(d.toISOString().slice(0,10)); }}>Monthly report</button></div>
                <div className="field-row period-dates"><div className="field"><label>START DATE</label><input type="date" value={periodStart} onChange={e => setPeriodStart(e.target.value)} /></div><div className="field"><label>END DATE</label><input type="date" value={periodEnd} onChange={e => setPeriodEnd(e.target.value)} /></div></div>
                <div className="period-summary"><strong>{buildPeriodEntries().length}</strong><span>employees found in this period</span><strong>{buildPeriodEntries().reduce((sum, person) => sum + person.reports.length, 0)}</strong><span>daily entries included</span></div>
                <div className="period-preview"><h3>PDF structure preview</h3>{buildPeriodEntries().length ? buildPeriodEntries().map(person => <div className="period-person-preview" key={person.name}><strong>{person.name}</strong>{person.reports.map((entry, i) => <div key={`${entry.date}-${i}`}><span>{entry.date}</span><p>{entry.report}</p></div>)}</div>) : <p className="period-empty">No employee reports found for these dates. Save daily reports first.</p>}</div>
                <button className="primary-button period-generate" onClick={generatePeriodReport}><FileDown size={17} /> Generate & save {periodType === 'weekly' ? 'weekly' : 'monthly'} PDF</button>
              </section>
              <aside className="panel period-info"><div className="tip-icon"><Archive size={18} /></div><h2>How consolidation works</h2><ol><li>Reads your saved daily reports within the selected dates.</li><li>Groups all entries under each employee's name.</li><li>Sorts each employee's entries by date.</li><li>Creates one A4 PDF with page numbers, ready to print for the CEO.</li></ol><p>Daily reports are not changed or deleted. The combined PDF is also saved in Report History.</p></aside>
            </div>
          </> : <>
            <div className="page-heading">
              <div><div className="eyebrow">YOUR DAILY REPORTS</div><h1>Report history</h1>
                <p>Find a past report and reopen its saved PDF for printing.</p></div>
              <div className="heading-icon"><Archive size={25} /></div>
            </div>
            <div className="stats-row">
              <div className="stat-card"><span>Total reports</span><strong>{documents.length}</strong><FileText /></div>
              <div className="stat-card"><span>Categories</span><strong>{new Set(documents.map(d => d.category)).size}</strong><FolderOpen /></div>
              <div className="stat-card"><span>Created today</span><strong>{documents.filter(d => d.date === today()).length}</strong><CalendarDays /></div>
            </div>
            <div className="panel history-panel">
              <div className="history-toolbar"><div><h2>Saved reports</h2><p>{filtered.length} record{filtered.length === 1 ? '' : 's'} found</p></div>
                <div className="search-box"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, person, category, date..." /></div>
              </div>
              {filtered.length ? <div className="document-list">
                {filtered.map(doc => <div className="document-row" key={doc.id}>
                  <div className="doc-icon"><FileText size={20} /></div>
                  <div className="doc-info"><strong>{doc.name}</strong><span>{doc.category} <i /> {doc.reportType === 'period' ? `${doc.dateStart} – ${doc.dateEnd}` : doc.date} {doc.reportType === 'period' ? <><i /> {doc.periodEntries?.length || 0} employees</> : doc.employees?.length ? <><i /> {doc.employees.length} people</> : null}</span></div>
                  <div className="doc-actions"><button className="secondary-button small" onClick={() => reprint(doc)}><Printer size={15} /> Reprint</button>
                    <button className="icon-button delete-button" title="Delete report" onClick={() => remove(doc.id)}><Trash2 size={17} /></button></div>
                </div>)}
              </div> : <div className="empty-state"><div><FolderOpen size={28} /></div><strong>{query ? 'No matching reports' : 'No reports yet'}</strong><p>{query ? 'Try another search term.' : 'Your generated daily reports will appear here.'}</p>
                {!query && <button className="primary-button" onClick={() => setPage('create')}><FilePlus2 size={16} /> Create your first report</button>}</div>}
            </div>
          </>}
          <footer>HR Daily Report Manager <span>·</span> Local document history</footer>
        </div>
      </main>
    </div>
  );
}
export default App;
