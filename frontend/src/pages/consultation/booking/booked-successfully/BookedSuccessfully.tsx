import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@clerk/clerk-react";
import DashboardNavbar from '../../../../components/layout/DashboardNavbar';
import { getApiUrl } from "../../../../config/api";
import { uploadConsultationResume } from '../../../../pages/resources/services/cloudinaryService';
import { formatUtcToLocal, parseUtcTimestamp } from '../../../../lib/dateTime';
import {
  ArrowLeft,
  CheckCircle2,
  User,
  Calendar,
  Clock,
  Video,
  FileText,
  Check,
  ExternalLink,
} from "lucide-react";

/**
 * Main Consultation Confirmation Component
 * Replicates the provided Figma UI with a clean, responsive layout.
 */
const BookedSuccessfully: React.FC = () => {
  const location = useLocation();
  const booking = location.state?.booking;
  const { getToken } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Fallback to mock data if accessed directly without state
  const consultationData = booking
    ? (() => {
        const parsedStart = parseUtcTimestamp(booking.scheduled_at);
        const startTime = parsedStart
          ? new Date(parsedStart.valueOf())
          : booking.scheduled_at ? new Date(booking.scheduled_at) : new Date();

        // Validate the date
        const isValidDate = startTime instanceof Date && !isNaN(startTime.getTime());
        const safeStartTime = isValidDate ? startTime : new Date();
        const durationMin = booking.duration_min || 45;

        return {
          consultant:
            `${booking.consultant?.consultant?.first_name || ""} ${booking.consultant?.consultant?.last_name || ""}`.trim() ||
            "Consultant",
          role: booking.consultant?.current_position || "Career Consultant",
          date: booking.scheduled_at ? formatUtcToLocal(booking.scheduled_at, {
            format: 'ddd, MMM D',
            fallback: 'Date TBD',
          }) : 'Date TBD',
          time: booking.scheduled_at ? formatUtcToLocal(booking.scheduled_at, {
            format: 'hh:mm A',
            fallback: 'Time TBD',
          }) : 'Time TBD',
          type: booking.service?.title || booking.service?.service || "Consultation",
          method: booking.meeting_link ? "Google Meet" : "Video Call",
          meetLink: booking.meeting_link || null,
          startTime: safeStartTime,
          endTime: new Date(safeStartTime.getTime() + durationMin * 60000),
        };
      })()
    : {
        consultant: "Marcus Thorne",
        role: "Senior Tech Recruiter",
        date: "Mon, May 24th",
        time: "10:30 AM - 11:15 AM",
        type: "Resume Deep Dive",
        method: "Video Call",
        meetLink: null as string | null,
        startTime: new Date(new Date().setHours(10, 30, 0, 0)),
        endTime: new Date(new Date().setHours(11, 15, 0, 0)),
      };

  const formatCalendarDate = (value: Date) => {
    // Validate date before formatting
    if (!(value instanceof Date) || isNaN(value.getTime())) {
      return new Date().toISOString().replace(/-|:|\.\d\d\d/g, "");
    }
    return value.toISOString().replace(/-|:|\.\d\d\d/g, "");
  };

  const calendarTitle = `Consultation with ${consultationData.consultant}`;
  const calendarDescription = `Session Type: ${consultationData.type}\nMethod: ${consultationData.method}`;
  const calendarLocation = consultationData.meetLink || consultationData.method;

  const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(calendarTitle)}&dates=${formatCalendarDate(consultationData.startTime)}/${formatCalendarDate(consultationData.endTime)}&details=${encodeURIComponent(calendarDescription)}&location=${encodeURIComponent(calendarLocation)}`;
  const outlookCalendarUrl = `https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&startdt=${consultationData.startTime.toISOString()}&enddt=${consultationData.endTime.toISOString()}&subject=${encodeURIComponent(calendarTitle)}&body=${encodeURIComponent(calendarDescription)}&location=${encodeURIComponent(calendarLocation)}`;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !booking) return;

    try {
      setUploading(true);
      const url = await uploadConsultationResume(file);

      const token = await getToken();
      const response = await axios.patch(
        getApiUrl(`/api/consultations/my-sessions/${booking.id}/resume`),
        {
          resumeUrl: url,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!response?.data?.resume_url) {
        throw new Error('Resume uploaded to storage but failed to save in database.');
      }

      setUploadSuccess(true);
    } catch (err) {
      console.error("Failed to upload resume", err);
      alert(
        "Failed to upload resume. Please try again or bring it to the meeting.",
      );
    } finally {
      setUploading(false);
    }
  };

  const hasResumeUploaded = uploadSuccess || Boolean(booking?.resume_url);
  const totalSteps = 2;
  const currentStep = hasResumeUploaded ? 2 : 1;
  const progressPercent = ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className="min-h-screen bg-[#F9F8F4] font-sans text-slate-800">
      <DashboardNavbar />
      <main className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 md:pt-5 md:pb-8">
        <div className="relative w-full">
          <div className="mb-6 md:mb-8 sm:absolute sm:left-0 sm:top-1 sm:mb-0">
            <Link
              to="/consultation"
              className="inline-flex items-center text-[#00A859] font-bold hover:opacity-80 transition-opacity"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Go to Consultation Hub
            </Link>
          </div>

          {/* Success Icon and Title */}
          <div className="mx-auto mb-10 max-w-lg text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-[#E6F7ED] rounded-full mb-6">
              <CheckCircle2 className="w-10 h-10 text-[#00A859]" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold mb-3 text-gray-900">
              Consultation Successfully Booked!
            </h1>
            <p className="text-gray-500 max-w-lg mx-auto text-lg leading-relaxed">
              Your session is confirmed. We've sent a calendar invitation and
              receipt to your email address.
            </p>
          </div>
        </div>

        <div className="max-w-3xl mx-auto">
          <section className="flex flex-col items-center">

        {/* Session Summary Card */}
        <div className="w-full bg-white rounded-[32px] shadow-sm border border-gray-100 p-8 mb-6">
          <div className="flex items-center gap-2 mb-8">
            <FileText className="w-5 h-5 text-[#00A859]" />
            <h2 className="text-xl font-bold text-gray-900">Session Summary</h2>
          </div>

          {/* Meeting Joining Information */}
          <div className="mb-8 overflow-hidden rounded-2xl border border-[#00A859]/20 bg-[#F4FDF7]">
            <div className="flex items-center gap-3 bg-[#E6F7ED] px-6 py-3 border-b border-[#00A859]/10">
              <Video className="w-5 h-5 text-[#00A859]" />
              <h3 className="text-sm font-bold text-[#00A859] uppercase tracking-wider">
                Joining Information
              </h3>
            </div>
            
            <div className="p-6">
              {consultationData.meetLink ? (
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <div className="flex-1 min-w-0 bg-white border border-gray-100 rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm">
                    <ExternalLink className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    <span className="text-sm font-medium text-gray-600 truncate">
                      {consultationData.meetLink}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(consultationData.meetLink!);
                        // Optional: trigger a toast or temporary "Copied!" state
                      }}
                      className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white border-2 border-[#00A859] text-[#00A859] hover:bg-[#F4FDF7] px-5 py-2.5 rounded-xl font-bold text-sm transition-all"
                    >
                      Copy Link
                    </button>
                    <a
                      href={consultationData.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#00A859] hover:bg-[#00904C] text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-md shadow-green-100"
                    >
                      Join Now
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-800">
                      Generating Meeting Link...
                    </p>
                    <p className="text-xs text-gray-500">
                      We're setting up your session. The link will also be sent to your email shortly.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {/* Consultant Info */}
            <div className="bg-[#F9F8F4] p-5 rounded-2xl border border-gray-50">
              <div className="flex items-center gap-2 mb-3">
                <User className="w-4 h-4 text-[#00A859]" />
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                  Consultant
                </span>
              </div>
              <p className="font-bold text-gray-900 mb-0.5">
                {consultationData.consultant}
              </p>
              <p className="text-sm text-[#00A859] font-medium">
                {consultationData.role}
              </p>
            </div>

            {/* Date & Time */}
            <div className="bg-[#F9F8F4] p-5 rounded-2xl border border-gray-50">
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-[#00A859]" />
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                  Date & Time
                </span>
              </div>
              <p className="font-bold text-gray-900 mb-0.5">
                {consultationData.date}
              </p>
              <p className="text-sm text-gray-500 font-medium">
                {consultationData.time}
              </p>
            </div>

            {/* Session Type */}
            <div className="bg-[#F9F8F4] p-5 rounded-2xl border border-gray-50">
              <div className="flex items-center gap-2 mb-3">
                <Video className="w-4 h-4 text-[#00A859]" />
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                  Session Type
                </span>
              </div>
              <p className="font-bold text-gray-900 mb-0.5">
                {consultationData.type}
              </p>
              {consultationData.meetLink ? (
                <a
                  href={consultationData.meetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#00A859] font-semibold hover:underline flex items-center gap-1 leading-tight"
                >
                  <ExternalLink className="w-3 h-3" />
                  Google Meet
                </a>
              ) : (
                <p className="text-sm text-gray-500 font-medium leading-tight">
                  {consultationData.method}
                </p>
              )}
            </div>
          </div>

          <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row justify-center gap-4">
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl bg-[#00A859] hover:bg-[#00904C] text-white font-bold px-6 py-3 transition-colors"
            >
              Add to Google Calendar
            </a>
            <a
              href={outlookCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-800 font-bold px-6 py-3 transition-colors"
            >
              Add to Outlook
            </a>
          </div>
        </div>

        {/* Next Steps Card */}
        <div className="w-full bg-white rounded-[32px] shadow-sm border border-gray-100 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-900">Next Steps</h2>
            <span className="bg-[#EBF4FF] text-[#2563EB] text-[10px] font-bold px-3 py-1 rounded-md uppercase tracking-wider">
              Step {currentStep} of {totalSteps}
            </span>
          </div>

          <p className="text-gray-500 mb-10 text-lg">
            {hasResumeUploaded
              ? "Great! Your resume is uploaded and shared with your consultant."
              : "Prepare for your session by uploading your resume so your consultant can review it beforehand."}
          </p>

          {/* Progress Bar Container */}
          <div className="relative mb-8 px-2">
            <div className="absolute top-1.5 left-2 right-2 h-1.5 bg-gray-100 rounded-full">
              <div
                className="h-full bg-[#00A859] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="relative flex justify-between">
              <div className="flex flex-col items-start w-24">
                <div className="w-4 h-4 rounded-full bg-[#00A859] border-2 border-[#00A859] flex items-center justify-center z-10 shadow-sm">
                  <Check className="w-2.5 h-2.5 text-white stroke-[4]" />
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center border border-[#00A859] rounded-full bg-[#E6F7ED]">
                    <Check className="w-3 h-3 text-[#00A859] stroke-[3]" />
                  </div>
                  <span className="text-[11px] font-bold text-[#00A859] uppercase tracking-tight">
                    Booking
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end w-32">
                {hasResumeUploaded ? (
                  <div className="w-4 h-4 rounded-full bg-[#00A859] border-2 border-[#00A859] flex items-center justify-center z-10 shadow-sm">
                    <Check className="w-2.5 h-2.5 text-white stroke-[4]" />
                  </div>
                ) : (
                  <div className="w-4 h-4 rounded-full bg-white border-2 border-[#00A859] ring-4 ring-[#E6F7ED] z-10 shadow-sm" />
                )}
                <div className="mt-4 flex items-center gap-2">
                  {hasResumeUploaded ? (
                    <div className="w-5 h-5 flex items-center justify-center border border-[#00A859] rounded-full bg-[#E6F7ED]">
                      <Check className="w-3 h-3 text-[#00A859] stroke-[3]" />
                    </div>
                  ) : (
                    <div className="w-5 h-5 flex items-center justify-center border-2 border-[#00A859] rounded-full bg-white" />
                  )}
                  <span className="text-[11px] font-bold uppercase tracking-tight text-[#00A859]">
                    Resume Uploaded
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-8">
            {hasResumeUploaded ? (
              <div className="flex items-center gap-2 text-[#00A859] font-bold px-6 py-4 bg-[#E6F7ED] border border-[#00A859]/20 rounded-xl shadow-sm">
                <CheckCircle2 size={20} /> Resume Uploaded!
              </div>
            ) : (
              <label className="cursor-pointer bg-[#00A859] text-white px-10 py-4 rounded-xl font-bold hover:bg-[#00904C] transition-all shadow-lg shadow-green-100 active:scale-[0.98]">
                {uploading ? "Uploading..." : "Upload Resume"}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={uploading || !booking}
                />
              </label>
            )}
          </div>
        </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default BookedSuccessfully;
