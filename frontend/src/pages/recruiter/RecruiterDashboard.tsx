import DashboardNavbar from '../../components/layout/DashboardNavbar';

export default function RecruiterDashboard() {
  return (
    <div className="min-h-screen bg-[#F3F1E4]">
      <DashboardNavbar />
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-10">
        <section className="rounded-3xl border border-slate-100 bg-white p-8 md:p-10 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-900 font-jakarta">Recruiter Dashboard</h1>
          <p className="text-slate-600 mt-3 font-jakarta">
            Your recruiter profile has been approved. Recruiter tools and workflows will appear here.
          </p>
        </section>
      </main>
    </div>
  );
}
