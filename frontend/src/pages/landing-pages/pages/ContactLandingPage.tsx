import Navbar from '../../../components/layout/Navbar';
import Footer from '../../../components/layout/Footer';
import AssistanceSection from '../components/contact/AssistanceSection';
import ContactCards from '../components/contact/ContactCards';
import ContactForm from '../components/contact/ContactForm';
import ContactHero from '../components/contact/ContactHero';
import FAQSection from '../components/contact/FAQSection';

export default function ContactLandingPage() {
  return (
    <div className="min-h-screen bg-[#F3F1E4] text-[#0F1729] selection:bg-gray-800 selection:text-white overflow-x-hidden">
      <Navbar />

      <main>
        <ContactHero />
        <ContactCards />
        <AssistanceSection />
        <ContactForm />
        <FAQSection />
      </main>

      <Footer />
    </div>
  );
}
