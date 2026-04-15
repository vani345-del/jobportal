import { useState, useEffect } from 'react';
import Navbar from '../../../components/layout/Navbar';
import CompanyLogos from '../../../components/homepage/CompanyLogos';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-react';
import { 
  fetchResumeTemplates, 
  selectResumeTemplates, 
  selectResumeTemplatesStatus 
} from '../../../store/slices/resume-builder/templatesSlice';
import TemplatePreviewCard from '../../job-seeker/resume-builder/components/TemplatePreviewCard';
import ResumeUploadProcess from '../../../components/homepage/ResumeUploadProcess';
import SuccessStories from '../../../components/homepage/SuccessStories';
import CareerCta from '../../../components/homepage/CareerCta';
import FaqSection from '../../../components/homepage/FaqSection';
import Footer from '../../../components/layout/Footer';
import type { AppDispatch } from '../../../store';

export default function AiResumeBuilderLanding() {
  const { getToken, isSignedIn } = useAuth();
  const dispatch = useDispatch<AppDispatch>();

  const templates = useSelector(selectResumeTemplates);
  const templatesStatus = useSelector(selectResumeTemplatesStatus);

  const [templateFilterExp, setTemplateFilterExp] = useState('All');
  const [templateSortType, setTemplateSortType] = useState('Trending');

  useEffect(() => {
    const loadTemplates = async () => {
      // For public landing page, fetch templates without authentication
      // Only include token if user is signed in
      let token: string | undefined;
      if (isSignedIn) {
        const fetchedToken = await getToken();
        token = fetchedToken ?? undefined;
      }
      dispatch(fetchResumeTemplates(token));
    };
    loadTemplates();
  }, [dispatch, getToken, isSignedIn]);

  const processedTemplates = templates
    .filter(t => {
      if (templateFilterExp === 'All') return true;
      if (templateFilterExp === 'Fresher') return t.id % 2 === 0;
      if (templateFilterExp === '1-3 Years') return t.id % 3 === 0;
      if (templateFilterExp === '3+ Years') return t.id % 2 !== 0;
      return true;
    })
    .sort((a, b) => {
      if (templateSortType === 'Alphabetical') return (a.template_name || '').localeCompare(b.template_name || '');
      if (templateSortType === 'Newest') return b.id - a.id;
      return a.id - b.id; // Trending
    });

  const aiResumeFaqs = [
    {
      question: 'How does the AI Resume Builder personalize my resume?',
      answer:
        'It adapts your resume using your experience, target roles, and job descriptions to produce role-specific bullets, structure, and keyword alignment.',
    },
    {
      question: 'Can I edit every section after AI generates content?',
      answer:
        'Yes. You can edit headings, bullets, skills, summary, and formatting before exporting so the final version reflects your exact voice and achievements.',
    },
    {
      question: 'Will these templates work with ATS systems?',
      answer:
        'Yes. The templates are ATS-friendly and designed with clean hierarchy, readable sections, and recruiter-friendly formatting.',
    },
    {
      question: 'Can I create different resumes for different jobs?',
      answer:
        'Absolutely. You can duplicate resumes and tailor each version by role, industry, and seniority level without starting from scratch.',
    },
    {
      question: 'Do I need design skills to use the builder?',
      answer:
        'No design skills are required. You pick a template and the builder handles layout quality while you focus on content improvements.',
    },
    {
      question: 'Can I export my resume as PDF and keep editing later?',
      answer:
        'Yes. Export a polished PDF anytime and return later to update content as your experience and goals evolve.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#000000] selection:bg-gray-800 selection:text-white overflow-x-hidden flex flex-col">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative w-full pt-2 sm:pt-4 md:pt-6 flex flex-col items-center justify-start pb-0">
        <div className="max-w-[1400px] w-full px-4 sm:px-6 lg:px-8 mx-auto flex flex-col items-center text-center z-10 relative">
          
          {/* Badge */}
          <div className="inline-flex items-center gap-[6px] sm:gap-[10px] rounded-full border border-gray-200/50 bg-[#A6A6A633] px-3 py-1.5 sm:px-4 sm:py-2 mb-2 sm:mb-3 shadow-sm">
            <div className="flex -space-x-1 sm:-space-x-2">
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/man_pvrvbi.jpg" alt="Professional 1" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027344/100_ustzr3.jpg" alt="Professional 2" />
              <img className="h-4 w-4 sm:h-5 sm:w-5 rounded-full border-2 border-white object-cover" src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770027345/100_1_k6l9gy.jpg" alt="Professional 3" />
            </div>
            <span className="text-[10px] sm:text-[12px] font-medium text-gray-800">
              Trusted by 100+ Global Professionals
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-['Plus_Jakarta_Sans'] font-bold text-[28px] sm:text-[36px] lg:text-[46px] xl:text-[54px] leading-[1.1] tracking-normal mb-2 max-w-[800px] text-[#0F1729]">
            Let's Build Your Dream <br className="hidden lg:block"/> Resume Toge<span className="text-[#388e3c]">ther</span>
          </h1>

          {/* Subheading */}
          <p className="font-['Plus_Jakarta_Sans'] font-medium text-[12px] sm:text-[13px] lg:text-[14px] leading-[1.5] text-[#4B5563] max-w-[800px] mb-3 sm:mb-5 px-2 sm:px-0">
            Build a job-winning resume in minutes. Simple, smart, and made just for you.
          </p>

          {/* Visual Composition Area */}
          <div className="relative w-full max-w-[280px] sm:max-w-[380px] lg:max-w-[480px] xl:max-w-[560px] mx-auto mt-6 sm:mt-8 lg:mt-12 pb-0">
            
            {/* Panda Illustration */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-[70%] sm:-translate-y-[75%] lg:-translate-y-[78%] z-10 w-[45%] sm:w-[40%] lg:w-[38%] max-w-[120px] lg:max-w-[180px]">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770095517/hipanda_iavxvm.png" 
                alt="Peeking Panda" 
                className="w-full h-auto drop-shadow-md"
              />
            </div>

            {/* Main Resume Card Image */}
            <div className="relative z-10 w-full rounded-t-xl bg-white shadow-[0_20px_40px_rgba(0,0,0,0.06)] border border-gray-100 border-b-0 overflow-hidden max-h-[250px] sm:max-h-[350px] lg:max-h-[450px] xl:max-h-[500px]">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1775109381/Group_2_e28zae.png" 
                alt="Resume UI Base" 
                className="w-full h-auto block object-cover object-top"
              />
            </div>

            {/* Left Floating Card (Hidden on mobile) - Above main image */}
            <div className="hidden sm:block absolute top-[20%] left-[-15%] lg:left-[-25%] w-[30%] lg:w-[40%] max-w-[200px] z-30">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091684/3rows_iw6isr.png" 
                alt="Left Floating Sections" 
                className="w-full h-auto drop-shadow-[0_15px_30px_rgba(0,0,0,0.1)] rounded-lg"
              />
            </div>

            {/* Right Editor Toolbar - Above main image */}
            <div className="hidden sm:block absolute top-[15%] right-[-20%] lg:right-[-35%] w-[55%] lg:w-[75%] max-w-[350px] z-30">
              <img 
                src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770091812/textbar_avi2vh.png" 
                alt="Text Editor Toolbar" 
                className="w-full h-auto drop-shadow-[0_15px_30px_rgba(0,0,0,0.1)] rounded-lg lg:rounded-xl"
              />
            </div>

          </div>
        </div>
      </section>

      {/* Company Logos Section */}
      <CompanyLogos />

      {/* TEMPLATES GRID */}
      <section className="w-full max-w-[1400px] xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 z-20 relative">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
            <div>
                <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-gray-900 mb-2">Popular Template Picks For You</h2>
                <p className="text-sm md:text-lg text-gray-500">Choose a template to design a polished, job-ready resume</p>
            </div>
            <div className="flex gap-3 mt-6 md:mt-0">
                <div className="relative">
                    <select
                        value={templateFilterExp}
                        onChange={(e) => setTemplateFilterExp(e.target.value)}
                        className="appearance-none bg-white border border-gray-300 text-gray-700 py-2.5 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm"
                    >
                        <option>All</option>
                        <option>Fresher</option>
                        <option>1-3 Years</option>
                        <option>3+ Years</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>
                </div>
                <div className="relative">
                    <select
                        value={templateSortType}
                        onChange={(e) => setTemplateSortType(e.target.value)}
                        className="appearance-none bg-white border border-gray-300 text-gray-700 py-2.5 pl-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00A36C] focus:border-transparent text-sm font-medium cursor-pointer shadow-sm"
                    >
                        <option>Trending</option>
                        <option>Newest</option>
                        <option>Alphabetical</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>
                </div>
            </div>
        </div>

        {templatesStatus === 'loading' ? (
            <div className="flex justify-center py-16">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#00A36C] border-t-transparent"></div>
            </div>
        ) : templatesStatus === 'succeeded' && processedTemplates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                {processedTemplates.slice(0, 6).map((template) => (
                    <TemplatePreviewCard key={template.id} template={template} />
                ))}
            </div>
        ) : (
            <div className="rounded-xl bg-white border border-gray-200 shadow-sm p-16 text-center text-gray-500">
                No templates match the selected filters or could not be loaded. Please ensure you're signed in to create resumes with valid templates!
            </div>
        )}
      </section>

      {/* Resume Upload / 3 Steps */}
      <ResumeUploadProcess />

      {/* Success Stories with Panda */}
      <div className="relative mt-8 lg:mt-12">
        {/* Right side hanging panda */}
        <div className="absolute -top-14 sm:-top-16 md:-top-20 lg:-top-24 xl:-top-28 right-0 sm:right-1 md:right-3 lg:right-5 xl:right-8 w-[98px] sm:w-[125px] md:w-[170px] lg:w-[238px] xl:w-[310px] z-30 pointer-events-none animate-swing origin-top-right">
            <img src="https://res.cloudinary.com/dinjlr7se/image/upload/v1770110178/leftfallingpanda_gpnh1d.png" alt="Panda hanging" className="w-full h-auto drop-shadow-md" />
        </div>
        <SuccessStories />
      </div>

      {/* Career CTA (Scale Fast...) */}
      <div className="mt-8 lg:mt-12">
        <CareerCta />
      </div>

      {/* FAQ Section */}
      <div className="mt-8 lg:mt-12">
        <FaqSection
          description="Everything you need to build, optimize, and tailor a recruiter-ready resume in minutes."
          faqs={aiResumeFaqs}
        />
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}