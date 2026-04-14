import { Clock3, ShieldCheck, X } from 'lucide-react';

interface ArticleReviewSubmissionModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading?: boolean;
}

export default function ArticleReviewSubmissionModal({
  open,
  onClose,
  onConfirm,
  loading,
}: ArticleReviewSubmissionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/45 backdrop-blur-[1px] p-4 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600 mb-1">Publishing Review</p>
            <h2 className="text-xl font-bold text-slate-900">Verification is underway</h2>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4" />
              Your article will be reviewed by admins before publishing.
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            After submission, your article moves to the approval queue. It will become public only after an admin approves it.
          </p>

          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Clock3 className="w-4 h-4 text-amber-500" />
            Estimated time: 24-48 hrs
          </div>
        </div>

        <div className="px-6 pb-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="rounded-xl bg-[#00A16A] py-2.5 text-sm font-semibold text-white hover:bg-[#008A59] disabled:opacity-50"
          >
            {loading ? 'Submitting...' : 'Submit for Review'}
          </button>
        </div>
      </div>
    </div>
  );
}
