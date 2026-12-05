import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface AdminAccordionProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  badge?: ReactNode;
  rightMeta?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (nextOpen: boolean) => void;
  compact?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function AdminAccordion({
  title,
  eyebrow,
  subtitle,
  badge,
  rightMeta,
  defaultOpen = false,
  open,
  onToggle,
  compact = false,
  className = '',
  contentClassName = '',
  children,
}: AdminAccordionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (open === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section
      className={`bg-white border border-[#E9DED3] overflow-hidden ${className}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-3 text-left transition-colors hover:bg-[#F7F4EF]/70 ${
          compact ? 'px-3.5 py-2.5 sm:px-4' : 'px-4 py-3 sm:px-5 sm:py-3.5'
        }`}
      >
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68] mb-0.5 truncate">
              {eyebrow}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h2
              className={`font-serif text-[#493D36] leading-tight truncate ${
                compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
              }`}
            >
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="text-xs text-[#6A5E56] mt-0.5 line-clamp-2">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {rightMeta}
          <ChevronDown
            className={`w-4 h-4 text-[#6A5E56] transition-transform duration-200 shrink-0 ${
              isOpen ? 'rotate-180 text-[#493D36]' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </button>

      {isOpen && (
        <div
          className={`border-t border-[#E9DED3] ${
            compact
              ? 'px-3.5 py-3 sm:px-4 sm:py-3.5'
              : 'px-4 py-4 sm:px-5 sm:py-5'
          } ${contentClassName}`}
        >
          {children}
        </div>
      )}
    </section>
  );
}

interface AdminRowAccordionProps {
  header: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * Compact expandable list row designed for mobile & tablet (< lg) views
 * in place of horizontally scrolling multi-column tables.
 */
export function AdminRowAccordion({
  header,
  defaultOpen = false,
  children,
}: AdminRowAccordionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-[#F7F4EF]/60 transition-colors"
      >
        <div className="min-w-0 flex-1">{header}</div>
        <ChevronDown
          className={`w-4 h-4 text-[#6A5E56] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#493D36]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="px-3.5 pb-3.5 pt-2.5 bg-[#FAF8F4] border-t border-[#E9DED3]/80 space-y-2.5 text-xs">
          {children}
        </div>
      )}
    </div>
  );
}
