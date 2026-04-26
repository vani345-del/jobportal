import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface YouTubeModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  title?: string;
}

export default function YouTubeModal({ isOpen, onClose, videoId, title = 'Demo Video' }: YouTubeModalProps) {
  const [showModal, setShowModal] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setShowModal(isOpen);
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      // Stop video playback by resetting iframe src
      if (iframeRef.current) {
        iframeRef.current.src = 'about:blank';
      }
    }
  }, [isOpen]);

  const handleClose = () => {
    setShowModal(false);
    // Stop video immediately
    if (iframeRef.current) {
      iframeRef.current.src = 'about:blank';
    }
    setTimeout(() => onClose(), 300);
  };

  return (
    <>
      {/* Backdrop */}
      {showModal && (
        <div
          className="fixed inset-0 z-40 bg-black/60 transition-opacity duration-300"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      {/* Modal */}
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-300 ${
          showModal ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={handleClose}
      >
        <div
          className={`w-full max-w-4xl bg-black rounded-lg shadow-2xl overflow-hidden transform transition-all duration-300 ${
            showModal ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Button */}
          <div className="absolute top-4 right-4 z-10">
            <button
              onClick={handleClose}
              className="p-2 hover:bg-gray-800 rounded-full transition-colors"
              aria-label="Close video"
            >
              <X className="w-6 h-6 text-white" />
            </button>
          </div>

          {/* YouTube Embed */}
          <div className="relative w-full pt-[56.25%]">
            <iframe
              ref={iframeRef}
              className="absolute inset-0 w-full h-full"
              src={showModal ? `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1` : 'about:blank'}
              title={title}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          {/* Title */}
          <div className="bg-gray-900 px-6 py-4">
            <h2 className="text-white font-semibold text-lg">{title}</h2>
          </div>
        </div>
      </div>
    </>
  );
}
