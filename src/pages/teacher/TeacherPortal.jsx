import { useState, useEffect } from 'react';
import { getTeacherStudents, getTeacherTemplate, submitGrade, getMyGrades } from '../../api';
import { useAuth } from '../../AuthContext';

const PERIOD_OPTIONS = [
  '1st period', '2nd period', '3rd period', 'exam',
  '4th period', '5th period', '6th period', 'final exam',
];

export default function TeacherPortal() {
  const { user } = useAuth();

  const [students, setStudents]   = useState([]);
  const [template, setTemplate]   = useState(null);
  const [myGrades, setMyGrades]   = useState([]);

  const [availableGrades, setAvailableGrades] = useState([]);
  const [selectedGrade, setSelectedGrade]     = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selected, setSelected]               = useState(null);

  const [scores, setScores]       = useState({});
  const [period, setPeriod]       = useState('');
  const [activeCol, setActiveCol] = useState(null);
  const [msg, setMsg]             = useState('');
  const [loading, setLoading]     = useState(false);

  // Mobile: 'list' | 'entry'
  const [mobileView, setMobileView] = useState('list');

  const [tab, setTab] = useState('submit');

  const subjects = user?.subject
    ? user.subject.split(',').map(s => s.trim()).filter(Boolean)
    : [];

  const gradingColumns = template?.gradingColumns
    ? template.gradingColumns.split(',').map(c => c.trim()).filter(Boolean)
    : [];

  const visibleStudents = selectedGrade
    ? students.filter(s => (s.className || '') === selectedGrade)
    : students;

  const submittedIds = new Set(
    myGrades
      .filter(g => !selectedSubject || g.subject === selectedSubject)
      .filter(g => !period || (g.period || '').toLowerCase() === period.toLowerCase())
      .map(g => g.studentId)
  );

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (subjects.length > 0 && !selectedSubject) setSelectedSubject(subjects[0]);
  }, [user?.subject]);

  const loadData = async () => {
    try {
      const [studRes, tmplRes, gradesRes] = await Promise.all([
        getTeacherStudents().catch(() => ({ data: [] })),
        getTeacherTemplate().catch(() => ({ data: null })),
        getMyGrades().catch(() => ({ data: [] })),
      ]);
      const studentList = studRes.data || [];
      setStudents(studentList);
      setTemplate(tmplRes.data);
      setMyGrades(gradesRes.data || []);

      const grades = [...new Set(
        studentList.map(s => s.className || '').filter(Boolean)
      )].sort((a, b) => {
        const n = s => parseInt((s.match(/\d+/) || ['0'])[0], 10);
        return n(a) - n(b);
      });
      setAvailableGrades(grades);
      if (grades.length === 1) setSelectedGrade(grades[0]);
    } catch (_) {}
  };

  const selectStudent = (student) => {
    setSelected(student);
    setMsg('');
    setActiveCol(null);
    const existing = myGrades.find(
      g => g.studentId === student.id
        && g.subject === selectedSubject
        && (!period || (g.period || '').toLowerCase() === period.toLowerCase())
    );
    setScores(existing?.scores || {});
    setMobileView('entry');
  };

  const handleSubjectChange = (subj) => {
    setSelectedSubject(subj);
    setSelected(null);
    setScores({});
    setActiveCol(null);
    setMsg('');
    setMobileView('list');
  };

  const handleGradeChange = (grade) => {
    setSelectedGrade(grade);
    setSelected(null);
    setScores({});
    setActiveCol(null);
    setMsg('');
    setMobileView('list');
  };

  const handleBackToList = () => {
    setSelected(null);
    setMobileView('list');
    setMsg('');
  };

  const handleSubmit = async () => {
    if (!selected || !selectedSubject) return;
    if (!period) {
      setMsg('Error: Please select a period before submitting.');
      return;
    }
    setLoading(true);
    setMsg('');
    try {
      const payload = {
        studentId: selected.id,
        subject:   selectedSubject,
        period:    period,
        scores,
      };
      const res   = await submitGrade(payload);
      const total = res.data?.total ?? '';
      setMsg(`Saved!${total !== '' ? ` Total: ${total}` : ''}`);
      loadData();
    } catch (err) {
      setMsg('Error: ' + (err.response?.data?.message || 'Failed'));
    } finally { setLoading(false); }
  };

  const filledCount = Object.keys(scores).filter(k => scores[k] !== '').length;

  return (
    <div className="tp-root">

      <div className="page-header">
        <h1>Grade Submission</h1>
        <p>{template ? template.academicYear || '' : 'No active template'}</p>
      </div>

      {!template && (
        <div className="alert alert-info">
          No grade sheet template yet. Ask the sponsor to set one up.
        </div>
      )}

      {/* ── Tab bar ── */}
      <div className="tp-tabs">
        <button
          className={`tp-tab${tab === 'submit' ? ' active' : ''}`}
          onClick={() => { setTab('submit'); setMobileView('list'); }}
        >
          Submit Grades
        </button>
        <button
          className={`tp-tab${tab === 'submitted' ? ' active' : ''}`}
          onClick={() => setTab('submitted')}
        >
          Submitted ({myGrades.length})
        </button>
      </div>

      {/* ════════════════════════════ SUBMIT TAB ════════════════════════════ */}
      {tab === 'submit' && (
        <div className="tp-submit">

          {/* ── Filters: subject + grade ── */}
          <div className="tp-filters">
            {subjects.length > 0 && (
              <div className="tp-filter-group">
                <span className="tp-filter-label">Subject</span>
                <div className="tp-pills">
                  {subjects.map(s => (
                    <button
                      key={s}
                      type="button"
                      className={`tp-pill${selectedSubject === s ? ' active' : ''}`}
                      onClick={() => handleSubjectChange(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {availableGrades.length > 1 && (
              <div className="tp-filter-group">
                <span className="tp-filter-label">Grade</span>
                <div className="tp-pills">
                  <button
                    type="button"
                    className={`tp-pill${selectedGrade === '' ? ' active' : ''}`}
                    onClick={() => handleGradeChange('')}
                  >
                    All
                  </button>
                  {availableGrades.map(g => (
                    <button
                      key={g}
                      type="button"
                      className={`tp-pill${selectedGrade === g ? ' active' : ''}`}
                      onClick={() => handleGradeChange(g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Two-panel layout ── */}
          <div className="tp-panels">

            {/* LEFT: student list — hidden on mobile when viewing entry */}
            <div className={`tp-panel tp-panel-list${mobileView === 'entry' ? ' tp-hidden-mobile' : ''}`}>
              <div className="tp-panel-head">
                <span className="tp-panel-title">
                  Students
                  {selectedGrade && (
                    <span className="tp-grade-badge">{selectedGrade}</span>
                  )}
                </span>
                <span className="tp-panel-count">{visibleStudents.length}</span>
              </div>

              {visibleStudents.length === 0 ? (
                <p className="tp-empty">
                  {students.length === 0 ? 'No students found.' : 'No students in this grade.'}
                </p>
              ) : (
                <div className="tp-student-list">
                  {visibleStudents.map(s => {
                    const done       = submittedIds.has(s.id);
                    const isSelected = selected?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`tp-student-row${isSelected ? ' selected' : ''}${done ? ' done' : ''}`}
                        onClick={() => selectStudent(s)}
                      >
                        <div className="tp-student-info">
                          <span className="tp-student-name">{s.fullName}</span>
                          {!selectedGrade && s.className && (
                            <span className="tp-student-class">{s.className}</span>
                          )}
                        </div>
                        {done
                          ? <span className="tp-done-badge">✓ Done</span>
                          : <span className="tp-chevron">›</span>
                        }
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: grade entry — hidden on mobile when viewing list */}
            <div className={`tp-panel tp-panel-entry${mobileView === 'list' ? ' tp-hidden-mobile' : ''}`}>

              {/* Mobile back button */}
              <button type="button" className="tp-back-btn" onClick={handleBackToList}>
                ← Back to Students
              </button>

              {!selected ? (
                <div className="tp-empty tp-empty-entry">
                  <div className="tp-empty-icon">👆</div>
                  <p>Select a student from the list to enter their grades.</p>
                </div>
              ) : (
                <>
                  {/* ── Entry header: name + period select ── */}
                  <div className="tp-entry-header">
                    <div>
                      <div className="tp-entry-name">{selected.fullName}</div>
                      <div className="tp-entry-meta">
                        {selectedSubject}
                        {selected.className && <> · {selected.className}</>}
                      </div>
                    </div>

                    {/* PERIOD SELECT — always visible, required before submit */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 150 }}>
                      <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-sub)', textTransform: 'uppercase', letterSpacing: '.4px' }}>
                        Period <span style={{ color: 'var(--danger)' }}>*</span>
                      </label>
                      <select
                        value={period}
                        onChange={e => setPeriod(e.target.value)}
                        className="tp-period-select"
                        style={{ borderColor: !period ? 'var(--danger)' : undefined }}
                      >
                        <option value="">— Select —</option>
                        {PERIOD_OPTIONS.map(p => (
                          <option key={p} value={p}>
                            {p.charAt(0).toUpperCase() + p.slice(1)}
                          </option>
                        ))}
                      </select>
                      {!period && (
                        <span style={{ fontSize: 11, color: 'var(--danger)' }}>
                          Required
                        </span>
                      )}
                    </div>
                  </div>

                  {msg && (
                    <div className={`alert ${msg.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>
                      {msg}
                    </div>
                  )}

                  {/* ── Score tiles ── */}
                  {gradingColumns.length === 0 ? (
                    <p className="tp-empty">No grading columns in template.</p>
                  ) : (
                    <div className="tp-score-list">
                      {gradingColumns.map((col, idx) => {
                        const isActive = activeCol === col;
                        const val      = scores[col];
                        const hasValue = val !== undefined && val !== '';
                        return (
                          <div
                            key={col}
                            className={`tp-score-tile${isActive ? ' active' : ''}${hasValue ? ' filled' : ''}`}
                          >
                            <div
                              className="tp-score-tile-head"
                              onClick={() => setActiveCol(isActive ? null : col)}
                            >
                              <span className="tp-score-col-name">{col}</span>
                              <div className="tp-score-tile-right">
                                {hasValue && !isActive && (
                                  <span className="tp-score-value">{val}</span>
                                )}
                                <span className="tp-score-chevron">
                                  {isActive ? '▲' : '▼'}
                                </span>
                              </div>
                            </div>

                            {isActive && (
                              <div className="tp-score-input-area">
                                <input
                                  type="number"
                                  min="0" max="100" step="0.5"
                                  autoFocus
                                  value={val ?? ''}
                                  onChange={e => setScores({ ...scores, [col]: e.target.value })}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      setActiveCol(gradingColumns[idx + 1] || null);
                                    }
                                  }}
                                  placeholder="0 – 100"
                                  className="tp-score-input"
                                />
                                <div className="tp-score-actions">
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => setActiveCol(gradingColumns[idx + 1] || null)}
                                  >
                                    {idx < gradingColumns.length - 1 ? 'Next →' : 'Done ✓'}
                                  </button>
                                  {hasValue && (
                                    <button
                                      type="button"
                                      className="tp-clear-btn"
                                      onClick={() => {
                                        const u = { ...scores };
                                        delete u[col];
                                        setScores(u);
                                      }}
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ── Submit bar ── */}
                  <div className="tp-submit-bar">
                    <span className="tp-submit-count">
                      {filledCount}/{gradingColumns.length} scores
                      {period && <> · {period.charAt(0).toUpperCase() + period.slice(1)}</>}
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={loading || filledCount === 0 || !period}
                      onClick={handleSubmit}
                      title={!period ? 'Select a period first' : ''}
                    >
                      {loading
                        ? 'Saving…'
                        : submittedIds.has(selected.id)
                          ? 'Update'
                          : 'Submit Grade'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════ SUBMITTED TAB ════════════════════════ */}
      {tab === 'submitted' && (
        <div>
          {subjects.length > 1 && (
            <div className="tp-filters" style={{ marginBottom: 12 }}>
              <div className="tp-filter-group">
                <span className="tp-filter-label">Filter</span>
                <div className="tp-pills">
                  <button
                    type="button"
                    className={`tp-pill${!selectedSubject ? ' active' : ''}`}
                    onClick={() => setSelectedSubject('')}
                  >
                    All
                  </button>
                  {subjects.map(s => (
                    <button
                      key={s}
                      type="button"
                      className={`tp-pill${selectedSubject === s ? ' active' : ''}`}
                      onClick={() => setSelectedSubject(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {myGrades.length === 0 ? (
            <div className="tp-empty-state">No grades submitted yet.</div>
          ) : (
            <div className="tp-submitted-list">
              {myGrades
                .filter(g => !selectedSubject || g.subject === selectedSubject)
                .map(g => {
                  const stu = students.find(s => s.id === g.studentId);
                  return (
                    <div key={g.id} className="tp-submitted-card">
                      <div className="tp-submitted-top">
                        <span className="tp-submitted-name">{g.studentName}</span>
                        <span className="tp-submitted-total">{g.total ?? '—'}</span>
                      </div>
                      <div className="tp-submitted-meta">
                        <span className="tp-subj-tag">{g.subject}</span>
                        {g.period && (
                          <span>{g.period.charAt(0).toUpperCase() + g.period.slice(1)}</span>
                        )}
                        {stu?.className && <span>{stu.className}</span>}
                      </div>
                      {gradingColumns.length > 0 && (
                        <div className="tp-submitted-scores">
                          {gradingColumns.map(col => (
                            <div key={col} className="tp-submitted-score-item">
                              <span className="tp-submitted-score-label">{col}</span>
                              <span className="tp-submitted-score-val">
                                {g.scores?.[col] ?? '—'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}