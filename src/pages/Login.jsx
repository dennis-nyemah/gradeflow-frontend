import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login } from '../api';
import { useAuth } from '../AuthContext';
import logo from '../assets/GradeFlow.png';

export default function Login() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginUser } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await login(form);
      const { token, ...user } = res.data;
      loginUser(user, token);
      navigate(user.role === 'SPONSOR' ? '/sponsor' : '/teacher');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-box">

        <div style={{ marginBottom: '32px' }}>
          <img src={logo} alt="GradeFlow" style={{ width: '185px', display: 'block', marginBottom: '-42px' }} />
          <p style={{
            margin: '0',
            fontSize: '8px',
            fontWeight: '500',
            letterSpacing: '1px',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,.5)',
            paddingLeft: '30px'
            }}>
            — A Grading Assistant —
          </p>
       </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
              placeholder="Enter your username"
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="Enter your password"
              required
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '50px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,.1)' }} />
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,.25)', whiteSpace: 'nowrap' }}>
              secure access
            </span>
            <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,.1)' }} />
          </div>
          <p style={{ textAlign: 'center', fontSize: '12px', color: 'rgba(255,255,255,.3)', margin: 0 }}>
            Need access? Contact your <span style={{ color: 'rgba(78,142,247,.8)' }}>Administrator</span>
          </p>
        </div>

      </div>
    </div>
  );
}