import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useOnboarding } from '../../context/OnboardingContext';
import { API_BASE_URL } from '../../config/api';
import ProgressBar from '../../components/onboarding/ProgressBar';
import OnboardingHeader from '../../components/onboarding/OnboardingHeader';
import axios from 'axios';
import logo from '../../assets/blacklogo1.png';

// Task 7.3: Pure validation helpers — exported for property-based testing
export function validateFileType(mimeType: string): string | null {
    const validTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
    ];
    if (!validTypes.includes(mimeType)) {
        return 'Please upload a PDF or DOCX file';
    }
    return null;
}

export function validateFileSize(sizeBytes: number): string | null {
    if (sizeBytes > 5 * 1024 * 1024) {
        return 'File size must be less than 5MB';
    }
    return null;
}

const OnboardingThree = () => {
    const navigate = useNavigate();
    const { getToken } = useAuth();
    const { updateOnboardingData, isOnboardingCompleted, loading: contextLoading } = useOnboarding();

    useEffect(() => {
        if (isOnboardingCompleted) {
            navigate('/dashboard', { replace: true });
        }
    }, [isOnboardingCompleted, navigate]);

    if (contextLoading) {
        return (
            <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#F3F1E4]">
                <div className="w-16 h-16 border-4 border-[#008459] border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600 font-medium font-jakarta text-lg sm:text-xl">Loading your profile...</p>
            </div>
        );
    }
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = () => { setIsDragging(false); };
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files[0];
        validateAndSetFile(droppedFile);
    };

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) validateAndSetFile(selectedFile);
    };

    // Task 7.3: Inline error messages instead of alert()
    const validateAndSetFile = (file: File) => {
        if (!file) return;
        setFileError(null);

        const typeError = validateFileType(file.type);
        if (typeError) {
            setFileError(typeError);
            return;
        }

        const sizeError = validateFileSize(file.size);
        if (sizeError) {
            setFileError(sizeError);
            return;
        }

        setFile(file);
    };

    // Task 7.4: Async handleNext — upload via API, navigate on success
    const handleNext = async () => {
        if (!file) {
            setFileError('Please upload your resume');
            return;
        }
        setIsUploading(true);
        setFileError(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const token = await getToken();
            await axios.post(`${API_BASE_URL}/api/cover-letters/resumes/upload`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data',
                },
            });
            updateOnboardingData('resume', file);
            navigate('/onboarding/step-4');
        } catch {
            setFileError('Upload failed. You can skip and try later.');
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div
            className="h-screen w-screen overflow-hidden flex flex-col items-center justify-center p-[2vh] md:p-[3vh]"
            style={{ background: 'linear-gradient(68.02deg, #F3F1E4 18.76%, #DDFFF4 98.03%)' }}
        >
            <div className="w-full h-full max-w-4xl 2xl:max-w-5xl flex flex-col justify-between 2xl:justify-center 2xl:gap-16">
                {/* Header */}
                <div className="flex-shrink-0 flex flex-col gap-[1vh] mb-[1vh]">
                    <div className="flex items-start justify-between">
                        {/* Task 7.2: currentStep=3, totalSteps=4 */}
                        <ProgressBar currentStep={3} totalSteps={4} />
                        <img src={logo} alt="CareerPanda" className="h-20 sm:h-24 md:h-28 lg:h-32 2xl:h-36 object-contain" />
                    </div>
                    <OnboardingHeader
                        icon="https://res.cloudinary.com/dinjlr7se/image/upload/v1769835923/onbording2resumeicon_eg3nc5.png"
                        title="Your resume is the key! Let the right opportunities"
                        highlight="find you"
                        subtitle="Find your best job matches, instantly."
                    />
                    <h3 className="text-sm sm:text-base md:text-lg lg:text-3xl 2xl:text-4xl font-semibold text-center text-gray-900 leading-tight mt-[1vh]">
                        Smart job search starts with your Resume 📎
                    </h3>
                </div>

                {/* Main Content: Upload Area */}
                <div className="flex-1 2xl:flex-none w-full mb-[2vh] flex flex-col items-center">
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex-1 w-full lg:max-w-5xl border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all ${isDragging
                            ? 'border-teal-500 bg-teal-50/30'
                            : file ? 'border-teal-400 bg-teal-50/30' : 'border-gray-300 bg-white/50 hover:border-gray-400'
                            }`}
                    >
                        <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" onChange={handleFileInput} className="hidden" />
                        {file ? (
                            <div className="flex flex-col items-center justify-center p-4">
                                <div className="w-[clamp(40px,6vh,80px)] h-[clamp(40px,6vh,80px)] mb-[2vh] bg-teal-100 rounded-full flex items-center justify-center">
                                    <svg className="w-[50%] h-[50%] text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <p className="text-[clamp(14px,2vh,24px)] font-medium text-gray-900 mb-1 text-center">{file.name}</p>
                                <p className="text-[clamp(12px,1.5vh,18px)] text-gray-600">{(file.size / 1024).toFixed(2)} KB</p>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setFile(null); setFileError(null); }}
                                    className="mt-[2vh] text-[clamp(12px,1.5vh,16px)] text-red-600 hover:text-red-700 underline"
                                >
                                    Remove file
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center p-4 text-center">
                                <div className="w-[clamp(40px,6vh,80px)] h-[clamp(40px,6vh,80px)] mb-[2vh] bg-gray-100 rounded-full flex items-center justify-center">
                                    <svg className="w-[50%] h-[50%] text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                    </svg>
                                </div>
                                <p className="text-[clamp(14px,2vh,22px)] text-gray-700 mb-[1vh]">Drag and drop release here</p>
                                <div className="flex gap-4 text-[clamp(11px,1.5vh,16px)] text-gray-500">
                                    <span>📄 PDF File</span>
                                    <span>📝 DOCX File</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Task 7.3: Inline file error message */}
                    {fileError && (
                        <p className="mt-2 text-sm text-red-600" role="alert">
                            {fileError}
                        </p>
                    )}
                </div>

                {/* Footer — Task 7.5: Skip → step-4 */}
                <div className="flex-shrink-0 flex items-center justify-center gap-6 pb-2">
                    <button
                        onClick={() => navigate('/onboarding/step-4')}
                        className="px-[clamp(24px,3vw,50px)] py-[clamp(10px,1.5vh,20px)] border-2 border-gray-300 hover:border-gray-400 text-gray-700 font-medium rounded-lg text-[clamp(14px,1.5vh,20px)]"
                    >
                        Skip ⏭️
                    </button>
                    <button
                        onClick={handleNext}
                        disabled={isUploading}
                        className="px-[clamp(30px,4vw,60px)] py-[clamp(10px,1.5vh,20px)] bg-gray-900 hover:bg-gray-800 text-white font-medium rounded-lg shadow-lg text-[clamp(14px,1.5vh,20px)] disabled:opacity-50"
                    >
                        {isUploading ? 'Uploading...' : 'Next'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OnboardingThree;
