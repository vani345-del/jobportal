import React from 'react';
import { Sparkles } from 'lucide-react';

interface ProfileProgressBarProps {
    userData: any;
    experiences: any[];
    educations: any[];
    projects: any[];
    certifications: any[];
    skills: any[];
    workAuthorizations: any[];
}

const ProfileProgressBar: React.FC<ProfileProgressBarProps> = ({
    userData,
    experiences,
    educations,
    projects,
    certifications,
    skills,
    workAuthorizations,
}) => {
    const calculateCompletion = () => {
        let earnedPoints = 0;

        // 1. Basic Info (20%) - First Name, Last Name, Location (all required)
        // Use snake_case for API response (first_name, last_name, city/country)
        const hasFirstName = userData?.first_name && String(userData.first_name).trim().length > 0;
        const hasLastName = userData?.last_name && String(userData.last_name).trim().length > 0;
        const hasLocation = (userData?.city && String(userData.city).trim().length > 0) || 
                           (userData?.country && String(userData.country).trim().length > 0);
        
        if (hasFirstName && hasLastName && hasLocation) {
            earnedPoints += 20;
        } else if (hasFirstName || hasLastName) {
            earnedPoints += 10;
        }

        // 2. About (10%) - Bio/Summary (any content)
        if (userData?.about && String(userData.about).trim().length > 0) {
            earnedPoints += 10;
        }

        // 3. Experience (12%) - At least one entry
        if (Array.isArray(experiences) && experiences.length > 0) {
            earnedPoints += 12;
        }

        // 4. Education (12%) - At least one entry
        if (Array.isArray(educations) && educations.length > 0) {
            earnedPoints += 12;
        }

        // 5. Skills (8%) - At least one skill
        if (Array.isArray(skills) && skills.length > 0) {
            earnedPoints += 8;
        }

        // 6. Projects (12%) - At least one project
        if (Array.isArray(projects) && projects.length > 0) {
            earnedPoints += 12;
        }

        // 7. Certifications (12%) - At least one certification
        if (Array.isArray(certifications) && certifications.length > 0) {
            earnedPoints += 12;
        }

        // 8. Social Links (7%) - At least one usable URL
        const hasGithub = Boolean(String(userData?.github_url || userData?.githubUrl || '').trim());
        const hasLinkedin = Boolean(String(userData?.linkedin_url || userData?.linkedinUrl || '').trim());
        const hasWebsite = Boolean(String(userData?.website_url || userData?.websiteUrl || '').trim());
        if (hasGithub || hasLinkedin || hasWebsite) {
            earnedPoints += 7;
        }

        // 9. Work Authorization (7%) - At least one entry
        if (Array.isArray(workAuthorizations) && workAuthorizations.length > 0) {
            earnedPoints += 7;
        }

        // Note: Publications are intentionally excluded from progress calculation
        
        return Math.min(earnedPoints, 100);
    };

    const percentage = calculateCompletion();
    const isProfileComplete = percentage >= 100;
    const firstName = userData?.preferred_name || userData?.first_name || 'Job Seeker';

    return (
        <div className="w-full max-w-7xl 2xl:max-w-[2000px] mx-auto px-4 md:px-8 mt-4">
            <div className="bg-[#059669] text-white rounded-2xl md:rounded-[20px] p-3 md:p-4 shadow-md relative overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-4 md:gap-6">
                <div className="flex-1 w-full space-y-2 md:space-y-3">
                    <h3 className="text-base md:text-lg 2xl:text-xl font-bold leading-tight max-w-2xl">
                        {isProfileComplete
                            ? `Congrats! ${firstName} 🎉 Your profile is complete. We'll match you with the right jobs and opportunities.`
                            : `Hi ${firstName} 👋 Your profile is ${percentage}% complete. Complete it to unlock better job matches and opportunities.`}
                    </h3>

                    <div className="relative pt-1">
                        <div className="flex items-center justify-end mb-1">
                            <span className="text-[10px] md:text-xs font-semibold tracking-wide">{percentage}% Completed</span>
                        </div>
                        <div className="h-[3px] w-full bg-black/30 rounded-full relative">
                            {/* Black progress fill */}
                            <div
                                className="h-full bg-black rounded-full transition-all duration-1000 ease-out"
                                style={{ width: `${percentage}%` }}
                            />
                            {/* Panda Thumb Indicator */}
                            <div
                                className="absolute top-1/2 -translate-y-1/2 -ml-4 transition-all duration-1000 ease-out z-10"
                                style={{ left: `${percentage}%` }}
                            >
                                <div className="w-8 h-8 md:w-9 md:h-9 bg-white rounded-full flex items-center justify-center border-2 border-black shadow-lg">
                                    <span className="text-xl md:text-2xl" role="img" aria-label="panda">🐼</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Status Component - Default Resume Generated */}
                <div className="flex-shrink-0 w-full lg:w-auto">
                    <div className="bg-[#F0FDF4] rounded-2xl p-3 md:p-4 flex items-center justify-between lg:justify-start gap-3 border border-white/20 min-w-0 md:min-w-[260px]">
                        <div className="flex items-center gap-2.5">
                            <div className="bg-[#059669]/10 p-1.5 md:p-2 rounded-xl">
                                <Sparkles className="text-[#059669] w-4 h-4 md:w-5 md:h-5" />
                            </div>
                            <div>
                                <h4 className="text-xs md:text-sm font-bold text-[#059669] leading-tight whitespace-nowrap">Default Resume Generated</h4>
                                <p className="text-[9px] md:text-[10px] text-[#059669]/70 font-medium whitespace-nowrap">your profile is read for application</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProfileProgressBar;
