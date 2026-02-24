interface JobMatchKeywordsProps {
    skills: string[];
    maxDisplay?: number;
}

export default function JobMatchKeywords({ skills, maxDisplay = 15 }: JobMatchKeywordsProps) {
    // Hide section if no skills
    if (!skills || skills.length === 0) {
        return null;
    }

    // Limit displayed skills
    const displayedSkills = skills.slice(0, maxDisplay);

    return (
        <div className="bg-white rounded-[1.5rem] border border-gray-100 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Job Match Keywords</h2>
            <div className="flex flex-wrap gap-2">
                {displayedSkills.map((skill, index) => (
                    <span
                        key={index}
                        className="px-3 py-1.5 bg-[#DBEAFE] text-[#2563EB] rounded-full text-sm font-semibold"
                    >
                        {skill}
                    </span>
                ))}
            </div>
        </div>
    );
}
