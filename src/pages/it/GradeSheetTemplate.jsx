import { useState, useEffect, useRef } from 'react';
import { createTemplate, getActiveTemplate } from '../../api';
import { useReactToPrint } from 'react-to-print';

export default function GradeSheetTemplate() {
  const [active, setActive]   = useState(null);
  const [form, setForm]       = useState({
    schoolName: '', schoolAddress: '', schoolMotto: '',
    academicYear: '',
    subjects: '',
    gradingColumns: '',
    gradingScale: '',
  });
  const [msg, setMsg]         = useState('');
  const [loading, setLoading] = useState(false);
  const printRef              = useRef();

  useEffect(() => {
    getActiveTemplate().then(r => setActive(r.data)).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      const res = await createTemplate({ ...form });
      setActive(res.data);
      setMsg('Template created successfully! It is now the active template.');
    } catch (err) {
      setMsg('Error: ' + (err.response?.data?.message || 'Failed to create template'));
    } finally {
      setLoading(false);
    }
  };

  const handlePrintBlank = useReactToPrint({ content: () => printRef.current });

  const subjects = (active?.subjects || form.subjects).split(',').map(s => s.trim()).filter(Boolean);
  const columns  = (active?.gradingColumns || form.gradingColumns).split(',').map(c => c.trim()).filter(Boolean);

  return (
    <div>
      <div className="page-header">
        <h1>Grade Sheet Template</h1>
        <p>Create and activate the grade sheet template used across all portals.</p>
      </div>

      {active && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span>
            Active template: <strong>{active.schoolName}</strong>
            {active.academicYear ? ` — ${active.academicYear}` : ''}
          </span>
          <button className="btn btn-secondary btn-sm no-print" onClick={handlePrintBlank}>
            Print Blank Grade Sheet
          </button>
        </div>
      )}

      {msg && (
        <div className={`alert ${msg.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>{msg}</div>
      )}

      <div className="card">
        <h2>Create / Update Template</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>School Name *</label>
              <input type="text" value={form.schoolName}
                onChange={e => setForm({ ...form, schoolName: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>School Address</label>
              <input type="text" value={form.schoolAddress}
                onChange={e => setForm({ ...form, schoolAddress: e.target.value })} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>School Motto</label>
              <input type="text" value={form.schoolMotto}
                onChange={e => setForm({ ...form, schoolMotto: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Academic Year *</label>
              <input type="text" value={form.academicYear}
                onChange={e => setForm({ ...form, academicYear: e.target.value })}
                placeholder="e.g. 2024-2025"
                required />
            </div>
          </div>

          <div className="form-group">
            <label>Subjects (comma-separated) *</label>
            <textarea
              value={form.subjects}
              onChange={e => setForm({ ...form, subjects: e.target.value })}
              placeholder="e.g Math,English,Science"
              required
            />
          </div>

          <div className="form-group">
            <label>Grading Columns (comma-separated) *</label>
            <input
              type="text"
              value={form.gradingColumns}
              onChange={e => setForm({ ...form, gradingColumns: e.target.value })}
              placeholder="e.g Class Part.,Assignment,Quiz,Test"
              required
            />
          </div>

          <div className="form-group">
            <label>Grading Scale</label>
            <input
              type="text"
              value={form.gradingScale}
              onChange={e => setForm({ ...form, gradingScale: e.target.value })}
              placeholder="e.g A=90-100 (Excellent), B=80-89 (Very Good), C=70-79 (Good), F=0-69 (Fail)"
            />
            <small style={{ color: '#888', fontSize: 12 }}>
              Grades whose description contains "Fail" (case-insensitive) will be printed in red on grade sheets.
            </small>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving...' : 'Save & Activate Template'}
          </button>
        </form>
      </div>

      {/* Hidden printable blank sheet */}
      <div style={{ display: 'none' }}>
        <div ref={printRef} style={{ padding: 32, fontFamily: 'serif', fontSize: 13 }}>
          <BlankSheet school={active || form} subjects={subjects} columns={columns} />
        </div>
      </div>
    </div>
  );
}

/* ── Blank printable grade sheet ─────────────────────────────────── */
function BlankSheet({ school, subjects, columns }) {
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{school.schoolName || '________________________________'}</div>
        {school.schoolAddress && <div style={{ fontSize: 13 }}>{school.schoolAddress}</div>}
        {school.schoolMotto && <div style={{ fontStyle: 'italic', fontSize: 12 }}>"{school.schoolMotto}"</div>}
        <div style={{ fontSize: 15, fontWeight: 600, marginTop: 10 }}>STUDENT GRADE SHEET</div>
        {school.academicYear && (
          <div style={{ fontSize: 13 }}>{school.academicYear}</div>
        )}
      </div>

      <table style={{ width: '100%', marginBottom: 20, borderCollapse: 'collapse', fontSize: 13 }}>
        <tbody>
          <tr>
            <td style={{ width: '50%', padding: '4px 0' }}>
              Student Name: <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 180 }}>&nbsp;</span>
            </td>
            <td style={{ padding: '4px 0' }}>
              Student ID: <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 120 }}>&nbsp;</span>
            </td>
          </tr>
          <tr>
            <td style={{ padding: '4px 0' }}>
              Class: <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 200 }}>&nbsp;</span>
            </td>
            <td style={{ padding: '4px 0' }}>
              Position: <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 120 }}>&nbsp;</span>
            </td>
          </tr>
        </tbody>
      </table>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20, fontSize: 12 }}>
        <thead>
          <tr style={{ background: '#1a2340', color: '#fff' }}>
            <th style={{ border: '1px solid #333', padding: '6px 8px', textAlign: 'left' }}>Subject</th>
            {columns.map(col => (
              <th key={col} style={{ border: '1px solid #333', padding: '6px 8px', textAlign: 'center', minWidth: 60 }}>{col}</th>
            ))}
            <th style={{ border: '1px solid #333', padding: '6px 8px', textAlign: 'center' }}>Total</th>
            <th style={{ border: '1px solid #333', padding: '6px 8px', textAlign: 'center' }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map(sub => (
            <tr key={sub}>
              <td style={{ border: '1px solid #ccc', padding: '8px', fontWeight: 500 }}>{sub}</td>
              {columns.map(col => (
                <td key={col} style={{ border: '1px solid #ccc', padding: '8px' }}>&nbsp;</td>
              ))}
              <td style={{ border: '1px solid #ccc', padding: '8px' }}>&nbsp;</td>
              <td style={{ border: '1px solid #ccc', padding: '8px' }}>&nbsp;</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700, background: '#f4f4f4' }}>
            <td style={{ border: '1px solid #ccc', padding: '8px' }}>AVERAGE</td>
            {columns.map(col => <td key={col} style={{ border: '1px solid #ccc' }}>&nbsp;</td>)}
            <td style={{ border: '1px solid #ccc', padding: '8px' }}>&nbsp;</td>
            <td style={{ border: '1px solid #ccc' }}>&nbsp;</td>
          </tr>
        </tbody>
      </table>

      {school.gradingScale && (
        <div style={{ fontSize: 11, marginBottom: 20, color: '#555' }}>
          <strong>Grading Scale:</strong> {school.gradingScale}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, marginTop: 40 }}>
        {['Class Teacher', 'Principal / Head', 'Parent / Guardian'].map(sig => (
          <div key={sig} style={{ textAlign: 'center' }}>
            <div style={{ borderTop: '1px solid #333', paddingTop: 6, fontSize: 12, color: '#555' }}>{sig}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
