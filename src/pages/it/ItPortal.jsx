import { useState, useEffect } from 'react';
import {
  itCreateSponsor, itGetSponsors,
  itCreateTeacher, itGetTeachers,
  itAssignTeacher, itUnassignTeacher,
  itGetTeachersForSponsor,
} from '../../api';

const GRADE_LEVELS = Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`);

export default function ItPortal() {
  const [tab, setTab]             = useState('sponsors');
  const [sponsors, setSponsors]   = useState([]);
  const [teachers, setTeachers]   = useState([]);
  const [msg, setMsg]             = useState('');
  const [loading, setLoading]     = useState(false);

  const [sponsorForm, setSponsorForm] = useState({ fullName: '', username: '', password: '', gradeLevels: [] });
  const [teacherForm, setTeacherForm] = useState({ fullName: '', username: '', password: '', subjects: '' });

  const [selectedSponsor, setSelectedSponsor]   = useState(null);
  const [assignedTeachers, setAssignedTeachers] = useState([]);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    const [sRes, tRes] = await Promise.all([
      itGetSponsors().catch(() => ({ data: [] })),
      itGetTeachers().catch(() => ({ data: [] })),
    ]);
    setSponsors(sRes.data);
    setTeachers(tRes.data);
  };

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };

  const toggleGradeLevel = (grade) => {
    setSponsorForm(prev => {
      const already = prev.gradeLevels.includes(grade);
      return {
        ...prev,
        gradeLevels: already
          ? prev.gradeLevels.filter(g => g !== grade)
          : [...prev.gradeLevels, grade],
      };
    });
  };

  const handleCreateSponsor = async (e) => {
    e.preventDefault();
    if (sponsorForm.gradeLevels.length === 0) {
      flash('Error: Please select at least one grade level.');
      return;
    }
    setLoading(true);
    try {
      // Send gradeLevels as comma-separated string for backend compatibility,
      // or adjust to array depending on your API contract.
      await itCreateSponsor({ ...sponsorForm, gradeLevel: sponsorForm.gradeLevels.join(',') });
      flash('Sponsor account created.');
      setSponsorForm({ fullName: '', username: '', password: '', gradeLevels: [] });
      loadAll();
    } catch (err) {
      flash('Error: ' + (err.response?.data?.message || 'Failed'));
    } finally { setLoading(false); }
  };

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await itCreateTeacher({ ...teacherForm, subject: teacherForm.subjects });
      flash('Teacher account created.');
      setTeacherForm({ fullName: '', username: '', password: '', subjects: '' });
      loadAll();
    } catch (err) {
      flash('Error: ' + (err.response?.data?.message || 'Failed'));
    } finally { setLoading(false); }
  };

  const openAssignPanel = async (sponsor) => {
    setSelectedSponsor(sponsor);
    const res = await itGetTeachersForSponsor(sponsor.id).catch(() => ({ data: [] }));
    setAssignedTeachers(res.data);
  };

  const handleAssign = async (teacherId) => {
    await itAssignTeacher({ sponsorId: selectedSponsor.id, teacherId });
    const res = await itGetTeachersForSponsor(selectedSponsor.id);
    setAssignedTeachers(res.data);
  };

  const handleUnassign = async (teacherId) => {
    await itUnassignTeacher({ sponsorId: selectedSponsor.id, teacherId });
    const res = await itGetTeachersForSponsor(selectedSponsor.id);
    setAssignedTeachers(res.data);
  };

  const sortedSponsors = [...sponsors].sort((a, b) => {
    const aFirst = parseInt((a.gradeLevel || '').split(',')[0].replace('Grade ', '') || 0);
    const bFirst = parseInt((b.gradeLevel || '').split(',')[0].replace('Grade ', '') || 0);
    return aFirst - bFirst;
  });

  const assignedIds = new Set(assignedTeachers.map(t => t.id));

  const TABS = [
    ['sponsors', `Sponsors (${sponsors.length})`],
    ['teachers', `Teachers (${teachers.length})`],
    ['assign',   'Assignments'],
  ];

  // Helper: render grade level badges (supports comma-separated string or array)
  const renderGradeBadges = (gradeLevel) => {
    if (!gradeLevel) return null;
    const grades = Array.isArray(gradeLevel) ? gradeLevel : gradeLevel.split(',').map(g => g.trim());
    return grades.map(g => (
      <span key={g} className="badge badge-info" style={{ marginRight: 4 }}>{g}</span>
    ));
  };

  // Helper: render subject badges (supports comma-separated string)
  const renderSubjectBadges = (subject) => {
    if (!subject) return null;
    return subject.split(',').map(s => s.trim()).filter(Boolean).map(s => (
      <span key={s} style={{
        display: 'inline-block', marginRight: 4, marginBottom: 2,
        background: '#eef2ff', color: '#4338ca',
        borderRadius: 4, padding: '1px 7px', fontSize: 12, fontWeight: 500,
      }}>{s}</span>
    ));
  };

  return (
    <div>
      <div className="page-header">
        <h1>Accounts & Assignments</h1>
        <p>Create sponsor and teacher accounts and assign teachers to their grade classes.</p>
      </div>

      {msg && (
        <div className={`alert ${msg.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>{msg}</div>
      )}

      <div className="toolbar">
        {TABS.map(([key, label]) => (
          <button key={key} className={`btn ${tab === key ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {/* SPONSORS TAB */}
      {tab === 'sponsors' && (
        <div>
          <div className="card">
            <h2>Create Sponsor Account</h2>
            <form onSubmit={handleCreateSponsor}>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input type="text" value={sponsorForm.fullName}
                    onChange={e => setSponsorForm({ ...sponsorForm, fullName: e.target.value })} required />
                </div>
              </div>

              <div className="form-group">
                <label>Grade Level(s) * <span style={{ fontWeight: 400, fontSize: 12, color: '#888' }}>— select one or more</span></label>
                <div style={{
                  display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6,
                  padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 6, background: '#fafafa',
                }}>
                  {GRADE_LEVELS.map(g => {
                    const selected = sponsorForm.gradeLevels.includes(g);
                    return (
                      <button
                        type="button"
                        key={g}
                        onClick={() => toggleGradeLevel(g)}
                        style={{
                          padding: '5px 13px', borderRadius: 20, fontSize: 13, cursor: 'pointer',
                          border: selected ? '2px solid #3b82f6' : '1px solid #cbd5e0',
                          background: selected ? '#dbeafe' : '#fff',
                          color: selected ? '#1d4ed8' : '#4a5568',
                          fontWeight: selected ? 600 : 400,
                          transition: 'all 0.15s',
                        }}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
                {sponsorForm.gradeLevels.length > 0 && (
                  <small style={{ color: '#3b82f6', fontSize: 12, marginTop: 4, display: 'block' }}>
                    Selected: {sponsorForm.gradeLevels.join(', ')}
                  </small>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Username *</label>
                  <input type="text" value={sponsorForm.username}
                    onChange={e => setSponsorForm({ ...sponsorForm, username: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Password *</label>
                  <input type="password" value={sponsorForm.password}
                    onChange={e => setSponsorForm({ ...sponsorForm, password: e.target.value })} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>Create Sponsor</button>
            </form>
          </div>

          <div className="card">
            <h2>Sponsor Accounts</h2>
            {sponsors.length === 0 ? <p style={{ color: '#888' }}>No sponsors yet.</p> : (
              <table>
                <thead><tr><th>Full Name</th><th>Grade Level(s)</th><th>Username</th></tr></thead>
                <tbody>
                  {sortedSponsors.map(s => (
                    <tr key={s.id}>
                      <td>{s.fullName}</td>
                      <td>{renderGradeBadges(s.gradeLevel)}</td>
                      <td style={{ color: '#888', fontSize: 13 }}>{s.username}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TEACHERS TAB */}
      {tab === 'teachers' && (
        <div>
          <div className="card">
            <h2>Create Teacher Account</h2>
            <form onSubmit={handleCreateTeacher}>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input type="text" value={teacherForm.fullName}
                    onChange={e => setTeacherForm({ ...teacherForm, fullName: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Subject(s) (comma-separated) *</label>
                  <input
                    type="text"
                    value={teacherForm.subjects}
                    placeholder="e.g. Mathematics, Physics"
                    onChange={e => setTeacherForm({ ...teacherForm, subjects: e.target.value })}
                    required
                  />
                  <small style={{ color: '#888', fontSize: 12 }}>
                    Enter one or more subjects separated by commas.
                  </small>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Username *</label>
                  <input type="text" value={teacherForm.username}
                    onChange={e => setTeacherForm({ ...teacherForm, username: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Password *</label>
                  <input type="password" value={teacherForm.password}
                    onChange={e => setTeacherForm({ ...teacherForm, password: e.target.value })} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>Create Teacher</button>
            </form>
          </div>

          <div className="card">
            <h2>Teacher Accounts</h2>
            {teachers.length === 0 ? <p style={{ color: '#888' }}>No teachers yet.</p> : (
              <table>
                <thead><tr><th>Full Name</th><th>Subject(s)</th><th>Username</th></tr></thead>
                <tbody>
                  {teachers.map(t => (
                    <tr key={t.id}>
                      <td>{t.fullName}</td>
                      <td>{renderSubjectBadges(t.subject)}</td>
                      <td style={{ color: '#888', fontSize: 13 }}>{t.username}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ASSIGNMENTS TAB */}
      {tab === 'assign' && (
        <div style={{ display: 'grid', gridTemplateColumns: selectedSponsor ? '1fr 1.4fr' : '1fr', gap: 20 }}>
          <div className="card">
            <h2>Select a Sponsor</h2>
            <p style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>Click a sponsor to manage their teachers.</p>
            {sponsors.length === 0 && <p style={{ color: '#888' }}>No sponsors created yet.</p>}
            {sortedSponsors.map(s => (
              <div key={s.id} onClick={() => openAssignPanel(s)} style={{
                padding: '10px 14px', borderRadius: 6, cursor: 'pointer', marginBottom: 6,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                background: selectedSponsor?.id === s.id ? '#ebf8ff' : '#fff',
                border: `1px solid ${selectedSponsor?.id === s.id ? '#90cdf4' : '#e2e8f0'}`,
              }}>
                <span style={{ fontWeight: 500 }}>{s.fullName}</span>
                <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {renderGradeBadges(s.gradeLevel)}
                </span>
              </div>
            ))}
          </div>

          {selectedSponsor && (
            <div className="card">
              <h2>
                {selectedSponsor.fullName}
                <span style={{ fontWeight: 400, fontSize: 13, color: '#888', marginLeft: 8 }}>
                  — {Array.isArray(selectedSponsor.gradeLevel)
                      ? selectedSponsor.gradeLevel.join(', ')
                      : selectedSponsor.gradeLevel}
                </span>
              </h2>
              <p style={{ fontSize: 13, color: '#666', marginBottom: 16 }}>
                Assign or remove teachers for this class.
              </p>
              {teachers.length === 0 && <p style={{ color: '#888' }}>No teachers created yet.</p>}
              {teachers.map(t => {
                const isAssigned = assignedIds.has(t.id);
                return (
                  <div key={t.id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 12px', marginBottom: 6, borderRadius: 6,
                    background: isAssigned ? '#f0fff4' : '#fafafa',
                    border: `1px solid ${isAssigned ? '#c6f6d5' : '#e2e8f0'}`,
                  }}>
                    <div>
                      <div style={{ fontWeight: 500 }}>{t.fullName}</div>
                      <div style={{ marginTop: 3 }}>{renderSubjectBadges(t.subject)}</div>
                    </div>
                    <button className={`btn btn-sm ${isAssigned ? 'btn-danger' : 'btn-success'}`}
                      onClick={() => isAssigned ? handleUnassign(t.id) : handleAssign(t.id)}>
                      {isAssigned ? 'Remove' : 'Assign'}
                    </button>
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