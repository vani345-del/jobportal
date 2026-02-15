import { useState } from 'react';
import DashboardNavbar from '../../components/layout/DashboardNavbar';
import { Heart, MessageCircle, Share2, MoreVertical, Send, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

// --- TYPES ---

interface Story {
    id: number;
    user: {
        name: string;
        role: string;
        image: string;
        initials?: string;
    };
    content: {
        text: string;
        images?: string[];
    };
    metrics: {
        likes: string;
        comments: string;
        shares: string;
    };
    timestamp: string;
    isFollowing: boolean;
}

interface TrendingTopic {
    label: string;
    color: string;
}

interface Trailblazer {
    name: string;
    role: string;
    image: string;
}

// --- MOCK DATA ---

const STORIES: Story[] = [
    {
        id: 1,
        user: {
            name: "Jaydon Fernandez",
            role: "Full Stack Developer",
            image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/SevenOne_Entertainment_Group_logo.svg/1200px-SevenOne_Entertainment_Group_logo.svg.png" // Using logo placeholder for now or standard avatar
        },
        timestamp: "12 May 2026",
        isFollowing: false,
        content: {
            text: "From Breakdown to Genius, My brutal Startup Journey to a UX/UI Designer🚀 \n\nAfter 47 failed cover letters, 1 rejected call at 3:00AM, I finally landed my dream job. This 3-month cycle of strict learning, building, and applying really paid off. Here is my daily schedule:",
            images: [
                "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&q=80&w=800",
                "https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&q=80&w=800"
            ]
        },
        metrics: { likes: "115k", comments: "122", shares: "12k" }
    },
    {
        id: 2,
        user: {
            name: "Willian Markin",
            role: "CAI at Microsoft",
            image: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80"
        },
        timestamp: "2 Sep 2026",
        isFollowing: true,
        content: {
            text: "From Breakdown to Genius, My brutal Startup Journey to a UX/UI Designer🚀 \n\nNever stop believing in yourself. The road is tough but the view is worth it.",
        },
        metrics: { likes: "15k", comments: "135", shares: "12k" }
    },
    {
        id: 3,
        user: {
            name: "Jaydon Fernandez",
            role: "Full Stack Developer",
            image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80"
        },
        timestamp: "12 May 2026",
        isFollowing: false,
        content: {
            text: "Simplicity is key. Focus on user experience above all else.",
            images: [
                "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&q=80&w=800"
            ]
        },
        metrics: { likes: "115k", comments: "122", shares: "12k" }
    }
];

const TRAILBLAZERS: Trailblazer[] = [
    { name: "Moni Roy", role: "Product Manager @ Google", image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" },
    { name: "John Smith", role: "Frontend Dev @ Airbnb", image: "https://images.unsplash.com/photo-1599566150163-29194dcaad36?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" },
    { name: "Sarah Lee", role: "Designer @ Apple", image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" },
];

const HOT_TOPICS: TrendingTopic[] = [
    { label: "#CareerMoves", color: "bg-yellow-100 text-yellow-800" },
    { label: "#Ui/Uix", color: "bg-blue-100 text-blue-800" },
    { label: "#RemoteJob", color: "bg-green-100 text-green-800" },
    { label: "#WorkWisdom", color: "bg-purple-100 text-purple-800" },
    { label: "#CareerPanda", color: "bg-pink-100 text-pink-800" },
    { label: "#InterviewPro", color: "bg-cyan-100 text-cyan-800" },
];


export default function SuccessStories() {
    const [stories, setStories] = useState<Story[]>(STORIES);

    const toggleFollow = (id: number) => {
        setStories(stories.map(s => s.id === id ? { ...s, isFollowing: !s.isFollowing } : s));
    };

    return (
        <div className="min-h-screen bg-[#F3F1E4] font-[Inter,sans-serif]">
            <DashboardNavbar />

            <main className="max-w-[1440px] xl:max-w-[1600px] 2xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 flex flex-col lg:flex-row gap-8">

                {/* --- LEFT CONTENT: MAIN FEED --- */}
                <div className="flex-1 space-y-6">

                    {/* Header */}
                    <div className="mb-6">
                        <h1 className="text-2xl md:text-3xl xl:text-4xl font-bold text-gray-900 leading-tight">
                            Panda Power Moves Inspiring <span className="text-[#00A36C]">Career Wins!</span>
                        </h1>
                        <p className="text-sm md:text-lg text-gray-500 mt-2">Real people, real growth. Explore inspiring career stories and share your own journey with the CareerPanda community.</p>
                    </div>

                    {/* "Share Your Win" Input Box */}
                    <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gray-200 overflow-hidden shrink-0">
                            <img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" alt="Me" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1 relative">
                            <input
                                type="text"
                                placeholder="Share Your Wins with the Panda Crew ✨"
                                className="w-full bg-gray-50 rounded-full py-2.5 pl-4 pr-12 text-sm md:text-base focus:outline-none focus:ring-1 focus:ring-green-500 border border-transparent focus:border-green-500 transition-all"
                            />
                            <button className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-green-600 p-1">
                                <Send size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Stories Feed */}
                    <div className="space-y-6">
                        {stories.map((story) => (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                key={story.id}
                                className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
                            >
                                {/* Story Header */}
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex gap-3">
                                        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200">
                                            <img src={story.user.image} alt={story.user.name} className="w-full h-full object-cover" />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-gray-900 text-sm md:text-base">{story.user.name}</h3>
                                            <p className="text-xs md:text-sm text-gray-500">{story.user.role}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => toggleFollow(story.id)}
                                            className={`px-3 py-1 text-xs md:text-sm font-bold rounded-full transition-colors ${story.isFollowing ? 'bg-gray-100 text-gray-600' : 'bg-black text-white hover:bg-gray-800'}`}
                                        >
                                            {story.isFollowing ? 'Following' : 'Follow +'}
                                        </button>
                                        <span className="text-xs md:text-sm text-gray-400">{story.timestamp}</span>
                                        <button className="text-gray-400 hover:text-gray-600"><MoreVertical size={16} /></button>
                                    </div>
                                </div>

                                {/* Content */}
                                <div className="mb-4">
                                    <p className="text-sm md:text-base text-gray-700 leading-relaxed whitespace-pre-wrap mb-4">
                                        {story.content.text} <span className="text-green-600 font-semibold cursor-pointer">Read more</span>
                                    </p>

                                    {/* Images Grid */}
                                    {story.content.images && (
                                        <div className={`grid gap-2 ${story.content.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                            {story.content.images.map((img, idx) => (
                                                <div key={idx} className="rounded-xl overflow-hidden h-48 md:h-64">
                                                    <img src={img} alt="Post content" className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex gap-6 pt-4 border-t border-gray-50">
                                    <button className="flex items-center gap-2 text-gray-500 text-xs md:text-sm font-medium hover:text-red-500 transition-colors group">
                                        <Heart size={16} className="group-hover:fill-current md:w-5 md:h-5" /> {story.metrics.likes}
                                    </button>
                                    <button className="flex items-center gap-2 text-gray-500 text-xs md:text-sm font-medium hover:text-blue-500 transition-colors">
                                        <MessageCircle size={16} className="md:w-5 md:h-5" /> {story.metrics.comments}
                                    </button>
                                    <button className="flex items-center gap-2 text-gray-500 text-xs md:text-sm font-medium hover:text-green-500 transition-colors">
                                        <Share2 size={16} className="md:w-5 md:h-5" /> {story.metrics.shares}
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>

                {/* --- RIGHT SIDEBAR: WIDGETS --- */}
                <aside className="w-full lg:w-[340px] shrink-0 space-y-6">

                    {/* Widget 1: Who's Climbing */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <h3 className="font-bold text-gray-900 mb-4 md:text-lg">See Who's Climbing the Bamboo Now! 🎋</h3>
                        <div className="space-y-4 text-xs md:text-sm font-medium text-gray-700">
                            <div className="flex justify-between items-center cursor-pointer hover:text-green-600 transition-colors">
                                <span>Breaking Career Barriers '24 🔥</span> <ArrowRight size={14} />
                            </div>
                            <div className="flex justify-between items-center cursor-pointer hover:text-green-600 transition-colors">
                                <span>From Runway to Reality: Career Wins</span> <ArrowRight size={14} />
                            </div>
                            <div className="flex justify-between items-center cursor-pointer hover:text-green-600 transition-colors">
                                <span>Privacy Pros: Career Switch Stories</span> <ArrowRight size={14} />
                            </div>
                            <div className="flex justify-between items-center cursor-pointer hover:text-green-600 transition-colors">
                                <span>Panda Reflections: Career Journey</span> <ArrowRight size={14} />
                            </div>
                        </div>
                        <button className="w-full mt-6 py-2 border border-[#00A36C] text-[#00A36C] rounded-lg text-xs md:text-sm font-bold hover:bg-green-50 transition-colors">
                            View All
                        </button>
                    </div>

                    {/* Widget 2: Trailblazers */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <h3 className="font-bold text-gray-900 mb-4 md:text-lg">Follow These Career Trailblazers</h3>
                        <div className="space-y-4">
                            {TRAILBLAZERS.map((person, i) => (
                                <div key={i} className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <img src={person.image} alt={person.name} className="w-8 h-8 rounded-full object-cover" />
                                        <div>
                                            <div className="text-xs md:text-sm font-bold text-gray-900">{person.name}</div>
                                            <div className="text-[10px] md:text-xs text-gray-500">{person.role}</div>
                                        </div>
                                    </div>
                                    <button className="bg-black text-white text-[10px] md:text-xs px-3 py-1 rounded-full font-bold hover:bg-gray-800">
                                        Follow +
                                    </button>
                                </div>
                            ))}
                        </div>
                        <button className="w-full mt-6 py-2 border border-[#00A36C] text-[#00A36C] rounded-lg text-xs md:text-sm font-bold hover:bg-green-50 transition-colors">
                            View All
                        </button>
                    </div>

                    {/* Widget 3: Hot Topics */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2 md:text-lg">
                            Hot Topics in the Workplace 🔥
                        </h3>
                        <div className="flex flex-wrap gap-2">
                            {HOT_TOPICS.map((topic) => (
                                <span key={topic.label} className={`px-3 py-1 rounded-full text-[10px] md:text-xs font-bold ${topic.color} cursor-pointer hover:opacity-80 transition-opacity`}>
                                    {topic.label}
                                </span>
                            ))}
                        </div>
                    </div>

                </aside>

            </main>
        </div>
    );
}
