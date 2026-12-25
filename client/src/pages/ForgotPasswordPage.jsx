import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../components/Toast';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  const requestReset = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/forgot-password', { email }, { auth: false });
      if (res.devResetToken) {
        setDevToken(res.devResetToken);
        setToken(res.devResetToken);
      }
      showToast(res.message, 'info');
      setStep('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/reset-password', { token, newPassword }, { auth: false });
      showToast(res.message, 'success');
      setStep('done');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '40px auto' }}>
      <div className="card" style={{ padding: 28, borderRadius: 20 }}>
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <KeyRound size={28} color="var(--primary)" />
          <h1 style={{ margin: '8px 0 4px', fontSize: '1.4rem', color: 'var(--primary)' }}>Password Recovery</h1>
        </div>

        {error && <div className="alert alert-danger" style={{ marginBottom: 12 }}>{error}</div>}

        {step === 'request' && (
          <form onSubmit={requestReset}>
            <div className="form-group">
              <label className="form-label">Registered Email</label>
              <input
                type="email"
                className="form-input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Generating…' : 'Generate Reset Token'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={confirmReset}>
            {devToken && (
              <div className="alert alert-info" style={{ marginBottom: 12, wordBreak: 'break-all' }}>
                <div>
                  <strong>Demo Mode Reset Token:</strong> <code className="mono">{devToken}</code>
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Reset Token</label>
              <input
                type="text"
                className="form-input mono"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input
                type="password"
                className="form-input"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Updating…' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div style={{ textAlign: 'center' }}>
            <div className="alert alert-success" style={{ marginBottom: 16 }}>
              Your password has been reset successfully.
            </div>
            <Link to="/login" className="btn btn-primary btn-block">Back to Login</Link>
          </div>
        )}
      </div>
    </div>
  );
}
