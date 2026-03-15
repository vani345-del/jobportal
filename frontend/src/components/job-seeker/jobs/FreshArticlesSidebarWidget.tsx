import { useNavigate } from 'react-router-dom';
export function FreshArticlesSidebarWidget() {
    const navigate = useNavigate();
    const articles = [
        {
            image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1771601399/Frame_310_4_dekwpc.png",
            title: "How to Make Your LinkedIn Work for You, Not Just Your Resume"
        },
        {
            image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1771600997/Frame_310_1_habfhg.png",
            title: "The Power of Mentors in Shaping Your Career"
        },
        {
            image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1771601096/Frame_310_3_steuo6.png",
            title: "How to Bounce Back from Rejection in Your Job Search"
        },
        {
            image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1771601100/Frame_310_2_ucw82u.png",
            title: "Upskilling: The Secret Weapon for Career Growth"
        },
        {
            image: "https://res.cloudinary.com/dinjlr7se/image/upload/v1771600912/Frame_310_abo2gz.png",
            title: "How to Make Your LinkedIn Work for You, Not Just Your Resume"
        }
    ];

    return (
        <div
            className="rounded-[20px] p-6 border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-xl transition-all duration-500"
            style={{ background: 'linear-gradient(180deg, #FFFFFF 0%, #D2E5FF 100%)' }}
        >
            {/* Header Area */}
            <h3 className="font-['Plus_Jakarta_Sans'] font-semibold text-gray-900 text-[18px] md:text-[24px] leading-[31px] tracking-tight mb-8">
                Fresh Articles for Your Career
            </h3>

            {/* Cards List */}
            <div className="space-y-4">
                {articles.map((article, index) => (
                    <div
                        key={index}
                        className="bg-white rounded-[1.2rem] p-4 flex gap-4 border border-white/50 shadow-sm hover:shadow-md transition-all cursor-pointer group/card"
                        onClick={() => navigate('/resources/articles')}
                    >
                        {/* Left Side: Image */}
                        <div className="w-[100px] h-full shrink-0 overflow-hidden rounded-lg">
                            <img
                                src={article.image}
                                alt={`Article ${index + 1}`}
                                className="w-full h-full object-cover group-hover/card:scale-110 transition-transform duration-700"
                            />
                        </div>

                        {/* Right Side: Text Information */}
                        <div className="flex-1 pt-0.5">
                            <h4 className="text-[14px] font-bold text-gray-800 leading-[1.3] line-clamp-3">
                                {article.title}
                            </h4>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
