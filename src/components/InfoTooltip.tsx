import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';

interface InfoTooltipProps {
  label: string;
  children: ReactNode;
}

interface TooltipPosition {
  left: number;
  top: number;
}

export default function InfoTooltip({ label, children }: InfoTooltipProps): JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const id = `info-tooltip-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  useLayoutEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }

    const updatePosition = (): void => {
      const button = buttonRef.current;
      const tooltip = tooltipRef.current;
      if (!button || !tooltip) return;

      const margin = 12;
      const anchor = button.getBoundingClientRect();
      const box = tooltip.getBoundingClientRect();
      const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - box.width - margin));
      const below = anchor.bottom + 8;
      const top = below + box.height <= window.innerHeight - margin
        ? below
        : Math.max(margin, anchor.top - box.height - 8);

      setPosition({ left, top });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen((open) => !open)}
        className="ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#1F4E34] focus:outline-none focus:ring-2 focus:ring-[#1F4E34]"
      >
        <CircleHelp size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <span
          ref={tooltipRef}
          id={id}
          role="note"
          className="fixed z-[100] w-[min(18rem,calc(100vw-1.5rem))] rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-5 text-slate-700 shadow-lg"
          style={{ left: position?.left ?? 12, top: position?.top ?? 12 }}
        >
          {children}
        </span>
      )}
    </>
  );
}
