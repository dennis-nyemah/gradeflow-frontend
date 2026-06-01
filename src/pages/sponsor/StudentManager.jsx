import { useState, useEffect } from 'react';
import { getSponsorStudents, addStudentsBulk, deleteStudent, getSponsorTeachers, getActiveTemplate } from '../../api';

export default function StudentManager() {
  const [students, setStudents]   = useState([]);
  const [teachers, setTeachers]   = useState([]);
  const [template, setTemplate]   = useState(null);
  const [tab, setTab]             = useState('students');
  const [bulkText, setBulkText]   = useState('');
  const [msg, setMsg]             = useState('');
  const [loading, setLoading]     = useState(false);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    const [sRes, tRes, tmplRes] = await Promise.all([
      getSponsorStudents().catch(() => ({ data: [] })),
      getSponsorTeachers().catch(() => ({ data: [] })),
      getActiveTemplate().catch(() => ({ data: null })),
    ]);
    setStudents(sRes.data);
    setTeachers(tRes.data);
    setTemplate(tmplRes.data);
  };

  const handleBulkAdd = async () => {
    const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
    const payload = lines.map(name => ({
      fullName: name,
      academicYear: template?.academicYear || '',
    }));
    setLoading(true);
    try {
      await addStudentsBulk(payload);
      setMsg(`${payload.length} student${payload.length !== 1 ? 's' : ''} added.`);
      setBulkText('');
      loadAll();
    } catch (err) {
      setMsg('Error: ' + (err.response?.data?.message || 'Failed'));
    } finally { setLoading(false); }
  };

  const handleDeleteStudent = async (id) => {
    if (!window.confirm('Delete this student?')) return;
    await deleteStudent(id);
    loadAll();
  };

  return (
    <div>
      <div className="page-header">
        <h1>Students & Teachers</h1>
        <p>Manage your class students. Teachers are assigned to your class by Administration.</p>
      </div>

      {!template && <div className="alert alert-info">No active template yet. Create a grade sheet template first.</div>}
      {msg && <div className={`alert ${msg.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>{msg}</div>}

      <div className="toolbar">
        <button className={`btn ${tab === 'students' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('students')}>
          Students ({students.length})
        </button>
        <button className={`btn ${tab === 'teachers' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('teachers')}>
          Teachers ({teachers.length})
        </button>
      </div>

      {tab === 'students' && (
        <div>
          <div className="card">
            <h2>Add Student(s)</h2>
            <p style={{ fontSize: 13, color: '#666', marginBottom: 10 }}>
              Enter one student name per line to add a single student or multiple at once.
            </p>
            <textarea
              value={bulkText}
              onChange={e => setBulkText(e.target.value)}
              placeholder={"John Smith\nMary Johnson\nJames Brown"}
              style={{ minHeight: 120 }}
            />
            <button
              className="btn btn-primary"
              style={{ marginTop: 10 }}
              onClick={handleBulkAdd}
              disabled={!bulkText.trim() || loading}>
              {loading ? 'Adding...' : 'Add Student(s)'}
            </button>
          </div>

          <div className="card">
            <h2>Student List</h2>
            {students.length === 0 ? <p style={{ color: '#888' }}>No students added yet.</p> : (
              <table>
                <thead>
                  <tr><th>#</th><th>Full Name</th><th></th></tr>
                </thead>
                <tbody>
                  {students.map((s, i) => (
                    <tr key={s.id}>
                      <td style={{ width: 40, color: '#888' }}>{i + 1}</td>
                      <td>{s.fullName}</td>
                      <td style={{ width: 80 }}>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteStudent(s.id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'teachers' && (
        <div className="card">
          <h2>Assigned Teachers</h2>
          {teachers.length === 0 ? (
            <p style={{ color: '#888' }}>No teachers have been assigned to your class yet. Contact IT administration.</p>
          ) : (
            <table>
              <thead><tr><th>Name</th><th>Subject</th></tr></thead>
              <tbody>
                {teachers.map((t, i) => (
                  <tr key={i}>
                    <td>{t.fullName}</td>
                    <td>{t.subject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}