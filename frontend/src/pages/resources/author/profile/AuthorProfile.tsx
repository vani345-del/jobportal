import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { fetchUserProfile, updateUserProfile } from '../../../../store/slices/profile/userSlice';
import { useToast } from '../../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../../store';
import { ChevronLeft, Upload, Trash2, Eye, EyeOff, Plus, X } from 'lucide-react';

const INDUSTRIES = [
  'Information & Technology',
  'Finance & Banking',
  'Healthcare & Medicine',
  'Education & Training',
  'Marketing & Advertising',
  'Human Resources',
  'Engineering',
  'Legal',
  'Media & Entertainment',
  'Retail & E-commerce',
  'Real Estate',
  'Non-profit',
  'Government & Public Sector',
  'Consulting',
  'Other',
];

// ── Toggle Switch ─────────────────────────────────────────────────────────────
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${value ? 'bg-panda-green' : 'bg-gray-200'}`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${value ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </button>
  );
}

// ── Section Card ──────────────────────────────────────────────────────────────
function Card({ title, subtitle, children }: { title?: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      {title && (
        <div className="mb-6">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

// ── Input ─────────────────────────────────────────────────────────────────────
function Input({
  label, value, onChange, placeholder, type = 'text', disabled,
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string; disabled?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-500 font-medium mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green/50 disabled:bg-gray-50 disabled:text-gray-400 transition"
      />
    </div>
  );
}

export default function AuthorProfile() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { getToken } = useAuth();
  const { showToast } = useToast();
  const { profile, status } = useSelector((s: RootState) => s.user);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  // ── Form state ─────────────────────────────────────────────────────────────
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [bio, setBio] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [extraEmails, setExtraEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [addingEmail, setAddingEmail] = useState(false);

  // Notification toggles (local state — extend with backend later)
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifWeekly, setNotifWeekly] = useState(true);
  const [notifApplicants, setNotifApplicants] = useState(true);
  const [notifMarketing, setNotifMarketing] = useState(false);

  const [saving, setSaving] = useState(false);

  // ── Load profile ───────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (token) dispatch(fetchUserProfile({ token }));
    })();
  }, [dispatch, getToken]);

  useEffect(() => {
    if (!profile) return;
    setFirstName(profile.firstName || '');
    setLastName(profile.lastName || '');
    setDisplayName(profile.preferredName || '');
    setProfessionalTitle(profile.currentPosition || '');
    setBio(profile.about || '');
    setCompanyName(profile.currentCompany || '');
    setIndustry(profile.industry || '');
    setLinkedinUrl(profile.linkedinUrl || '');
    setWebsiteUrl(profile.websiteUrl || '');
    setGithubUrl(profile.githubUrl || '');
    setAvatarPreview(profile.avatar || '');
  }, [profile]);

  // ── Avatar upload ──────────────────────────────────────────────────────────
  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('Please select an image file', 'error'); return; }
    if (file.size > 12 * 1024 * 1024) { showToast('Image must be under 12MB', 'error'); return; }

    setUploadingAvatar(true);
    try {
      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string;
      const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', uploadPreset);
      formData.append('folder', 'avatars');
      formData.append('public_id', `author-avatar-${Date.now()}`);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      const json = await res.json();
      const url: string = json.secure_url ?? json.url;

      setAvatarPreview(url);
      const token = await getToken();
      if (token) await dispatch(updateUserProfile({ token, data: { avatar: url } }));
      showToast('Profile picture updated', 'success');
    } catch {
      showToast('Failed to upload image', 'error');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleDeleteAvatar = async () => {
    setAvatarPreview('');
    const token = await getToken();
    if (token) await dispatch(updateUserProfile({ token, data: { avatar: '' } }));
    showToast('Profile picture removed', 'success');
  };

  // ── Save main form ─────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!firstName.trim()) { showToast('First name is required', 'error'); return; }
    setSaving(true);
    try {
      const token = await getToken();
      if (!token) return;
      await dispatch(updateUserProfile({
        token,
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          preferred_name: displayName.trim() || undefined,
          current_position: professionalTitle.trim() || undefined,
          about: bio.trim() || undefined,
          current_company: companyName.trim() || undefined,
          industry: industry || undefined,
          linkedin_url: linkedinUrl.trim() || undefined,
          website_url: websiteUrl.trim() || undefined,
          github_url: githubUrl.trim() || undefined,
        },
      }));
      showToast('Profile saved successfully', 'success');
    } catch {
      showToast('Failed to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const loading = status === 'loading' && !profile;

  // ── Initials fallback ──────────────────────────────────────────────────────
  const initials = [firstName[0], lastName[0]].filter(Boolean).join('').toUpperCase() || 'A';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F1E4]">
        <DashboardNavbar />
        <div className="flex items-center justify-center h-[80vh]">
          <div className="w-8 h-8 border-2 border-panda-green/30 border-t-panda-green rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />

      <div className="max-w-[860px] mx-auto px-4 sm:px-6 py-8">

        {/* Back link */}
        <button
          onClick={() => navigate('/author/resources/dashboard')}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition mb-6"
        >
          <ChevronLeft size={16} />
          Back to Dashboard
        </button>

        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Account</h1>
          <p className="text-sm text-gray-500 mt-1">Real time information and activities of your property</p>
        </div>

        <div className="flex flex-col gap-6">

          {/* ── Profile Picture ─────────────────────────────────────────── */}
          <Card>
            <div className="flex items-center gap-5">
              {/* Avatar */}
              <div className="relative">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Profile"
                    className="w-20 h-20 rounded-full object-cover border-2 border-gray-100"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-panda-green text-white flex items-center justify-center text-2xl font-black">
                    {initials}
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 rounded-full bg-white/70 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-panda-green/30 border-t-panda-green rounded-full animate-spin" />
                  </div>
                )}
              </div>

              {/* Info + buttons */}
              <div className="flex-1">
                <p className="text-base font-bold text-gray-900">Profile Picture</p>
                <p className="text-xs text-gray-400 mt-0.5">PNG, JPEG under 12MB</p>
                <div className="flex items-center gap-3 mt-3">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                  >
                    <Upload size={12} />
                    Upload New Picture
                  </button>
                  {avatarPreview && (
                    <button
                      type="button"
                      onClick={handleDeleteAvatar}
                      disabled={uploadingAvatar}
                      className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold border border-red-100 rounded-lg text-red-500 hover:bg-red-50 transition disabled:opacity-50"
                    >
                      <Trash2 size={12} />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarFile}
            />
          </Card>

          {/* ── Full Name ───────────────────────────────────────────────── */}
          <Card title="Full Name">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="First Name" value={firstName} onChange={setFirstName} placeholder="First Name" />
              <Input label="Last Name" value={lastName} onChange={setLastName} placeholder="Last Name" />
            </div>
          </Card>

          {/* ── Author Identity ─────────────────────────────────────────── */}
          <Card title="Author Identity" subtitle="This information appears on your published articles and profile cards">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Display Name"
                  value={displayName}
                  onChange={setDisplayName}
                  placeholder="e.g. Morgan Maxwell"
                />
                <Input
                  label="Professional Title"
                  value={professionalTitle}
                  onChange={setProfessionalTitle}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">
                  Author Bio
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="A short bio about you, your expertise and background…"
                  rows={4}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green/50 resize-none transition"
                />
              </div>
            </div>
          </Card>

          {/* ── Company Email ───────────────────────────────────────────── */}
          <Card title="Company Email" subtitle="Manage your account's email address for the invoice">
            <div className="flex flex-col gap-3">
              {/* Primary email (read-only) */}
              <div className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-2.5">
                <span className="text-panda-green">✉</span>
                <span className="text-sm text-gray-700 flex-1">{profile?.email ?? '—'}</span>
                <span className="text-xs font-semibold text-panda-green bg-emerald-50 px-2 py-0.5 rounded-md">Primary</span>
              </div>

              {/* Extra emails */}
              {extraEmails.map((em, i) => (
                <div key={i} className="flex items-center gap-3 border border-gray-200 rounded-xl px-4 py-2.5">
                  <span className="text-gray-400">✉</span>
                  <span className="text-sm text-gray-700 flex-1">{em}</span>
                  <button
                    type="button"
                    onClick={() => setExtraEmails(extraEmails.filter((_, j) => j !== i))}
                    className="text-gray-300 hover:text-red-400 transition"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {/* Add email */}
              {addingEmail ? (
                <div className="flex items-center gap-2">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Add email address"
                    className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green/50 transition"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newEmail.trim()) { setExtraEmails([...extraEmails, newEmail.trim()]); setNewEmail(''); }
                      setAddingEmail(false);
                    }}
                    className="px-4 py-2.5 text-xs font-bold bg-panda-green text-white rounded-xl hover:bg-panda-green/90 transition"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => { setAddingEmail(false); setNewEmail(''); }}
                    className="p-2.5 text-gray-400 hover:text-gray-600 transition"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingEmail(true)}
                  className="flex items-center gap-1.5 text-sm text-panda-green font-semibold hover:text-panda-green/80 transition self-end"
                >
                  <Plus size={14} />
                  Add Another email
                </button>
              )}
            </div>
          </Card>

          {/* ── Company Details ─────────────────────────────────────────── */}
          <Card title="Company Details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Company Name"
                value={companyName}
                onChange={setCompanyName}
                placeholder="e.g. Workflow Technologies"
              />
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">Industry</label>
                <select
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-panda-green/20 focus:border-panda-green/50 bg-white transition appearance-none"
                >
                  <option value="">Select Industry</option>
                  {INDUSTRIES.map((ind) => (
                    <option key={ind} value={ind}>{ind}</option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {/* ── Social Links ────────────────────────────────────────────── */}
          <Card title="Social Links" subtitle="These links will appear on your author profile and article cards">
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">LinkedIn Profile</label>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-panda-green/20 focus-within:border-panda-green/50 transition">
                  <span className="text-xs text-panda-green font-semibold shrink-0">in</span>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/your-profile"
                    className="flex-1 text-sm text-gray-800 placeholder-gray-300 focus:outline-none bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">Website / Portfolio</label>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-panda-green/20 focus-within:border-panda-green/50 transition">
                  <span className="text-xs text-gray-400 font-semibold shrink-0">🌐</span>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourwebsite.com"
                    className="flex-1 text-sm text-gray-800 placeholder-gray-300 focus:outline-none bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">GitHub Profile</label>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-panda-green/20 focus-within:border-panda-green/50 transition">
                  <span className="text-xs text-gray-500 font-bold shrink-0">GH</span>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/your-handle"
                    className="flex-1 text-sm text-gray-800 placeholder-gray-300 focus:outline-none bg-transparent"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* ── Save button ─────────────────────────────────────────────── */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-8 py-3 bg-gray-900 text-white font-black text-sm rounded-xl hover:bg-black transition shadow-sm disabled:opacity-60 flex items-center gap-2"
            >
              {saving && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>

          {/* ── Password ────────────────────────────────────────────────── */}
          <Card title="Password" subtitle="Modify your current Password">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Current password */}
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">Current Password</label>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-panda-green/20 focus-within:border-panda-green/50 transition">
                  <span className="text-gray-400 shrink-0">🔒</span>
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="flex-1 text-sm text-gray-800 placeholder-gray-300 focus:outline-none bg-transparent"
                  />
                  <button type="button" onClick={() => setShowCurrentPw((p) => !p)} className="text-gray-300 hover:text-gray-500 transition shrink-0">
                    {showCurrentPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
              {/* New password */}
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">New Password</label>
                <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-4 py-2.5 focus-within:ring-2 focus-within:ring-panda-green/20 focus-within:border-panda-green/50 transition">
                  <span className="text-gray-400 shrink-0">🔒</span>
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="flex-1 text-sm text-gray-800 placeholder-gray-300 focus:outline-none bg-transparent"
                  />
                  <button type="button" onClick={() => setShowNewPw((p) => !p)} className="text-gray-300 hover:text-gray-500 transition shrink-0">
                    {showNewPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={!currentPassword || !newPassword}
                onClick={() => {
                  showToast('Password change coming soon', 'info');
                  setCurrentPassword(''); setNewPassword('');
                }}
                className="px-6 py-2.5 bg-gray-900 text-white font-bold text-sm rounded-xl hover:bg-black transition shadow-sm disabled:opacity-40"
              >
                Update Password
              </button>
            </div>
          </Card>

          {/* ── Integrated Accounts ─────────────────────────────────────── */}
          <Card title="Integrated Accounts" subtitle="Manage your current integrated Account">
            <div className="flex flex-col gap-4">
              {/* Google */}
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full border border-gray-100 flex items-center justify-center bg-white shadow-xs shrink-0">
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-800">Google Account</p>
                  <p className="text-xs text-gray-400">to get information about their updates and verification send upon a email</p>
                </div>
                <span className="px-4 py-1.5 text-xs font-bold rounded-lg bg-panda-green text-white">Connected</span>
              </div>

              <div className="border-t border-gray-50" />

              {/* LinkedIn */}
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full border border-gray-100 flex items-center justify-center bg-[#0A66C2] shrink-0">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="white">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-800">LinkedIn Account</p>
                  <p className="text-xs text-gray-400">to get information about their updates and verification send upon a email</p>
                </div>
                <span className="px-4 py-1.5 text-xs font-bold rounded-lg bg-panda-green text-white">Connected</span>
              </div>
            </div>
          </Card>

          {/* ── Notifications ────────────────────────────────────────────── */}
          <Card title="Notifications" subtitle="Manage how you receive notifications">
            <div className="flex flex-col divide-y divide-gray-50">
              {[
                {
                  label: 'Email Notifications',
                  desc: 'to get information about their updates and verification send upon a email',
                  value: notifEmail, set: setNotifEmail,
                },
                {
                  label: 'Weekly Reports',
                  desc: 'Receive weekly summary of the application reports',
                  value: notifWeekly, set: setNotifWeekly,
                },
                {
                  label: 'Applicants Alerts',
                  desc: 'Get notified when applicants are submitted',
                  value: notifApplicants, set: setNotifApplicants,
                },
                {
                  label: 'Marketing Emails',
                  desc: 'Receive tips, news, and special offers',
                  value: notifMarketing, set: setNotifMarketing,
                },
              ].map(({ label, desc, value, set }) => (
                <div key={label} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
                  </div>
                  <Toggle value={value} onChange={set} />
                </div>
              ))}
            </div>
          </Card>

          {/* bottom spacer */}
          <div className="h-4" />
        </div>
      </div>
    </div>
  );
}
