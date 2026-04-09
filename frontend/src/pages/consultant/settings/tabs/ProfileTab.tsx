import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  MapPin,
  Building2,
  Plus,
  Edit2,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Camera,
  Video,
  Link2,
  Link2Off,
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { getApiUrl } from '../../../../config/api';
import WorkExperienceModal from '../modals/WorkExperienceModal';
import type { WorkExperience } from '../modals/WorkExperienceModal';

interface ProfileTabProps {
  onShowAvailability: () => void;
}

const ProfileTab: React.FC<ProfileTabProps> = ({ onShowAvailability }) => {
  const { getToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [experiences, setExperiences] = useState<WorkExperience[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bio, setBio] = useState('');
  const [updatingAccount, setUpdatingAccount] = useState(false);
  const [accountSuccess, setAccountSuccess] = useState(false);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleStatus, setGoogleStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [googleStatusMsg, setGoogleStatusMsg] = useState('');

  useEffect(() => {
    fetchProfile();
    fetchGoogleStatus();
  }, []);

  useEffect(() => {
    const gcalParam = searchParams.get('google_calendar');
    const reason = searchParams.get('reason');

    if (gcalParam === 'connected') {
      setGoogleConnected(true);
      setGoogleStatus('success');
      setGoogleStatusMsg('Google Calendar connected successfully!');
      const next = new URLSearchParams(searchParams);
      next.delete('google_calendar');
      next.delete('reason');
      setSearchParams(next, { replace: true });
      return;
    }

    if (gcalParam === 'error') {
      setGoogleStatus('error');
      setGoogleStatusMsg(
        reason ? decodeURIComponent(reason) : 'Failed to connect Google Calendar. Please try again.',
      );
      const next = new URLSearchParams(searchParams);
      next.delete('google_calendar');
      next.delete('reason');
      setSearchParams(next, { replace: true });
    }
  }, []);

  const fetchGoogleStatus = async () => {
    try {
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/google-calendar/status'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      setGoogleConnected(Boolean(res.data.connected));
    } catch {
      setGoogleConnected(false);
    }
  };

  const handleGoogleConnect = async () => {
    try {
      setGoogleLoading(true);
      setGoogleStatus('idle');
      const token = await getToken();
      const res = await axios.get(getApiUrl('/api/google-calendar/connect-url'), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.data?.url) {
        throw new Error('No redirect URL returned from server.');
      }

      window.location.href = res.data.url;
    } catch (err: any) {
      setGoogleStatus('error');
      setGoogleStatusMsg(
        err.response?.data?.message || 'Could not initiate Google Calendar connection. Please try again.',
      );
      setGoogleLoading(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    if (
      !window.confirm(
        'Are you sure you want to disconnect your Google Calendar? New bookings will not automatically get a Google Meet link.',
      )
    ) {
      return;
    }

    try {
      setGoogleLoading(true);
      setGoogleStatus('idle');
      const token = await getToken();
      await axios.post(
        getApiUrl('/api/google-calendar/disconnect'),
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setGoogleConnected(false);
      setGoogleStatus('success');
      setGoogleStatusMsg('Google Calendar disconnected.');
    } catch (err: any) {
      setGoogleStatus('error');
      setGoogleStatusMsg(err.response?.data?.message || 'Failed to disconnect. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const response = await axios.get(getApiUrl('/api/consultations/consultant/profile'), {
        headers: { Authorization: `Bearer ${token}` },
      });

      setProfile(response.data);
      setFirstName(response.data.consultant?.first_name || '');
      setLastName(response.data.consultant?.last_name || '');
      setBio(response.data.about_me || '');

      if (response.data.carrer_journey) {
        const journey =
          typeof response.data.carrer_journey === 'string'
            ? JSON.parse(response.data.carrer_journey)
            : response.data.carrer_journey;
        setExperiences(Array.isArray(journey) ? journey : []);
      } else {
        setExperiences([]);
      }

      setError(null);
    } catch (err) {
      console.error('Error fetching profile:', err);
      setError('Failed to load consultant profile data.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setUpdatingAccount(true);
      setAccountSuccess(false);
      const token = await getToken();

      await axios.patch(
        getApiUrl('/api/users/me'),
        {
          first_name: firstName,
          last_name: lastName,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      await axios.post(
        getApiUrl('/api/consultations/consultant/profile'),
        {
          about_me: bio,
          journey_through_resume: profile?.journey_through_resume,
          carrer_journey:
            typeof profile?.carrer_journey === 'string'
              ? profile.carrer_journey
              : JSON.stringify(profile?.carrer_journey || []),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setAccountSuccess(true);
      setTimeout(() => setAccountSuccess(false), 3000);
      setError(null);
    } catch (err: any) {
      console.error('Error updating account:', err);
      setError(err.response?.data?.message || 'Failed to update account details.');
    } finally {
      setUpdatingAccount(false);
    }
  };

  const handleAvatarClick = () => {
    if (isAvatarUploading) return;
    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Invalid file type. Please upload an image.');
      event.target.value = '';
      return;
    }

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      setError('Cloud configuration error. Please contact support.');
      event.target.value = '';
      return;
    }

    try {
      setIsAvatarUploading(true);
      setError(null);

      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', uploadPreset);

      const uploadResponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload image');
      }

      const data = await uploadResponse.json();
      const imageUrl = data.secure_url;

      const token = await getToken();
      await axios.patch(
        getApiUrl('/api/users/me'),
        { avatar: imageUrl },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setProfile((prev: any) => ({
        ...prev,
        consultant: {
          ...prev?.consultant,
          avatar: imageUrl,
        },
      }));
    } catch (err) {
      console.error('Avatar upload failed:', err);
      setError('Failed to upload profile picture.');
    } finally {
      setIsAvatarUploading(false);
      event.target.value = '';
    }
  };

  const saveExperiences = async (updatedExperiences: WorkExperience[]) => {
    try {
      setSaving(true);
      const token = await getToken();

      await axios.post(
        getApiUrl('/api/consultations/consultant/profile'),
        {
          about_me: bio,
          journey_through_resume: profile?.journey_through_resume,
          carrer_journey: JSON.stringify(updatedExperiences),
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setExperiences(updatedExperiences);
      setProfile((prev: any) => ({
        ...prev,
        carrer_journey: updatedExperiences,
        about_me: bio,
      }));
      setIsModalOpen(false);
      setEditingIndex(null);
      setError(null);
    } catch (err: any) {
      console.error('Error saving experiences:', err);
      setError(err.response?.data?.message || 'Failed to save work experience.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExperience = (newExp: WorkExperience) => {
    const updated = [...experiences, newExp];
    saveExperiences(updated);
  };

  const handleEditExperience = (updatedExp: WorkExperience) => {
    if (editingIndex === null) return;
    const updated = [...experiences];
    updated[editingIndex] = updatedExp;
    saveExperiences(updated);
  };

  const handleDeleteExperience = (index: number) => {
    if (!window.confirm('Are you sure you want to delete this work experience?')) {
      return;
    }

    const updated = experiences.filter((_, i) => i !== index);
    saveExperiences(updated);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] bg-white rounded-[20px] border border-gray-100 p-8 shadow-sm">
        <Loader2 className="w-12 h-12 text-[#009A66] animate-spin mb-4" />
        <p className="text-gray-500 font-medium">Loading profile settings...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="bg-white rounded-[20px] p-8 shadow-sm border border-gray-100">
        <form onSubmit={handleUpdateAccount}>
          <div className="mb-8 flex justify-between items-center">
            <div>
              <h2 className="text-[22px] font-bold text-gray-900 mb-1">Account</h2>
              <p className="text-gray-500 text-[15px]">Real-time profile details for your consultation account</p>
            </div>
            <button
              type="submit"
              disabled={updatingAccount}
              className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 transform active:scale-95 ${
                accountSuccess
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700'
              }`}
            >
              {updatingAccount ? <Loader2 size={16} className="animate-spin" /> : accountSuccess ? <CheckCircle2 size={16} /> : null}
              {updatingAccount ? 'Saving...' : accountSuccess ? 'Saved!' : 'Save Changes'}
            </button>
          </div>

          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-5">
              <div className="relative group cursor-pointer" onClick={handleAvatarClick}>
                <div className="w-24 h-24 rounded-full overflow-hidden shadow-sm border-2 border-white relative">
                  {profile?.consultant?.avatar ? (
                    <img
                      src={profile.consultant.avatar}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                      <Camera className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                  {isAvatarUploading && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Loader2 className="w-8 h-8 text-white animate-spin" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="w-8 h-8 text-white" />
                  </div>
                </div>
                <input
                  type="file"
                  ref={avatarInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleAvatarChange}
                />
              </div>
              <div>
                <h3 className="text-[22px] font-bold text-gray-900 mb-1">Profile Picture</h3>
                <p className="text-gray-500 text-sm">PNG, JPEG under 12MB</p>
              </div>
            </div>
            <button
              type="button"
              className="px-5 py-2 rounded-full text-white font-medium text-sm transition-colors hover:opacity-90 shadow-md transform active:scale-95 bg-[#009A66]"
              onClick={onShowAvailability}
            >
              Set Your Availability
            </button>
          </div>

          <div className="mb-8">
            <h3 className="text-[18px] font-bold text-gray-900 mb-4">Full Name</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[13px] text-gray-700 font-medium mb-2">First Name</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-gray-200 text-gray-900 text-[15px] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-gray-50/30"
                />
              </div>
              <div>
                <label className="block text-[13px] text-gray-700 font-medium mb-2">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-gray-200 text-gray-900 text-[15px] focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all bg-gray-50/30"
                />
              </div>
            </div>
          </div>

          <div className="mb-8">
            <div className="mb-4">
              <h3 className="text-[18px] font-bold text-gray-900 mb-1">Contact Email</h3>
              <p className="text-gray-500 text-[15px]">Manage your account email for consultation updates</p>
            </div>

            <label className="block text-[13px] text-gray-700 font-medium mb-2">Email</label>
            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <div className="relative flex-1 w-full">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-[18px] w-[18px] text-gray-500" />
                </div>
                <input
                  type="email"
                  readOnly
                  value={profile?.consultant?.email || ''}
                  className="w-full pl-11 pr-4 py-3 rounded-lg border border-gray-200 text-gray-900 text-[15px] focus:outline-none bg-gray-100 cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[13px] text-gray-700 font-medium mb-2">Bio</label>
            <textarea
              className="w-full px-4 py-4 rounded-xl border border-gray-200 text-gray-700 text-[15px] leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all min-h-[160px] bg-gray-50/30"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        </form>
      </section>

      <section className="bg-white rounded-[20px] p-8 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5E9] flex items-center justify-center">
              <Video className="w-5 h-5 text-[#009A66]" />
            </div>
            <div>
              <h2 className="text-[22px] font-bold text-gray-900 mb-0.5">Google Calendar & Meet</h2>
              <p className="text-gray-500 text-[14px]">
                Connect your Google account so a Google Meet link is automatically generated for every confirmed booking.
              </p>
            </div>
          </div>

          {googleConnected ? (
            <button
              onClick={handleGoogleDisconnect}
              disabled={googleLoading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-red-200 text-red-500 font-bold text-sm hover:bg-red-50 transition-all transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {googleLoading ? <Loader2 size={16} className="animate-spin" /> : <Link2Off size={16} />}
              Disconnect
            </button>
          ) : (
            <button
              onClick={handleGoogleConnect}
              disabled={googleLoading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold text-sm shadow-lg shadow-emerald-100 hover:opacity-90 transition-all transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap bg-[#009A66]"
            >
              {googleLoading ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
              Connect Google Calendar
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold ${
              googleConnected ? 'bg-[#E8F5E9] text-[#009A66]' : 'bg-gray-100 text-gray-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${googleConnected ? 'bg-[#009A66]' : 'bg-gray-400'}`} />
            {googleConnected ? 'Connected' : 'Not connected'}
          </div>
          {googleConnected && (
            <span className="text-gray-400 text-sm">
              Google Meet links will be auto-generated for all new confirmed bookings.
            </span>
          )}
        </div>

        {googleStatus === 'success' && (
          <div className="mt-4 flex items-center gap-2 bg-emerald-50 border border-emerald-100 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
            <CheckCircle2 size={16} />
            {googleStatusMsg}
          </div>
        )}
        {googleStatus === 'error' && (
          <div className="mt-4 flex items-center gap-2 bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl text-sm font-medium">
            <AlertCircle size={16} />
            {googleStatusMsg}
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-6 gap-4">
          <div>
            <h2 className="text-[22px] font-bold text-gray-900 mb-1">Work Experience</h2>
            <p className="text-gray-500 text-[15px]">Share your work experience so job seekers can trust your profile.</p>
          </div>
          <button
            onClick={() => {
              setEditingIndex(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#009A66] text-white font-bold text-sm shadow-lg shadow-emerald-100 hover:bg-emerald-700 transition-all transform active:scale-95"
          >
            <Plus size={18} />
            Add Experience
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl flex items-center gap-3 text-sm">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {experiences.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-gray-200 rounded-[20px] p-12 text-center">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Building2 size={32} className="text-gray-300" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">No work experience added</h3>
            <p className="text-gray-500 text-sm mb-6">Highlight your professional background to build trust with clients.</p>
            <button onClick={() => setIsModalOpen(true)} className="text-[#009A66] font-bold text-sm hover:underline">
              + Add your first experience
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {experiences.map((exp, index) => (
              <div key={index} className="flex items-start gap-4">
                <div className="flex-1 bg-white border border-gray-200 rounded-[20px] p-6 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex flex-col sm:flex-row items-start gap-5">
                    <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-gray-50 rounded-xl border border-gray-100 shadow-sm mt-1 mx-auto sm:mx-0">
                      <Building2 size={24} className="text-[#009A66]" />
                    </div>

                    <div className="flex-1 text-center sm:text-left">
                      <h3 className="text-[20px] font-bold text-gray-900">{exp.job_role}</h3>
                      <p className="text-gray-700 text-[16px] mb-3">{exp.company_name}</p>

                      <div className="flex flex-col gap-2.5 mb-4">
                        {exp.location && (
                          <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-600 text-[14px]">
                            <div className="w-5 flex justify-center">
                              <MapPin size={16} className="text-blue-600" fill="#EBF3FF" />
                            </div>
                            <span>{exp.location}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-600 text-[14px]">
                          <span className="w-5 hidden sm:block"></span>
                          <span>{dayjs(exp.start_date).format('D MMM YYYY')}</span>
                          <span className="w-1 h-1 rounded-full bg-gray-300 mx-1"></span>
                          {exp.is_current ? (
                            <span className="bg-[#E5F5EF] text-[#009A66] text-[12px] font-semibold px-3 py-1 rounded-full flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#009A66]"></span>
                              Present
                            </span>
                          ) : (
                            <span>{exp.end_date ? dayjs(exp.end_date).format('D MMM YYYY') : ''}</span>
                          )}
                        </div>

                        {exp.work_type && (
                          <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-600 text-[14px]">
                            <div className="w-5 flex justify-center">
                              <Building2 size={16} className="text-[#009A66]" />
                            </div>
                            <span>{exp.work_type}</span>
                          </div>
                        )}
                      </div>

                      {exp.description && <p className="text-[14px] text-gray-800 leading-relaxed sm:pr-8">{exp.description}</p>}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-2">
                  <button
                    onClick={() => {
                      setEditingIndex(index);
                      setIsModalOpen(true);
                    }}
                    className="w-11 h-11 bg-white rounded-full border border-gray-200 flex items-center justify-center text-[#009A66] shadow-sm hover:bg-gray-50 transition-all transform active:scale-95"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button
                    onClick={() => handleDeleteExperience(index)}
                    className="w-11 h-11 bg-white rounded-full border border-gray-200 flex items-center justify-center text-red-500 shadow-sm hover:bg-red-50 transition-all transform active:scale-95"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <WorkExperienceModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingIndex(null);
        }}
        onSave={editingIndex !== null ? handleEditExperience : handleAddExperience}
        initialData={editingIndex !== null ? experiences[editingIndex] : null}
        saving={saving}
      />
    </div>
  );
};

export default ProfileTab;
