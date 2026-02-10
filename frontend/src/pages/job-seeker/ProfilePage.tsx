
import { useState, useEffect, type ReactNode } from 'react';
import Navbar from '../../components/layout/Navbar';
import ProfileForm from '../../components/profile/ProfileForm';
import { Plus, User, X, Pencil, MapPin } from 'lucide-react';

// --- INTERNAL COMPONENTS ---

// 1. MODAL COMPONENT
interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
}

function Modal({ isOpen, onClose, title, children }: ModalProps) {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal Content */}
            <div className="relative bg-white rounded-2xl w-full max-w-2xl 2xl:max-w-5xl shadow-2xl transform transition-all scale-100 opacity-100 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-4 md:p-6 2xl:p-10 border-b border-gray-100">
                    <h3 className="text-sm md:text-2xl 2xl:text-4xl font-bold text-gray-900">{title}</h3>
                    <button
                        onClick={onClose}
                        className="p-2 2xl:p-3 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                    >
                        <X size={20} className="2xl:w-8 2xl:h-8" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 2xl:p-10 overflow-y-auto">
                    {children}
                </div>
            </div>
        </div>
    );
}

// 2. PROFILE HEADER COMPONENT
interface ProfileHeaderProps {
    name: string;
    completionPercentage: number;
    onEditProfile: () => void;
}

function ProfileHeader({ name, completionPercentage, onEditProfile }: ProfileHeaderProps) {
    return (
        <div className="w-full mb-8">
            {/* Alert / Progress Bar */}
            <div className="w-full bg-[#059669] rounded-xl p-4 md:p-6 mb-8 shadow-lg relative overflow-visible">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-white mb-2">
                    <span className="font-medium text-xs md:text-base">Hey {name}! Your profile’s not complete yet — let’s finish it up.</span>
                    <span className="font-bold text-xs bg-white/20 px-3 py-1 rounded-full">{completionPercentage}% Completed</span>
                </div>
                {/* Custom Progress Bar Track */}
                <div className="w-full h-2 bg-white/30 rounded-full relative mt-2">
                    {/* Progress Bar Fill - White */}
                    <div
                        className="h-full bg-white rounded-full transition-all duration-1000 ease-out relative"
                        style={{ width: `${Math.max(completionPercentage, 2)}%` }} // Ensure at least a tiny bit is visible for the icon
                    >
                        {/* Panda Face Icon - Absolute positioned at the end of the fill */}
                        <div className="absolute -right-3 -top-3 w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center border-2 border-[#059669] transform translate-x-1/2">
                            <span role="img" aria-label="panda" className="text-sm">🐼</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Profile Card - Split Background */}
            <div className="w-full rounded-2xl overflow-hidden shadow-sm border border-gray-100">

                {/* Top Half - Colored Background */}
                <div className="h-32 bg-[#F0FDFA] relative">
                    {/* Avatar - Slightly overlapping the bottom edge */}
                    <div className="absolute -bottom-10 left-8">
                        <div className="relative group">
                            <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-[#E0F2FE] border-4 border-white flex items-center justify-center text-[#059669] overflow-hidden shadow-md">
                                <User size={48} strokeWidth={1.5} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Half - White Background */}
                <div className="bg-white px-8 pb-8 pt-12 flex flex-col md:flex-row justify-between items-start md:items-center">

                    {/* Info */}
                    <div className="text-center md:text-left w-full md:w-auto">
                        <h1 className="text-xl md:text-3xl font-bold text-[#0F1729] mb-1">{name}</h1>
                        <p className="text-gray-500 font-medium text-sm md:text-base">Add Your Title / Job Seeker</p>
                    </div>

                    {/* Edit Action Button */}
                    <button
                        onClick={onEditProfile}
                        className="mt-4 md:mt-0 flex items-center gap-2 text-[#059669] font-bold text-sm md:text-base hover:text-[#047857] transition-colors"
                    >
                        <span>Add your Profile</span>
                        <div className="bg-[#059669] text-white rounded-full p-1">
                            <Plus size={16} />
                        </div>
                    </button>
                </div>
            </div>
        </div>
    );
}

// 3. PROFILE SECTION COMPONENT
interface ProfileSectionProps {
    title: string;
    illustration: string;
    description: string;
    buttonText: string;
    onAddClick: () => void;
    isEmpty?: boolean;
    children?: ReactNode;
}

function ProfileSection({
    title,
    illustration,
    description,
    buttonText,
    onAddClick,
    isEmpty = true,
    children
}: ProfileSectionProps) {
    return (
        /* The OUTERMOST container is now the colored box itself, which contains the header */
        <div className={`w-full mb-3 md:mb-5 lg:mb-6 xl:mb-6 2xl:mb-8 rounded-lg md:rounded-xl lg:rounded-xl xl:rounded-xl 2xl:rounded-2xl p-3 md:p-3 lg:p-4 xl:p-4 2xl:p-6 border border-[#E0F2FE] shadow-sm ${isEmpty ? 'bg-[#F0FDFA]' : 'bg-white'}`}>

            {/* Section Header INSIDE the colored container */}
            <div className="flex justify-between items-center mb-2 md:mb-3 xl:mb-4 2xl:mb-4">
                <h2 className="text-xs md:text-lg lg:text-xl xl:text-2xl 2xl:text-3xl font-bold text-[#0F1729] pl-1 md:pl-2 xl:pl-2 2xl:pl-3">{title}</h2>
                {/* The '+' button is now ALWAYS visible as per design screenshot (Top right corner of the colored box) */}
                <button
                    onClick={onAddClick}
                    className="bg-white rounded-full p-1.5 md:p-2 lg:p-2.5 xl:p-2.5 2xl:p-2.5 shadow-sm border border-gray-100 text-[#059669] hover:bg-gray-50 transition-colors"
                >
                    <Plus size={16} className="md:w-5 md:h-5 lg:w-6 lg:h-6 xl:w-6 xl:h-6 2xl:w-6 2xl:h-6" />
                </button>
            </div>

            {/* Main Content Area */}
            {isEmpty ? (
                /* Empty State - Inner White Container Pattern */
                <div className="bg-white rounded-lg shadow-sm border border-transparent p-3 md:p-4 lg:p-5 flex flex-col items-center justify-center text-center w-full">
                    {/* The Illustration */}
                    <div className="relative w-16 h-16 md:w-32 md:h-32 lg:w-40 lg:h-40 xl:w-48 xl:h-48 2xl:w-48 2xl:h-48 mb-2 md:mb-3 lg:mb-4 xl:mb-5 2xl:mb-6 transiton-all">
                        <img
                            src={illustration}
                            alt={title}
                            className="w-full h-full object-contain"
                        />
                    </div>

                    <p className="text-[#1E293B] text-[10px] md:text-sm lg:text-base xl:text-base 2xl:text-sm mb-2 md:mb-3 lg:mb-4 xl:mb-4 2xl:mb-6 max-w-[180px] md:max-w-xs lg:max-w-sm xl:max-w-md 2xl:max-w-md leading-tight transition-all" style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 500 }}>
                        {description}
                    </p>

                    {/* The Action Button - Black/Dark Gray with White + */}
                    <button
                        onClick={onAddClick}
                        className="group flex items-center gap-1.5 md:gap-2 lg:gap-3 xl:gap-3 2xl:gap-3 bg-[#334155] hover:bg-black text-white px-3 py-1.5 md:px-4 md:py-2 lg:px-5 lg:py-2.5 xl:px-5 xl:py-2.5 2xl:px-6 2xl:py-3 rounded-md md:rounded-lg lg:rounded-lg xl:rounded-xl 2xl:rounded-xl font-semibold text-[10px] md:text-xs lg:text-sm xl:text-sm 2xl:text-sm transition-all duration-300 shadow-md transform hover:-translate-y-0.5"
                    >
                        <span>{buttonText}</span>
                        <Plus size={14} className="md:w-[18px] md:h-[18px] lg:w-5 lg:h-5 xl:w-5 xl:h-5 2xl:w-6 2xl:h-6" />
                    </button>
                </div>
            ) : (
                /* Filled State - Also inside the colored box if desired, or simpler */
                <div className="bg-white rounded-xl p-4">
                    {children}
                </div>
            )}
        </div>
    );
}


// --- MAIN PAGE COMPONENT ---

// Cloudinary Image Constants
const IMAGES = {
    experience: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199540/experience_k9ucnd.png",
    projects: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199540/projects_uv6k5o.png",
    education: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199541/education_eswozi.png",
    certifications: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199545/certificates_nh4lof.png",
    publications: "https://res.cloudinary.com/dinjlr7se/image/upload/v1770199541/publications_itbmus.png",
};

export default function ProfilePage() {
    const [activeModal, setActiveModal] = useState<string | null>(null);

    // Mock Data for "Not Filled" State
    const profileName = "Morgan Maxwell";
    const completionPercentage = 0;

    const [editingItem, setEditingItem] = useState<any>(null);

    // Mock Data for "Filled" State (Experience)
    const [experiences, setExperiences] = useState([
        {
            id: 1,
            role: "UX Researcher I",
            company: "Google",
            location: "Chennai,tail nadu, India",
            startDate: "2022-02-20",
            endDate: "", // Present
            current: true,
            workType: "On-site",
            description: "A UX Designer at Google is responsible for creating useful, intuitive, and human-centered experiences for products used by billions of people. The role goes beyond visual design — it's about solving real problems through research, design thinking, and collaboration.\nUX Designers at Google work closely with product managers, engineers, UX researchers, and content designers to shape products from early ideas to final execution.",
            logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/768px-Google_%22G%22_logo.svg.png"
        }
    ]);


    const handleOpenModal = (section: string, item: any = null) => {
        setEditingItem(item);
        setActiveModal(section);
    };

    const handleCloseModal = () => {
        setEditingItem(null);
        setActiveModal(null);
    };

    return (
        <div className="min-h-screen bg-[#fcfbf7]">
            {/* Global Navbar */}
            <Navbar />

            {/* Main Content */}
            <main className="max-w-4xl lg:max-w-5xl xl:max-w-6xl 2xl:max-w-[1920px] mx-auto px-6 sm:px-8 lg:px-12 xl:px-16 2xl:px-24 py-6 md:py-8 2xl:py-24 transition-all duration-300">

                {/* Profile Header */}
                <ProfileHeader
                    name={profileName}
                    completionPercentage={completionPercentage}
                    onEditProfile={() => handleOpenModal('profile')}
                />

                {/* 1. About Section */}
                <div className="w-full mb-3 md:mb-5 lg:mb-6 xl:mb-6 2xl:mb-8 p-0">
                    <div className="flex justify-between items-center mb-2 md:mb-3 xl:mb-4 2xl:mb-4">
                        <h2 className="text-xs md:text-lg lg:text-xl xl:text-2xl 2xl:text-3xl font-bold text-[#0F1729] pl-1 md:pl-2 xl:pl-2 2xl:pl-3">About</h2>
                        <button
                            onClick={() => handleOpenModal('about')}
                            className="bg-white rounded-full p-1.5 md:p-2 lg:p-2.5 xl:p-2.5 2xl:p-2.5 shadow-sm border border-gray-100 text-[#059669] hover:bg-gray-50 transition-colors"
                        >
                            <Plus size={16} className="md:w-5 md:h-5 lg:w-6 lg:h-6 xl:w-6 xl:h-6 2xl:w-6 2xl:h-6" />
                        </button>
                    </div>
                    <div className="w-full bg-white rounded-lg shadow-sm border border-gray-100 p-3 md:p-4 lg:p-5 min-h-[100px] flex items-center justify-center text-gray-400 italic">
                        "Add your Quote/Bio!"
                    </div>
                </div>

                {/* 2. Experience */}
                <ProfileSection
                    title="Experience"
                    illustration={IMAGES.experience}
                    description="Add work experience to improve job matches"
                    buttonText="Add Your Experience"
                    onAddClick={() => handleOpenModal('experience')}
                    isEmpty={experiences.length === 0}
                >
                    <div className="space-y-4">
                        {experiences.map((exp) => (
                            <div key={exp.id} className="border border-gray-100 rounded-xl p-4 md:p-6 relative hover:shadow-md transition-shadow">
                                {/* Edit Button */}
                                <button
                                    onClick={() => handleOpenModal('experience', exp)}
                                    className="absolute top-4 right-4 p-2 text-[#059669] hover:bg-[#F0FDFA] rounded-full transition-colors border border-gray-100"
                                >
                                    <Pencil size={18} />
                                </button>

                                <div className="flex gap-4 items-start">
                                    {/* Logo */}
                                    <div className="w-12 h-12 md:w-14 md:h-14 flex-shrink-0 bg-white shadow-sm border border-gray-100 rounded-full overflow-hidden flex items-center justify-center p-2">
                                        <img src={exp.logo} alt={exp.company} className="w-full h-full object-contain" />
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1">
                                        <h3 className="text-base md:text-xl font-bold text-[#0F1729]">{exp.role}</h3>
                                        <p className="text-sm md:text-base text-gray-600 font-medium mb-1">{exp.company}</p>

                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs md:text-sm text-gray-500 mb-3 md:mb-4">
                                            <div className="flex items-center gap-1">
                                                <MapPin size={14} className="text-blue-500" />
                                                <span>{exp.location}</span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <span>{new Date(exp.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                                <span>•</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] md:text-xs font-semibold ${exp.current ? 'bg-[#F0FDFA] text-[#059669]' : 'bg-gray-100 text-gray-600'}`}>
                                                    {exp.current ? 'Present' : exp.endDate}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <span>📄</span>
                                                <span>{exp.workType}</span>
                                            </div>
                                        </div>

                                        <p className="text-xs md:text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                                            {exp.description}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </ProfileSection>

                {/* 3. Education Qualification */}
                <ProfileSection
                    title="Education Qualification"
                    illustration={IMAGES.education}
                    description="Add your Education qualification to improve job matches"
                    buttonText="Add Your Education"
                    onAddClick={() => handleOpenModal('education')}
                />

                {/* 4. Projects */}
                <ProfileSection
                    title="Projects"
                    illustration={IMAGES.projects}
                    description="Add your Projects to improve job matches"
                    buttonText="Add New Projects"
                    onAddClick={() => handleOpenModal('projects')}
                />

                {/* 5. Certification Completion */}
                <ProfileSection
                    title="Certification Completion"
                    illustration={IMAGES.certifications}
                    description="Add your Certificates to improve job matches"
                    buttonText="Add Your Certificates"
                    onAddClick={() => handleOpenModal('certifications')}
                />

                {/* 6. Publications & Patents */}
                <ProfileSection
                    title="Publications & Patents"
                    illustration={IMAGES.publications}
                    description="Add your Publication and patent rights"
                    buttonText="Add New Publication"
                    onAddClick={() => handleOpenModal('publications')}
                />
            </main>

            {/* Dynamic Modal */}
            <Modal
                isOpen={!!activeModal}
                onClose={handleCloseModal}
                title={activeModal ? (activeModal === 'profile' || activeModal === 'about' ? 'Edit ' : 'Add ') + activeModal.charAt(0).toUpperCase() + activeModal.slice(1) : ''}
            >
                {activeModal && (
                    <ProfileForm
                        type={activeModal}
                        initialData={editingItem}
                        onClose={handleCloseModal}
                    />
                )}
            </Modal>

        </div>
    );
}
