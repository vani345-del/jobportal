import { useNavigate } from 'react-router-dom';

const TOOLS = [
    {
        title: 'Resume Score Checker',
        desc: "Is your resume job-ready? 🐼 Panda's AI checks ATS, keywords, and gives a score — see it",
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/REsumeScorechecker_nwmhos.png',
        route: '/ats-check',
    },
    {
        title: 'Panda Resume Builder',
        desc: 'Create a job-ready resume in minutes! 🐼 Panda makes it ATS-friendly, keyword-smart, and professional.',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/pandaresumebuilder_bwkqvg.png',
        route: '/resume-builder',
    },
    {
        title: 'Cover Letter Generator',
        desc: 'Create a standout cover letter fast! 🐼 Panda makes it personalized, professional, and ATS-ready.',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770281737/coverlettergeneration_gjotij.png',
        route: '/cover-letters',
    },
    {
        title: 'Your Job Compass',
        desc: 'Find your perfect fit! 🐼 Panda scans your skills and experience. Smart. Fast. Spot-on.',
        image: 'https://res.cloudinary.com/dinjlr7se/image/upload/v1770281736/yourjobcompass_h1tsat.png',
        route: '/job-match',
    },
];

function ToolCard({ tool, navigate }: { tool: typeof TOOLS[0]; navigate: (r: string) => void }) {
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => navigate(tool.route)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(tool.route); }
            }}
            className="bg-gradient-to-b from-white to-[#E5FFF7] px-4 py-4 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all flex items-center gap-3 cursor-pointer group hover:-translate-y-0.5"
        >
            <div className="w-12 h-12 shrink-0">
                <img src={tool.image} alt={tool.title} className="w-full h-full object-contain" />
            </div>
            <div className="flex-1 min-w-0">
                <h4 className="font-bold text-gray-900 text-sm mb-0.5 group-hover:text-[#059669] transition-colors leading-tight">
                    {tool.title}
                </h4>
                <p className="text-[11px] text-gray-500 leading-snug line-clamp-2">{tool.desc}</p>
            </div>
        </div>
    );
}

export default function ToolsGrid() {
    const navigate = useNavigate();
    const topRow = TOOLS.slice(0, 3);
    const bottomRow = TOOLS.slice(3);

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {topRow.map((tool) => <ToolCard key={tool.title} tool={tool} navigate={navigate} />)}
            </div>
            {bottomRow.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {bottomRow.map((tool) => (
                        <div key={tool.title} className="sm:col-span-1">
                            <ToolCard tool={tool} navigate={navigate} />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
