import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Eye, EyeOff, FileText } from 'lucide-react';
import { Editor } from '@tinymce/tinymce-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import axios from '../../../config/axios';
import { useToast } from '../../../context/ToastContext';

type CareerJob = {
  id: number;
  title: string;
  description: string;
  department: string;
  location: string;
  employment_type: string;
  requirements?: string;
  responsibilities?: string;
  salary_range?: string;
  tags?: string[];
  is_active: boolean;
  application_email?: string;
  created_at: string;
  updated_at: string;
};

export default function AdminCareers() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<CareerJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingJob, setEditingJob] = useState<CareerJob | null>(null);
  const [applicationCounts, setApplicationCounts] = useState<Record<number, number>>({});
  const { showToast } = useToast();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    department: '',
    location: '',
    employment_type: 'Full-time',
    requirements: '',
    responsibilities: '',
    salary_range: '',
    tags: '',
    is_active: true,
    application_email: '',
  });

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/careers');
      setJobs(response.data);
      
      // Fetch application counts for each job
      const counts: Record<number, number> = {};
      await Promise.all(
        response.data.map(async (job: CareerJob) => {
          try {
            const appResponse = await axios.get(`/careers/${job.id}/applications`);
            counts[job.id] = appResponse.data.totalApplications || 0;
          } catch (error) {
            counts[job.id] = 0;
          }
        })
      );
      setApplicationCounts(counts);
    } catch (error) {
      console.error('Error fetching jobs:', error);
      showToast('Failed to load jobs', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      ...formData,
      tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()) : [],
    };

    try {
      setIsSaving(true);
      if (editingJob) {
        await axios.patch(`/careers/${editingJob.id}`, payload);
        showToast('Job updated successfully', 'success');
      } else {
        await axios.post('/careers', payload);
        showToast('Job created successfully', 'success');
      }
      setShowModal(false);
      resetForm();
      fetchJobs();
    } catch (error) {
      console.error('Error saving job:', error);
      showToast('Failed to save job', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (job: CareerJob) => {
    setEditingJob(job);
    setFormData({
      title: job.title,
      description: job.description,
      department: job.department,
      location: job.location,
      employment_type: job.employment_type,
      requirements: job.requirements || '',
      responsibilities: job.responsibilities || '',
      salary_range: job.salary_range || '',
      tags: job.tags?.join(', ') || '',
      is_active: job.is_active,
      application_email: job.application_email || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this job posting?')) return;

    try {
      await axios.delete(`/careers/${id}`);
      showToast('Job deleted successfully', 'success');
      fetchJobs();
    } catch (error) {
      console.error('Error deleting job:', error);
      showToast('Failed to delete job', 'error');
    }
  };

  const toggleActive = async (job: CareerJob) => {
    try {
      await axios.patch(`/careers/${job.id}`, { is_active: !job.is_active });
      showToast(`Job ${!job.is_active ? 'activated' : 'deactivated'} successfully`, 'success');
      fetchJobs();
    } catch (error) {
      console.error('Error toggling job status:', error);
      showToast('Failed to update job status', 'error');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      department: '',
      location: '',
      employment_type: 'Full-time',
      requirements: '',
      responsibilities: '',
      salary_range: '',
      tags: '',
      is_active: true,
      application_email: '',
    });
    setEditingJob(null);
  };

  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Careers Management</h1>
            <p className="mt-2 text-sm text-gray-600">
              Manage job postings for the careers page
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#048055] transition-colors"
          >
            <Plus size={20} />
            Add New Job
          </button>
        </div>

        {/* Jobs List */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#059669]"></div>
          </div>
        ) : jobs.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <p className="text-gray-500">No job postings yet. Create your first one!</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
              >
                <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                  <div className="flex-1 w-full">
                    <div className="flex flex-wrap items-center gap-3 mb-2">
                      <h3 className="text-xl font-semibold text-gray-900">{job.title}</h3>
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          job.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {job.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-gray-600 mb-3 line-clamp-2">{job.description?.replace(/<[^>]*>?/gm, '')}</p>
                    <div className="flex flex-wrap gap-2 text-sm text-gray-500">
                      <span className="px-2 py-1 bg-gray-100 rounded">{job.department}</span>
                      <span className="px-2 py-1 bg-gray-100 rounded">{job.location}</span>
                      <span className="px-2 py-1 bg-gray-100 rounded">{job.employment_type}</span>
                      {job.salary_range && (
                        <span className="px-2 py-1 bg-gray-100 rounded">{job.salary_range}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 md:ml-4">
                    <button
                      onClick={() => navigate(`/admin/careers/${job.id}/applications`)}
                      className="flex items-center gap-1 px-3 py-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded transition-colors"
                      title="View Applications"
                    >
                      <FileText size={18} />
                      <span className="text-sm font-medium">
                        Applications
                        {applicationCounts[job.id] > 0 && (
                          <span className="ml-1 px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-xs">
                            {applicationCounts[job.id]}
                          </span>
                        )}
                      </span>
                    </button>
                    <button
                      onClick={() => toggleActive(job)}
                      className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
                      title={job.is_active ? 'Deactivate' : 'Activate'}
                    >
                      {job.is_active ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                    <button
                      onClick={() => handleEdit(job)}
                      className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded transition-colors"
                      title="Edit"
                    >
                      <Edit size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(job.id)}
                      className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[10000] p-4 overflow-y-auto">
            <div className="bg-white rounded-xl max-w-3xl w-full my-8 shadow-2xl">
              <div className="p-6 max-h-[85vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {editingJob ? 'Edit Job Posting' : 'Create New Job Posting'}
                  </h2>
                  <button
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Job Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Description *
                    </label>
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      value={formData.description}
                      onEditorChange={(content) => setFormData({ ...formData, description: content })}
                      init={{
                        min_height: 300,
                        menubar: 'edit insert format table',
                        plugins: [
                          'advlist', 'autolink', 'lists', 'link', 'image',
                          'anchor', 'searchreplace', 'visualblocks', 'code',
                          'fullscreen', 'wordcount', 'table', 'media', 'autoresize'
                        ],
                        toolbar: 'blocks | ' +
                          'bold italic underline strikethrough | ' +
                          'forecolor backcolor | ' +
                          'alignleft aligncenter alignright | ' +
                          'bullist numlist | blockquote | ' +
                          'link image | ' +
                          'table | removeformat | code fullscreen',
                        toolbar_mode: 'wrap',
                        content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }'
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Department *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Location *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Employment Type *
                      </label>
                      <select
                        required
                        value={formData.employment_type}
                        onChange={(e) =>
                          setFormData({ ...formData, employment_type: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                      >
                        <option value="Full-time">Full-time</option>
                        <option value="Part-time">Part-time</option>
                        <option value="Contract">Contract</option>
                        <option value="Freelance">Freelance</option>
                        <option value="Internship">Internship</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Salary Range
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., $80,000 - $120,000"
                        value={formData.salary_range}
                        onChange={(e) =>
                          setFormData({ ...formData, salary_range: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Requirements
                    </label>
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      value={formData.requirements}
                      onEditorChange={(content) => setFormData({ ...formData, requirements: content })}
                      init={{
                        min_height: 300,
                        menubar: 'edit insert format table',
                        plugins: [
                          'advlist', 'autolink', 'lists', 'link', 'image',
                          'anchor', 'searchreplace', 'visualblocks', 'code',
                          'fullscreen', 'wordcount', 'table', 'media', 'autoresize'
                        ],
                        toolbar: 'blocks | ' +
                          'bold italic underline strikethrough | ' +
                          'forecolor backcolor | ' +
                          'alignleft aligncenter alignright | ' +
                          'bullist numlist | blockquote | ' +
                          'link image | ' +
                          'table | removeformat | code fullscreen',
                        toolbar_mode: 'wrap',
                        content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }'
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Responsibilities
                    </label>
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      value={formData.responsibilities}
                      onEditorChange={(content) => setFormData({ ...formData, responsibilities: content })}
                      init={{
                        min_height: 300,
                        menubar: 'edit insert format table',
                        plugins: [
                          'advlist', 'autolink', 'lists', 'link', 'image',
                          'anchor', 'searchreplace', 'visualblocks', 'code',
                          'fullscreen', 'wordcount', 'table', 'media', 'autoresize'
                        ],
                        toolbar: 'blocks | ' +
                          'bold italic underline strikethrough | ' +
                          'forecolor backcolor | ' +
                          'alignleft aligncenter alignright | ' +
                          'bullist numlist | blockquote | ' +
                          'link image | ' +
                          'table | removeformat | code fullscreen',
                        toolbar_mode: 'wrap',
                        content_style: 'body { font-family:Helvetica,Arial,sans-serif; font-size:14px }'
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tags (comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Remote, Competitive salary, Health benefits"
                      value={formData.tags}
                      onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Application Email
                    </label>
                    <input
                      type="email"
                      placeholder="hello@careerpanda.ai"
                      value={formData.application_email}
                      onChange={(e) =>
                        setFormData({ ...formData, application_email: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Applications will be sent to hello@careerpanda.ai by default
                    </p>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="h-4 w-4 text-[#059669] focus:ring-[#059669] border-gray-300 rounded"
                    />
                    <label htmlFor="is_active" className="ml-2 text-sm text-gray-700">
                      Active (visible on careers page)
                    </label>
                  </div>

                  <div className="flex gap-3 pt-4 border-t border-gray-200">
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="flex-1 px-4 py-2.5 bg-[#059669] text-white font-medium rounded-lg hover:bg-[#048055] transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isSaving && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>}
                      {isSaving ? 'Saving...' : editingJob ? 'Update Job' : 'Create Job'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowModal(false);
                        resetForm();
                      }}
                      className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
