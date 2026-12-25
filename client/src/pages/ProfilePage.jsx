import { useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    college: user?.profile?.college || '',
    branch: user?.profile?.branch || '',
    graduationYear: user?.profile?.graduationYear || 2027,
    phone: user?.profile?.phone || '',
    bio: user?.profile?.bio || '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put(`/users/${user.id}`, {
        name: profileForm.name,
        profile: {
          college: profileForm.college,
          branch: profileForm.branch,
          graduationYear: Number(profileForm.graduationYear),
          phone: profileForm.phone,
          bio: profileForm.bio,
        },
      });
      updateUser(res.user);
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '' });
      showToast('Password changed successfully', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 860 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Profile &amp; Account Settings</h1>
          <p className="page-subtitle">{user?.email} · Role: <strong>{user?.role}</strong></p>
        </div>
      </div>

      <form onSubmit={saveProfile} className="card">
        <h3 className="section-heading">Personal Details</h3>
        <div className="grid grid-2">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-input" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label className="form-label">College / University</label>
            <input className="form-input" value={profileForm.college} onChange={(e) => setProfileForm({ ...profileForm, college: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Branch / Degree</label>
            <input className="form-input" value={profileForm.branch} onChange={(e) => setProfileForm({ ...profileForm, branch: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Graduation Year</label>
            <input type="number" className="form-input" value={profileForm.graduationYear} onChange={(e) => setProfileForm({ ...profileForm, graduationYear: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input className="form-input" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Short Bio</label>
          <textarea className="form-textarea" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} />
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={15} /> {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </form>

      <form onSubmit={changePassword} className="card">
        <h3 className="section-heading"><span><KeyRound size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Change Password</span></h3>
        <div className="grid grid-2">
          <div className="form-group">
            <label className="form-label">Current Password</label>
            <input type="password" className="form-input" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <input type="password" className="form-input" required minLength={6} value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
          </div>
        </div>
        <button type="submit" className="btn btn-outline">Update Password</button>
      </form>
    </div>
  );
}
