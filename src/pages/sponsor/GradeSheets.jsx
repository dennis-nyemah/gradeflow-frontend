import { useState, useEffect, useRef } from 'react';
import { getAllGradeSheetStatus, getCompiledGradeSheet } from '../../api';
import { useReactToPrint } from 'react-to-print';
import { useAuth } from '../../AuthContext';

/**
 * PERIOD LIST
 * colIndex        — which column (0-based) this period feeds into.
 * notForBreakdown — hidden from Period dropdown on Breakdown sheet.
 *
 * SGS cols 0-3  → 1st, 2nd, 3rd, Exam  (1st Semester)
 * RC  cols 0-7  → 1st, 2nd, 3rd, Exam, 4th, 5th, 6th, Final Exam
 */
const PERIODS = [
  { value: '1st period',   label: '1st Period',   colIndex: 0, notForBreakdown: false },
  { value: '2nd period',   label: '2nd Period',   colIndex: 1, notForBreakdown: false },
  { value: '3rd period',   label: '3rd Period',   colIndex: 2, notForBreakdown: false },
  { value: 'exam',         label: 'Exam',         colIndex: 3, notForBreakdown: false },
  { value: '1st semester', label: '1st Semester', colIndex: 4, notForBreakdown: true  },
  { value: '4th period',   label: '4th Period',   colIndex: 4, notForBreakdown: false },
  { value: '5th period',   label: '5th Period',   colIndex: 5, notForBreakdown: false },
  { value: '6th period',   label: '6th Period',   colIndex: 6, notForBreakdown: false },
  { value: 'final exam',   label: 'Final Exam',   colIndex: 7, notForBreakdown: false },
  { value: 'yearly',       label: 'Yearly',       colIndex: 8, notForBreakdown: true  },
];

const RESULT_TYPES = [
  { value: 'breakdown',  label: 'Breakdown Grade Sheet' },
  { value: 'student',    label: 'Student Grade Sheet'   },
  { value: 'reportcard', label: 'Report Card'           },
];


const ZOOM_STEP = 0.15;
const ZOOM_MIN  = 0.4;
const ZOOM_MAX  = 1.5;

/**
 * Parses the grading scale string to find the lowest score range whose
 * description contains "Fail" (case-insensitive), and returns the top
 * of that range as the fail threshold.
 *
 * Examples that all resolve to threshold = 70:
 *   "A=90-100(Excellent), B=80-89(Very Good), C=70-79(Good), F=0-69(Fail)"
 *   "A=90-100 (Excellent), F=0-69 (Fail)"
 *   "Pass=70-100, Fail=0-69"
 *
 * Falls back to 50 if no Fail entry is found.
 */
function parseFailThreshold(gradingScale) {
  if (!gradingScale) return 50;
  // Split on commas that separate grade entries
  const entries = gradingScale.split(',');
  for (const entry of entries) {
    if (/fail/i.test(entry)) {
      // Match the numeric range, e.g. "0-69" or "0–69"
      const rangeMatch = entry.match(/(\d+)[\-–](\d+)/);
      if (rangeMatch) {
        // The fail range runs from low to high; the threshold is high + 1
        const high = parseInt(rangeMatch[2], 10);
        return high + 1;
      }
    }
  }
  return 50; // sensible default
}

/** Returns red for fail scores, blue for pass, neutral (#111) for empty */
const gradeColor = (val, failThreshold = 50) => {
  if (val == null || val === '') return '#111';
  return Number(val) >= failThreshold ? '#1a56db' : '#e02424';
};

/* ─────────────────────────────────────────────────────────────────── */

export default function GradeSheets() {
  const [zoom, setZoom] = useState(1);
  const { user } = useAuth();
  const [students, setStudents]         = useState([]);
  const [selected, setSelected]         = useState(null);   // DB id (Long)
  const [sheetData, setSheetData]       = useState(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState('');
  const [period, setPeriod]             = useState(PERIODS[0].value);
  const [resultType, setResultType]     = useState(RESULT_TYPES[0].value);
  const [periodTotals, setPeriodTotals] = useState({});
  const printRef = useRef();

  useEffect(() => {
    getAllGradeSheetStatus()
      // FIX: backend returns studentId = DB id (Long), studentName = fullName
      .then(r => setStudents(r.data))
      .catch(e => setError(e.response?.data?.message || 'Failed to load students'));
  }, []);

  /**
   * FIX: use s.studentId (the DB Long id that the backend puts in GradeSheetStatusResponse)
   * as the key for viewSheet — NOT the school registration string.
   * The backend DTO field is named `studentId` and equals Student.id (the PK).
   */
  const viewSheet = async (studentDbId) => {
    setLoading(true);
    setSelected(studentDbId);
    setSheetData(null);
    setPeriodTotals({});
    setPeriod(PERIODS[0].value);
    try {
      const res = await getCompiledGradeSheet(studentDbId);
      const data = res.data;
      setSheetData(data);
      // Record totals for ALL periods present in the data at once,
      // so StudentGradeSheet and ReportCard are fully populated on first render.
      recordAllTotals(data.grades);
    } catch (e) {
      setError('Failed to load grade sheet');
    } finally { setLoading(false); }
  };

  /**
   * Builds periodTotals for every grade in the response in one pass.
   * Matches g.period case-insensitively against the PERIODS list to find colIndex.
   */
  const recordAllTotals = (grades) => {
    const next = {};
    grades.forEach(g => {
      if (g.total == null) return;
      const subjectKey = g.subject?.trim().toLowerCase();
      if (!subjectKey) return;
      const periodObj = PERIODS.find(
        p => p.value === (g.period || '').toLowerCase().trim()
      );
      if (!periodObj) return;
      if (!next[subjectKey]) next[subjectKey] = {};
      next[subjectKey][periodObj.colIndex] = g.total;
    });
    setPeriodTotals(next);
  };

  // Updates periodTotals when the user manually changes period on the Breakdown sheet
  const handlePeriodChange = (newPeriod) => {
    setPeriod(newPeriod);
    // recordAllTotals already ran on load — no need to re-fetch per period
  };

  const handlePrint = useReactToPrint({ content: () => printRef.current });

  const handleResultTypeChange = (newType) => {
    setResultType(newType);
    if (newType === 'breakdown') {
      const cur = PERIODS.find(p => p.value === period);
      if (cur?.notForBreakdown) setPeriod(PERIODS[0].value);
    }
  };

  const breakdownPeriods = PERIODS.filter(p => !p.notForBreakdown);

  return (
    <div>
      <div className="page-header">
        <h1>Grade Sheets</h1>
        <p>View compiled grade sheets for each student. All averages are calculated automatically.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1.8fr' : '1fr', gap: 20 }}>

        {/* ── Student list ── */}
        <div className="card">
          <h2>Student List</h2>
          <table>
            <thead>
              <tr><th>Student</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {students.map(s => (
                // FIX: key and viewSheet arg both use s.studentId (the DB PK Long),
                // NOT s.fullName or a school registration string.
                <tr key={s.studentId} style={{ background: selected === s.studentId ? '#f0f7ff' : undefined }}>
                  <td>{s.studentName}</td>
                  <td>
                    {/* FIX: backend returns submittedSubjects (array) and totalGrades (int).
                        Show count of distinct submitted subjects. No isComplete field exists. */}
                    {s.submittedSubjects && s.submittedSubjects.length > 0
                      ? <span className="badge badge-success">
                          {s.submittedSubjects.length} subject{s.submittedSubjects.length !== 1 ? 's' : ''}
                        </span>
                      : <span className="badge badge-warning">No grades yet</span>
                    }
                  </td>
                  <td>
                    {/* FIX: pass s.studentId (the DB id) to viewSheet */}
                    <button className="btn btn-secondary btn-sm" onClick={() => viewSheet(s.studentId)}>View</button>
                  </td>
                </tr>
              ))}
              {students.length === 0 && (
                <tr><td colSpan={3} style={{ color: '#888', textAlign: 'center' }}>No students found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Sheet panel ── */}
        {selected && (
          <div>
            {loading && <div className="card"><p>Loading grade sheet...</p></div>}
            {sheetData && (
              <div>
                {/* ── Toolbar ── */}
                <div className="toolbar no-print" style={{ alignItems: 'center' }}>
  <button
    className="btn btn-secondary btn-sm"
    onClick={() => {
      setSelected(null);
      setSheetData(null);
      setPeriodTotals({});
      setPeriod(PERIODS[0].value);
      setZoom(1);
    }}
  >← Back</button>

  <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 auto' }}>
    <label style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', margin: 0 }}>
      Result Type:
    </label>
    <select
      value={resultType}
      onChange={e => handleResultTypeChange(e.target.value)}
      style={{ fontSize: 13, padding: '4px 8px' }}
    >
      {RESULT_TYPES.map(r => (
        <option key={r.value} value={r.value}>{r.label}</option>
      ))}
    </select>
  </div>

  <div className="toolbar-right" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    {/* Zoom controls */}
    <div className="zoom-controls no-print">
      <button
        className="zoom-btn"
        onClick={() => setZoom(z => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 100) / 100))}
        disabled={zoom <= ZOOM_MIN}
        title="Zoom out"
      >−</button>
      <span className="zoom-label">{Math.round(zoom * 100)}%</span>
      <button
        className="zoom-btn"
        onClick={() => setZoom(z => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 100) / 100))}
        disabled={zoom >= ZOOM_MAX}
        title="Zoom in"
      >+</button>
      <button
        className="zoom-btn"
        onClick={() => setZoom(1)}
        title="Reset zoom"
        style={{ fontSize: 11, width: 'auto', padding: '0 8px' }}
      >Reset</button>
    </div>
    <button className="btn btn-primary btn-sm" onClick={handlePrint}>Print / Export</button>
  </div>
</div>

                <div ref={printRef}>
  {!sheetData.template ? (
    <div className="card">
      <p style={{ color: '#888' }}>
        No active grade sheet template found. Ask the sponsor to create one first.
      </p>
    </div>
  ) : (
    <div className="grade-sheet-zoom-wrapper">
      <div
        className="grade-sheet-zoom-inner"
        style={{ transform: `scale(${zoom})` }}
      >
        {resultType === 'breakdown' && (
          <BreakdownSheet
            data={sheetData}
            period={period}
            setPeriod={handlePeriodChange}
            breakdownPeriods={breakdownPeriods}
            failThreshold={parseFailThreshold(sheetData.template?.gradingScale)}
          />
        )}
        {resultType === 'student' && (
          <StudentGradeSheet
            data={sheetData}
            sponsorClass={user?.gradeLevel}
            periodTotals={periodTotals}
            failThreshold={parseFailThreshold(sheetData.template?.gradingScale)}
          />
        )}
        {resultType === 'reportcard' && (
          <ReportCard
            data={sheetData}
            sponsorClass={user?.gradeLevel}
            periodTotals={periodTotals}
            failThreshold={parseFailThreshold(sheetData.template?.gradingScale)}
          />
        )}
      </div>
    </div>
  )}
</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   1. BREAKDOWN GRADE SHEET
 ═══════════════════════════════════════════════════════════════════ */
function BreakdownSheet({ data, period, setPeriod, breakdownPeriods, failThreshold }) {
  // data is CompiledGradeSheetResponse — student info is flat, not nested
  const { studentName, className, template, grades } = data;
  const columns     = template.gradingColumns.split(',').map(c => c.trim());
  const periodLabel = PERIODS.find(p => p.value === period)?.label || period;

  // FIX: filter grades to only the selected period for the breakdown view
  const periodGrades = grades.filter(
    g => (g.period || '').toLowerCase().trim() === period
  );

  // Build a subject→grade map for quick lookup
  const gradeBySubject = {};
  periodGrades.forEach(g => {
    gradeBySubject[g.subject?.trim().toLowerCase()] = g;
  });

  // All subjects from the template
  const subjects = template.subjects.split(',').map(s => s.trim()).filter(Boolean);

  return (
    <div className="grade-sheet">
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: 12, fontSize: 14,
      }}>
        <span><strong>Student Name:</strong> {studentName}</span>
        <span style={{ fontWeight: 700, fontSize: 13, color: '#1a2340', letterSpacing: 0.5 }}>
          {periodLabel}
        </span>
      </div>

      <table>
        <thead>
          <tr>
            <th>Subject</th>
            {columns.map(col => <th key={col} style={{ textAlign: 'center' }}>{col}</th>)}
            <th style={{ textAlign: 'center' }}>Total</th>
            <th style={{ textAlign: 'center' }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map(subj => {
            // FIX: look up scores from the dynamic `scores` map (not fixed fields like firstTest)
            const g = gradeBySubject[subj.trim().toLowerCase()];
            return (
              <tr key={subj}>
                <td><strong>{subj}</strong></td>
                {columns.map(col => {
                  const v = g?.scores?.[col];
                  return (
                    <td key={col} style={{
                      textAlign: 'center',
                      color: v != null ? gradeColor(v, failThreshold) : '#aaa',
                      fontWeight: v != null ? 600 : 400,
                    }}>
                      {v ?? '—'}
                    </td>
                  );
                })}
                <td style={{ textAlign: 'center', fontWeight: 700, color: gradeColor(g?.total, failThreshold) }}>{g?.total ?? '—'}</td>
                <td style={{ textAlign: 'center', color: '#555' }}>{g?.remarks || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="no-print" style={{
        display: 'flex', justifyContent: 'flex-end',
        alignItems: 'center', gap: 8, marginTop: 14,
      }}>
        <label style={{ fontSize: 13, fontWeight: 600 }}>Period:</label>
        <select
          value={period}
          onChange={e => setPeriod(e.target.value)}
          style={{ fontSize: 13, padding: '4px 8px' }}
        >
          {breakdownPeriods.map(p => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   2. STUDENT GRADE SHEET  — 1st Semester (cols 0–3)
 ═══════════════════════════════════════════════════════════════════ */
function StudentGradeSheet({ data, sponsorClass, periodTotals, failThreshold }) {
  // data is CompiledGradeSheetResponse — student info is flat, not nested
  const { studentName, className, template } = data;
  const subjects     = template.subjects.split(',').map(s => s.trim());
  const gradingScale = template.gradingScale?.trim() || null;

  const getVal = (subj, colIndex) =>
    periodTotals[subj.trim().toLowerCase()]?.[colIndex] ?? null;

  const getRowAve = (subj) => {
    const vals = [0, 1, 2, 3].map(i => getVal(subj, i)).filter(v => v !== null);
    if (!vals.length) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };

  const allAves    = subjects.map(s => getRowAve(s)).filter(v => v !== null);
  const overallAve = allAves.length
    ? Math.round((allAves.reduce((a, b) => a + b, 0) / allAves.length) * 10) / 10
    : null;

  const base = { border: '1px solid #ccc', padding: '5px 4px', background: '#fff' };
  const hdr  = { ...base, textAlign: 'center', color: '#111', fontWeight: 700, fontSize: 11 };
  const cell = { ...base, textAlign: 'center', fontSize: 11 };
  const subj = { ...base, textAlign: 'left',   color: '#111', fontSize: 11 };

  return (
    <div className="grade-sheet" style={{ fontSize: 12 }}>
      <div className="grade-sheet-header">
        <h1>{template.schoolName}</h1>
        {template.schoolAddress && <p>{template.schoolAddress}</p>}
        {template.schoolMotto   && <p><em>"{template.schoolMotto}"</em></p>}
        <h2>STUDENT GRADE SHEET</h2>
        <p>Academic Year {template.academicYear}</p>
      </div>

      <div className="grade-sheet-meta">
        <div className="meta-item"><strong>Student Name:</strong> {studentName}</div>
        <div className="meta-item"><strong>Class:</strong> {sponsorClass || className || '—'}</div>
      </div>

      <table style={{ width: '85%', margin: '0 auto', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: '50%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
          <col style={{ width: '10%' }} />
        </colgroup>
        <thead>
          <tr>
            <th style={{ ...hdr, textAlign: 'left' }}>Subject Area</th>
            {['1st', '2nd', '3rd', 'Exam'].map(col => (
              <th key={col} style={hdr}>{col}</th>
            ))}
            <th style={{ ...hdr, background: '#f0f4ff' }}>AVE</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map(s => {
            const ave = getRowAve(s);
            return (
              <tr key={s} style={{ borderBottom: '1px solid #ccc' }}>
                <td style={subj}><strong>{s}</strong></td>
                {[0, 1, 2, 3].map(i => {
                  const v = getVal(s, i);
                  return (
                    <td key={i} style={{ ...cell, color: gradeColor(v, failThreshold), fontWeight: v != null ? 600 : 400 }}>
                      {v ?? ''}
                    </td>
                  );
                })}
                <td style={{ ...cell, background: '#f0f4ff', fontWeight: 600, color: gradeColor(ave, failThreshold) }}>
                  {ave ?? ''}
                </td>
              </tr>
            );
          })}
          <tr style={{ fontWeight: 700, background: '#f4f4f4' }}>
            <td style={{ ...subj, background: '#f4f4f4', borderTop: '2px solid #333' }}>AVERAGE</td>
            {[0, 1, 2, 3].map(i => <td key={i} style={{ ...cell, background: '#f4f4f4', borderTop: '2px solid #333' }}></td>)}
            <td style={{ ...cell, background: '#f0f4ff', fontWeight: 700, color: gradeColor(overallAve, failThreshold), borderTop: '2px solid #333' }}>
              {overallAve ?? ''}
            </td>
          </tr>
        </tbody>
      </table>

      {gradingScale && (
        <div style={{ fontSize: 11, color: '#555', marginTop: 16, textAlign: 'center' }}>
          <strong>Grading Scale:</strong> {gradingScale}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'center', gap: 60, marginTop: 40 }}>
        {['Class Teacher', 'Principal / Head', 'Parent / Guardian'].map(sig => (
          <div key={sig} style={{ textAlign: 'center' }}>
            <div style={{ borderTop: '1px solid #333', paddingTop: 6, fontSize: 12, color: '#555' }}>{sig}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   3. REPORT CARD — Yearly (cols 0–7)
 ═══════════════════════════════════════════════════════════════════ */
function ReportCard({ data, sponsorClass, periodTotals, failThreshold }) {
  // data is CompiledGradeSheetResponse — student info is flat, not nested
  const { studentName, studentId: studentRollNo, className, template } = data;
  const subjects     = template.subjects.split(',').map(s => s.trim());
  const gradingScale = template.gradingScale?.trim() || null;

  const getVal = (subj, colIndex) =>
    periodTotals[subj.trim().toLowerCase()]?.[colIndex] ?? null;

  const s1Ave = (subj) => {
    const vals = [0, 1, 2, 3].map(i => getVal(subj, i)).filter(v => v !== null);
    if (!vals.length) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };

  const yearlyAve = (subj) => {
    const a1 = s1Ave(subj);
    const s2vals = [4, 5, 6, 7].map(i => getVal(subj, i)).filter(v => v !== null);
    const a2 = s2vals.length
      ? Math.round((s2vals.reduce((a, b) => a + b, 0) / s2vals.length) * 10) / 10
      : null;
    if (a1 == null && a2 == null) return null;
    const combined = [a1, a2].filter(v => v !== null);
    return Math.round((combined.reduce((a, b) => a + b, 0) / combined.length) * 10) / 10;
  };

  const allYearly     = subjects.map(s => yearlyAve(s)).filter(v => v !== null);
  const overallYearly = allYearly.length
    ? Math.round((allYearly.reduce((a, b) => a + b, 0) / allYearly.length) * 10) / 10
    : null;

  const hdr        = { border: '1px solid #ccc', padding: '4px 5px', textAlign: 'center', background: '#fff',     color: '#111', fontWeight: 700, fontSize: 10 };
  const cell       = { border: '1px solid #ccc', padding: '4px 5px', textAlign: 'center', background: '#fff',     fontSize: 10 };
  const subj       = { ...cell, textAlign: 'left', color: '#111' };
  const aveHdr     = { ...hdr,  background: '#f0f4ff' };
  const aveCell    = { ...cell, background: '#f0f4ff', fontWeight: 600 };
  const yearlyHdr  = { ...hdr,  background: '#e8eeff' };
  const yearlyCell = { ...cell, background: '#e8eeff', fontWeight: 700 };

  const gapStyle = {
    header:  { background: 'transparent', borderLeft: 'none', borderRight: 'none', borderTop: '1px solid #ccc', borderBottom: 'none', padding: 0 },
    data:    { background: 'transparent', borderLeft: 'none', borderRight: 'none', borderTop: 'none', borderBottom: 'none', padding: 0 },
    average: { background: 'transparent', borderLeft: 'none', borderRight: 'none', borderTop: 'none', borderBottom: '1px solid #ccc', padding: 0 },
  };

  return (
    <div style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 12, width: 900, minWidth: 900 }}>
      <style>{`
        @media print {
          .rc-page { page-break-after: always; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* ━━━━ PAGE 1 — OUTSIDE / COVER ━━━━ */}
      <div className="rc-page" style={{
        display: 'flex', flexDirection: 'row', width: '100%', minHeight: 420,
        border: '2px solid #1a2340', borderRadius: 4, overflow: 'hidden', marginBottom: 24,
      }}>
        {/* Left — grading chart + certification */}
        <div style={{ flex: 1, borderRight: '2px solid #1a2340', padding: '24px 20px', background: '#fafafa' }}>
          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 14, marginBottom: 16, letterSpacing: 1 }}>
            GRADING CHART
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr style={{ background: '#1a2340', color: '#fff' }}>
                <th style={{ border: '1px solid #333', padding: '5px 8px' }}>Marks Range</th>
                <th style={{ border: '1px solid #333', padding: '5px 8px' }}>Grade</th>
                <th style={{ border: '1px solid #333', padding: '5px 8px' }}>Description</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['80–100%',   'A+', 'Excellent'],
                ['70–79%',    'A',  'Very Good'],
                ['60–69%',    'B+', 'Good'],
                ['50–59%',    'B',  'Average'],
                ['Below 50%', 'C',  'Fail'],
              ].map(([r, g, d]) => (
                <tr key={g}>
                  <td style={{ border: '1px solid #ccc', padding: '4px 8px' }}>{r}</td>
                  <td style={{ border: '1px solid #ccc', padding: '4px 8px', textAlign: 'center', fontWeight: 700 }}>{g}</td>
                  <td style={{ border: '1px solid #ccc', padding: '4px 8px' }}>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 28, fontSize: 11, color: '#333' }}>
            <div style={{ marginBottom: 18 }}>
              This is to certify that{' '}
              <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 140 }}>&nbsp;</span>
            </div>
            <div style={{ marginBottom: 18 }}>
              has been promoted / sustained in class{' '}
              <span style={{ borderBottom: '1px solid #333', display: 'inline-block', width: 80 }}>&nbsp;</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 32 }}>
            {["Class Teacher's Signature", "Principal's Signature"].map(sig => (
              <div key={sig} style={{ textAlign: 'center' }}>
                <div style={{ borderTop: '1px solid #333', paddingTop: 4, fontSize: 10, color: '#555' }}>{sig}</div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 24, border: '1px solid #ccc', borderRadius: 4, padding: '8px 12px', fontSize: 10, color: '#555' }}>
            <div style={{ fontWeight: 700, textAlign: 'center', marginBottom: 6 }}>A Note to Parents</div>
            <ol style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
              <li>Parents should ensure that the child duly appears in all the tests and examinations.</li>
              <li>75% attendance is compulsory to appear in the Examination.</li>
              <li>A duplicate Report Card shall be issued only on payment of appropriate fees.</li>
              <li>The decision of the Principal with regard to promotion is final.</li>
            </ol>
          </div>
        </div>

        {/* Right — cover front */}
        <div style={{
          flex: 1, padding: '24px 20px', background: '#fff',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', textAlign: 'center', position: 'relative',
        }}>
          <div style={{ position: 'absolute', top: 0, right: 0, width: 0, height: 0,
            borderTop: '60px solid #1a2340', borderLeft: '60px solid transparent' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, width: 0, height: 0,
            borderBottom: '60px solid #1a2340', borderRight: '60px solid transparent' }} />

          <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: 2, color: '#1a2340', textTransform: 'uppercase', marginBottom: 4 }}>
            {template.schoolName}
          </div>
          {template.schoolAddress && (
            <div style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>{template.schoolAddress}</div>
          )}
          {template.schoolMotto && (
            <div style={{ fontSize: 10, fontStyle: 'italic', color: '#777', marginBottom: 12 }}>"{template.schoolMotto}"</div>
          )}

          <div style={{
            width: 80, height: 80, borderRadius: '50%', border: '4px double #1a2340',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            margin: '12px auto', background: '#f8f9fb',
          }}>
            <div style={{ fontSize: 18, lineHeight: 1 }}>🎓</div>
            <div style={{ fontSize: 8, fontWeight: 700, color: '#1a2340', marginTop: 2, letterSpacing: 0.5 }}>EST.</div>
          </div>

          <div style={{ fontSize: 10, color: '#555', marginBottom: 8 }}>Certificate of School Based Evaluation</div>
          <div style={{
            border: '2px solid #1a2340', borderRadius: 4, padding: '5px 20px',
            fontWeight: 800, fontSize: 14, letterSpacing: 2, color: '#1a2340', marginBottom: 10,
          }}>
            PROGRESS REPORT
          </div>
          <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 16 }}>
            FOR THE SESSION: {template.academicYear}
          </div>

          <div style={{ width: '100%', fontSize: 11, textAlign: 'left' }}>
            {[
              ['Name',          studentName],
              ['Class',         sponsorClass || className || template.className],
              ['Roll No.',      studentRollNo || ''],
              ["Father's Name", ''],
              ['Date of Birth', ''],
              ['Address',       ''],
              ['Contact No.',   ''],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', gap: 4, marginBottom: 5 }}>
                <span style={{ minWidth: 90, color: '#555' }}>{label}:</span>
                <span style={{ flex: 1, borderBottom: '1px solid #ccc' }}>{val}&nbsp;</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ━━━━ PAGE 2 — INSIDE / YEARLY GRADE TABLE ━━━━ */}
      <div className="rc-page" style={{ border: '2px solid #1a2340', borderRadius: 4, overflow: 'hidden', padding: '24px 20px' }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: 2, color: '#1a2340', textTransform: 'uppercase' }}>
            {template.schoolName}
          </div>
          {template.schoolAddress && <div style={{ fontSize: 11, color: '#555' }}>{template.schoolAddress}</div>}
          {template.schoolMotto   && <div style={{ fontSize: 10, fontStyle: 'italic', color: '#777' }}>"{template.schoolMotto}"</div>}
          <div style={{ fontSize: 13, fontWeight: 700, marginTop: 8 }}>YEARLY REPORT CARD</div>
          <div style={{ fontSize: 11, color: '#666' }}>Academic Year {template.academicYear}</div>
        </div>

        <div style={{ display: 'flex', gap: 32, marginBottom: 12, fontSize: 11 }}>
          <div><strong>Student:</strong> {studentName}</div>
          <div><strong>Class:</strong>   {sponsorClass || className || '—'}</div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 9, tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '23%' }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
            <col style={{ width: '7%'  }} />
          </colgroup>

          <thead>
            <tr>
              <th style={{ ...hdr, textAlign: 'left' }}>Subject Area</th>
              <th style={hdr}>1st</th>
              <th style={hdr}>2nd</th>
              <th style={hdr}>3rd</th>
              <th style={hdr}>Exam</th>
              <th style={aveHdr}>AVE</th>
              <th style={gapStyle.header}></th>
              <th style={hdr}>4th</th>
              <th style={hdr}>5th</th>
              <th style={hdr}>6th</th>
              <th style={hdr}>Final</th>
              <th style={yearlyHdr}>Yearly AVE</th>
            </tr>
          </thead>

          <tbody>
            {subjects.map(s => {
              const s1 = s1Ave(s);
              const yr = yearlyAve(s);
              const rowBorder = { borderBottom: '1px solid #ccc' };
              return (
                <tr key={s}>
                  <td style={{ ...subj, ...rowBorder }}><strong>{s}</strong></td>
                  {[0, 1, 2, 3].map(i => {
                    const v = getVal(s, i);
                    return (
                      <td key={i} style={{ ...cell, ...rowBorder, color: gradeColor(v, failThreshold), fontWeight: v != null ? 600 : 400 }}>
                        {v ?? ''}
                      </td>
                    );
                  })}
                  <td style={{ ...aveCell, ...rowBorder, color: gradeColor(s1, failThreshold) }}>{s1 ?? ''}</td>
                  <td style={gapStyle.data}></td>
                  {[4, 5, 6, 7].map(i => {
                    const v = getVal(s, i);
                    return (
                      <td key={i} style={{ ...cell, ...rowBorder, color: gradeColor(v, failThreshold), fontWeight: v != null ? 600 : 400 }}>
                        {v ?? ''}
                      </td>
                    );
                  })}
                  <td style={{ ...yearlyCell, ...rowBorder, color: gradeColor(yr, failThreshold) }}>{yr ?? ''}</td>
                </tr>
              );
            })}

            <tr style={{ fontWeight: 700, background: '#f9f9f9' }}>
              <td style={{ ...subj, background: '#f9f9f9', borderTop: '2px solid #333' }}>AVERAGE</td>
              {[0, 1, 2, 3].map(i => <td key={i} style={{ ...cell, background: '#f9f9f9', borderTop: '2px solid #333' }}></td>)}
              <td style={{ ...aveCell, borderTop: '2px solid #333' }}></td>
              <td style={gapStyle.average}></td>
              {[4, 5, 6, 7].map(i => <td key={i} style={{ ...cell, background: '#f9f9f9', borderTop: '2px solid #333' }}></td>)}
              <td style={{ ...yearlyCell, color: gradeColor(overallYearly, failThreshold), borderTop: '2px solid #333' }}>
                {overallYearly ?? ''}
              </td>
            </tr>
          </tbody>
        </table>

        {gradingScale && (
          <div style={{ fontSize: 10, color: '#444', marginTop: 10, marginBottom: 4, lineHeight: 1.5 }}>
            <strong>Grading Scale: </strong>{gradingScale}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 80, marginTop: 32 }}>
          {['Class Teacher', 'Principal / Head'].map(sig => (
            <div key={sig} style={{ textAlign: 'center', minWidth: 140 }}>
              <div style={{ borderTop: '1px solid #333', paddingTop: 5, fontSize: 11, color: '#555' }}>{sig}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

