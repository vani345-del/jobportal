import React from 'react';
import { Briefcase, MapPin, Calendar, Clock } from 'lucide-react';
import type { SalaryFormData } from './types';

interface Step1Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
}

const Step1RoleDetails: React.FC<Step1Props> = ({ formData, setFormData }) => {
    const handleChange = (field: keyof SalaryFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Role Details</h2>

            {/* Employment Status */}
            <div>
                <label className="block text-sm font-bold text-gray-700 mb-3">Employment Status</label>
                <div className="flex gap-4">
                    {['Current', 'Former'].map((status) => (
                        <label
                            key={status}
                            className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border cursor-pointer transition-all ${formData.employmentStatus === status
                                ? 'border-[#059669] bg-green-50 text-[#059669] ring-1 ring-[#059669]'
                                : 'border-gray-200 hover:border-gray-300'
                                }`}
                        >
                            <input
                                type="radio"
                                name="employmentStatus"
                                value={status}
                                checked={formData.employmentStatus === status}
                                onChange={(e) => handleChange('employmentStatus', e.target.value)}
                                className="hidden"
                            />
                            <span className="font-bold text-sm">{status} Employee</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Job Title */}
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Job Title</label>
                <div className="relative group">
                    <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                    <input
                        type="text"
                        placeholder="Eg: Senior Software Engineer"
                        value={formData.jobTitle}
                        onChange={(e) => handleChange('jobTitle', e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                    />
                </div>
            </div>

            {/* Dates Row */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Start Date</label>
                    <div className="relative group">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                        <input
                            type="date"
                            value={formData.startDate}
                            onChange={(e) => handleChange('startDate', e.target.value)}
                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium text-gray-600 appearance-none"
                        />
                    </div>
                </div>

                {formData.employmentStatus === 'Former' && (
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">End Date</label>
                        <div className="relative group">
                            <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                            <input
                                type="date"
                                value={formData.endDate}
                                onChange={(e) => handleChange('endDate', e.target.value)}
                                min={formData.startDate}
                                className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium text-gray-600 appearance-none"
                            />
                        </div>
                    </div>
                )}
                {formData.employmentStatus === 'Current' && (
                    <div className="items-center flex px-4 opacity-50">
                        <span className="text-sm font-bold text-gray-400">Present</span>
                    </div>
                )}
            </div>

            {/* Exp & Location */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Total Experience (Years)</label>
                    <div className="relative group">
                        <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                        <input
                            type="number"
                            placeholder="Eg: 3"
                            step="1"
                            min="0"
                            value={formData.experienceYears || ''}
                            onChange={(e) => handleChange('experienceYears', parseInt(e.target.value) || 0)}
                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Work Location</label>
                    <div className="relative group">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                        <input
                            type="text"
                            placeholder="Eg: New York, NY"
                            value={formData.location}
                            onChange={(e) => handleChange('location', e.target.value)}
                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        />
                    </div>
                </div>
            </div>

        </div>
    );
};

export default Step1RoleDetails;
