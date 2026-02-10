
import { useState } from 'react';
import { Search, Upload, Plus, Calendar, GraduationCap, User } from 'lucide-react';

type SectionType = 'profile' | 'about' | 'experience' | 'education' | 'projects' | 'certifications' | 'publications' | string;

interface ProfileFormProps {
    type: SectionType;
    initialData?: any;
    onClose: () => void;
}

export default function ProfileForm({ type, initialData, onClose }: ProfileFormProps) {
    const [formData, setFormData] = useState<Record<string, any>>(initialData || {});

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    // Common Button Style
    const SubmitButton = ({ text = "Apply Now" }: { text?: string }) => (
        <div className="flex justify-end pt-3 sm:pt-6 2xl:pt-8">
            <button
                onClick={onClose}
                className="bg-[#059669] text-white px-4 py-2 md:px-6 md:py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-xs md:text-sm 2xl:text-xl hover:bg-[#047857] transition-all shadow-sm"
            >
                {text}
            </button>
        </div>
    );

    const renderFields = () => {
        switch (type) {
            case 'about':
                return (
                    <div className="space-y-4 md:space-y-6 2xl:space-y-10">
                        {/* About Section */}
                        <div className="space-y-1.5 md:space-y-2 2xl:space-y-4">
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic">Tell others about yourself, your interests, and your goals</p>
                            <textarea
                                name="about"
                                onChange={handleChange}
                                className="w-full bg-[#F1F5F9] border-none rounded-lg md:rounded-xl p-3 md:p-4 2xl:p-6 text-xs md:text-sm 2xl:text-xl text-gray-700 placeholder-gray-400 focus:ring-2 focus:ring-[#059669] focus:outline-none resize-none min-h-[100px] md:min-h-[120px] 2xl:min-h-[200px]"
                                placeholder="Write Something About Yourself..."
                            ></textarea>
                        </div>

                        {/* Skill Set Section */}
                        <div className="space-y-1.5 md:space-y-2 pt-1 md:pt-2 2xl:pt-4 2xl:space-y-4">
                            <h3 className="text-sm md:text-lg 2xl:text-3xl font-bold text-[#0F1729]">Add Skill Set</h3>
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium">Show your top skills — add up to 5 skills you want to be known for. They'll also appear in your Skills section</p>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    type="text"
                                    className="w-full bg-[#F1F5F9] border-none rounded-lg md:rounded-xl py-2 md:py-3 2xl:py-5 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-700 placeholder-gray-400 focus:ring-2 focus:ring-[#059669] focus:outline-none"
                                    placeholder="Search Your Skills"
                                />
                            </div>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'experience':
                return (
                    <div className="space-y-3.5 md:space-y-5 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Tell others about Current job experience, your interests, and your goals</p>

                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            {/* Role */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Role *</label>
                                <div className="relative">
                                    <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    <input
                                        name="role"
                                        type="text"
                                        value={formData.role || ''}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Frontend Developer"
                                    />
                                </div>
                            </div>

                            {/* Company */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Company*</label>
                                <div className="relative">
                                    <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    <input
                                        name="company"
                                        type="text"
                                        value={formData.company || ''}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Google"
                                    />
                                </div>
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                    <div className="relative">
                                        <input
                                            name="startDate"
                                            type="date"
                                            value={formData.startDate || ''}
                                            onChange={handleChange}
                                            className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                            placeholder="DD - MM - YYYY"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                    <div className="relative">
                                        <input
                                            name="endDate"
                                            type="date"
                                            value={formData.endDate || ''}
                                            onChange={handleChange}
                                            className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                            placeholder="DD - MM - YYYY"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                                <textarea
                                    name="description"
                                    value={formData.description || ''}
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none min-h-[70px] md:min-h-[80px] 2xl:min-h-[150px]"
                                    placeholder="Any Have Additional details about your education."
                                ></textarea>
                            </div>
                        </div>

                        {/* Skill Set Section in Experience */}
                        <div className="space-y-1.5 md:space-y-2 pt-3 md:pt-4 2xl:pt-8 2xl:space-y-4">
                            <h3 className="text-sm md:text-lg 2xl:text-3xl font-bold text-[#0F1729]">Add Skill Set</h3>
                            <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium">Show your top skills — add up to 5 skills you want to be known for. They'll also appear in your Skills section</p>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    type="text"
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-700 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                    placeholder="Search Your Skills"
                                />
                            </div>
                        </div>

                        <SubmitButton text="Save Changes" />
                    </div>
                );

            case 'education':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Add details about your education.</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            {/* School */}
                            <div className="col-span-1 md:col-span-1">
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">School/Institution *</label>
                                <div className="relative">
                                    <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    <input
                                        name="school"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Enter school/college Name"
                                    />
                                </div>
                            </div>

                            {/* Degree */}
                            <div className="col-span-1 md:col-span-1">
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Degree</label>
                                <select className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-500 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none appearance-none bg-white">
                                    <option>Select Degree Field</option>
                                    <option>Bachelor's</option>
                                    <option>Master's</option>
                                </select>
                            </div>
                        </div>

                        {/* Field of Study */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Field of Study</label>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="fieldOfStudy"
                                    type="text"
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter Field of Study"
                                />
                            </div>
                        </div>

                        {/* Location */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Location *</label>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="location"
                                    type="text"
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Chennai, TamilNadu"
                                />
                            </div>
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                <input
                                    name="startDate"
                                    type="text"
                                    onFocus={(e) => e.target.type = 'date'}
                                    onBlur={(e) => e.target.type = 'text'}
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter the date"
                                />
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <input
                                    name="endDate"
                                    type="text"
                                    onFocus={(e) => e.target.type = 'date'}
                                    onBlur={(e) => e.target.type = 'text'}
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter the end date"
                                />
                            </div>
                        </div>

                        {/* Grade/GPA */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Grade/GPA</label>
                            <input
                                name="grade"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="8.0"
                            />
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                            <textarea
                                name="description"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none min-h-[80px] md:min-h-[100px] 2xl:min-h-[180px]"
                                placeholder="Any Have Additional details about your education."
                            ></textarea>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'projects':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Share details about your project.</p>

                        {/* Project Title */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Project Title *</label>
                            <div className="relative">
                                <GraduationCap className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="title"
                                    type="text"
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter your Project Ttile"
                                />
                            </div>
                        </div>

                        {/* Description */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                            <input
                                name="description"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Add Your Project Description"
                            />
                        </div>

                        {/* Technologies */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Technologies Used</label>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="technologies"
                                    type="text"
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter your Technogies"
                                />
                            </div>
                        </div>

                        {/* Project Link */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Project Link</label>
                            <div className="relative">
                                <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <input
                                    name="link"
                                    type="text"
                                    onChange={handleChange}
                                    className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                    placeholder="Enter your Project Link"
                                />
                            </div>
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date *</label>
                                <div className="relative">
                                    <input
                                        name="startDate"
                                        type="text"
                                        onFocus={(e) => e.target.type = 'date'}
                                        onBlur={(e) => e.target.type = 'text'}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Enter start date"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <div className="relative">
                                    <input
                                        name="endDate"
                                        type="text"
                                        onFocus={(e) => e.target.type = 'date'}
                                        onBlur={(e) => e.target.type = 'text'}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="Enter End Date"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                        </div>

                        {/* Media */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Media</label>
                            <button className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2.5 md:py-3 2xl:py-5 px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-400 flex items-center gap-2 hover:bg-gray-50 transition-colors">
                                <Plus className="text-black w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <span>Add Media file</span>
                            </button>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'certifications':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Share details about your yourself.</p>

                        {/* Name */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Certification Name *</label>
                            <input
                                name="title"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Eg: Google Cloud Bootcamp"
                            />
                        </div>

                        {/* Organization */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issuing Organization *</label>
                            <input
                                name="organization"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Google Cloud"
                            />
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Issue Date *</label>
                                <div className="relative">
                                    <input
                                        name="issueDate"
                                        type="text"
                                        onFocus={(e) => e.target.type = 'date'}
                                        onBlur={(e) => e.target.type = 'text'}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="DD - MM - YYYY"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">End Date</label>
                                <div className="relative">
                                    <input
                                        name="endDate"
                                        type="text"
                                        onFocus={(e) => e.target.type = 'date'}
                                        onBlur={(e) => e.target.type = 'text'}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                        placeholder="DD - MM - YYYY"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                        </div>

                        {/* Credential ID */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Credential ID</label>
                            <input
                                name="credentialId"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="Eg: 12345ABC"
                            />
                        </div>

                        {/* Credential URL */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Credential URL</label>
                            <input
                                name="url"
                                type="text"
                                onChange={handleChange}
                                className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:border-[#059669] focus:outline-none"
                                placeholder="https://"
                            />
                        </div>

                        {/* Media */}
                        <div>
                            <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Media</label>
                            <button className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2.5 md:py-3 2xl:py-5 px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-400 flex items-center gap-2 hover:bg-gray-50 transition-colors">
                                <Plus className="text-black w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <span>Add Media file</span>
                            </button>
                        </div>

                        <SubmitButton />
                    </div>
                );

            case 'publications':
                return (
                    <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                        <p className="text-[#64748B] text-[10px] md:text-xs 2xl:text-base font-medium italic -mt-1">Add your Publication and patent rights</p>

                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Title *</label>
                                <input name="title" onChange={handleChange} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Publication Title" />
                            </div>
                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Publisher/Journal *</label>
                                <input name="publisher" onChange={handleChange} type="text" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="Publisher Name" />
                            </div>

                            <div className="grid grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Publication Date *</label>
                                    <input name="date" onChange={handleChange} type="date" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl focus:ring-1 focus:ring-[#059669] focus:outline-none" />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">URL</label>
                                    <input name="url" onChange={handleChange} type="url" className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl focus:ring-1 focus:ring-[#059669] focus:outline-none" placeholder="https://" />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Description</label>
                                <textarea name="description" onChange={handleChange} className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl p-2.5 md:p-3 2xl:p-5 text-xs md:text-sm 2xl:text-xl focus:ring-1 focus:ring-[#059669] focus:outline-none min-h-[80px] md:min-h-[100px] 2xl:min-h-[180px]" placeholder="Brief description..."></textarea>
                            </div>
                        </div>
                        <SubmitButton />
                    </div>
                );

            case 'profile':
                return (
                    <div className="space-y-4 md:space-y-6 2xl:space-y-10 pb-4">

                        {/* 1. Basic Information */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <User className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">Basic Information</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">First Name</label>
                                    <input
                                        name="firstName"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Dexter"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Last Name</label>
                                    <input
                                        name="lastName"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="MaxWell"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Preferred/Additional Name</label>
                                    <input
                                        name="preferredName"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Nickname, Maiden Name, Etc"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Pronouns</label>
                                    <select className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-500 focus:ring-1 focus:ring-[#059669] focus:outline-none bg-white">
                                        <option>Select Pronouns (optional)</option>
                                        <option>He/Him</option>
                                        <option>She/Her</option>
                                        <option>They/Them</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* 2. Professional Summary */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <Search className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" /> {/* Using Search as Info icon placeholder if needed, or stick to simple icon available */}
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">Professional Summary</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Current Position*</label>
                                    <input
                                        name="currentPosition"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="UI UX Designer"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Company Name</label>
                                    <input
                                        name="companyName"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Google"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Start Date</label>
                                <div className="relative w-full md:w-1/2">
                                    <input
                                        name="startDate"
                                        type="text"
                                        onFocus={(e) => e.target.type = 'date'}
                                        onBlur={(e) => e.target.type = 'text'}
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="02 - 02 - 2005"
                                    />
                                    <Calendar className="absolute right-2 md:right-3 2xl:right-5 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                </div>
                            </div>
                        </div>

                        {/* 3. Education Qualification & Industry */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <GraduationCap className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">Education Qualification & Industry</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">University/Institution Name</label>
                                    <input
                                        name="university"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="SRM Institute of Science and Technology"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">industry</label>
                                    <input
                                        name="industry"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Information 7 Technonogy"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 4. Location */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <Search className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" /> {/* Replaced MapPin with generic icon if needed, but lets assume we have one or reuse Search as placeholder for 'Target/Location' if needed. I will use a search icon as placeholder for the location icon in the screenshot if MapPin isn't imported, but commonly it is. I'll use Search for the 'field' icon as per screenshot. */}
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">Location</h3>
                            </div>

                            <div>
                                <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Location*</label>
                                <div className="relative">
                                    <Search className="absolute left-2.5 md:left-3 2xl:left-5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                    <input
                                        name="location"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 pl-8 md:pl-10 2xl:pl-16 pr-3 md:pr-4 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Chennai, Tamil Nadu, India"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 5. Open to Work for */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <GraduationCap className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" /> {/* Briefcase replacement if not avail */}
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">open to Work for</h3>
                            </div>

                            <div className="flex gap-4">
                                <button className="bg-[#059669] text-white rounded-lg md:rounded-xl px-4 py-2 md:px-4 md:py-3 2xl:px-8 2xl:py-5 flex items-center gap-2 md:gap-3 2xl:gap-5 text-xs md:text-sm 2xl:text-xl font-medium w-full md:w-auto">
                                    <GraduationCap className="w-4 h-4 md:w-5 md:h-5 2xl:w-6 2xl:h-6" />
                                    <span>Open to Work</span>
                                    <div className="ml-auto bg-white/20 rounded-full p-0.5">
                                        {/* X icon placeholder */}
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </div>
                                </button>
                                <button className="bg-[#2563EB] text-white rounded-lg md:rounded-xl px-4 py-2 md:px-4 md:py-3 2xl:px-8 2xl:py-5 flex items-center gap-2 md:gap-3 2xl:gap-5 text-xs md:text-sm 2xl:text-xl font-medium w-full md:w-auto">
                                    <GraduationCap className="w-4 h-4 md:w-5 md:h-5 2xl:w-6 2xl:h-6" />
                                    <span>Open to Work</span>
                                    <div className="ml-auto bg-white/20 rounded-full p-0.5">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* 6. Portfolio */}
                        <div className="space-y-3 md:space-y-4 2xl:space-y-8">
                            <div className="flex items-center gap-2 mb-2">
                                <Search className="text-[#059669] w-4 h-4 md:w-5 md:h-5 2xl:w-7 2xl:h-7" />
                                <h3 className="text-gray-700 font-bold text-sm md:text-base 2xl:text-2xl">Portfolio or Personal Website</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 2xl:gap-8">
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Website/Portfolio Link</label>
                                    <input
                                        name="website"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="https://www.behance.net"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs md:text-sm 2xl:text-xl font-semibold text-gray-800 mb-1 md:mb-1.5 2xl:mb-3">Link Text</label>
                                    <input
                                        name="linkText"
                                        type="text"
                                        onChange={handleChange}
                                        className="w-full border border-gray-200 rounded-lg 2xl:rounded-xl py-2 md:py-2.5 2xl:py-4 px-2.5 md:px-3 2xl:px-5 text-xs md:text-sm 2xl:text-xl text-gray-800 placeholder-gray-400 focus:ring-1 focus:ring-[#059669] focus:outline-none"
                                        placeholder="Enter your Text"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 sm:pt-6 2xl:pt-8 border-t border-gray-50 mt-4">
                            <button
                                onClick={onClose}
                                className="px-4 py-2 md:px-6 md:py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-xs md:text-sm 2xl:text-xl text-gray-400 hover:text-gray-600 transition-all border border-gray-200"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={onClose}
                                className="bg-[#059669] text-white px-4 py-2 md:px-6 md:py-2.5 2xl:px-10 2xl:py-4 rounded-lg 2xl:rounded-xl font-bold text-xs md:text-sm 2xl:text-xl hover:bg-[#047857] transition-all shadow-sm"
                            >
                                Save Profile
                            </button>
                        </div>
                    </div>
                );

            default:
                return (
                    <p className="text-gray-500">Form for {type} is under construction.</p>
                );
        }
    };

    return (
        <div className="pt-2 2xl:pt-4">
            {renderFields()}
        </div>
    );
}
