import { useEffect, useRef } from "react";

/**
 * Full-screen overlay modal. Closes on backdrop click or Escape.
 * On mobile it slides up from the bottom; on desktop it's a centered card.
 */
export default function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={`relative bg-paper rounded-t-2xl sm:rounded-xl shadow-xl
          w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}
          max-h-[90vh] overflow-y-auto
          animate-[slideUp_200ms_ease-out]
          sm:animate-[fadeScale_150ms_ease-out]`}
      >
        {/* Header */}
        <div className="sticky top-0 bg-paper/90 backdrop-blur-sm border-b border-ink/10 px-5 py-4 flex items-center justify-between z-10">
          <h2 className="font-display text-lg leading-tight">{title}</h2>
          <button
            onClick={onClose}
            className="p-1.5 -mr-1.5 rounded-md hover:bg-paper-soft transition-colors"
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path
                d="M4 4L12 12M12 4L4 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-5">{children}</div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to   { transform: translateY(0); }
        }
        @keyframes fadeScale {
          from { opacity: 0; transform: scale(0.97); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
