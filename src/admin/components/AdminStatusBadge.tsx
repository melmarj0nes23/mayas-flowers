interface AdminStatusIndicatorProps {
  value: string;
}

const TONE_MAP: Record<string, { dot: string; text: string; label?: string }> = {
  // Orders
  pending: { dot: 'bg-[#C9AFA3]', text: 'text-[#493D36]' },
  confirmed: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  preparing: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  ready: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  out_for_delivery: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  completed: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  cancelled: { dot: 'bg-[#8F4A43]', text: 'text-[#8F4A43]' },

  // Payments
  unpaid: { dot: 'bg-[#C9AFA3]', text: 'text-[#6A5E56]' },
  pending_verification: {
    dot: 'bg-[#B48A5A]',
    text: 'text-[#493D36]',
    label: 'Pending Verification',
  },
  deposit_paid: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  partially_paid: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  paid: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  verified: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  rejected: { dot: 'bg-[#8F4A43]', text: 'text-[#8F4A43]' },
  refunded: { dot: 'bg-[#8F4A43]', text: 'text-[#8F4A43]' },
  voided: { dot: 'bg-[#8F4A43]', text: 'text-[#8F4A43]' },

  // Expenses & Inquiries & Catalog
  recorded: { dot: 'bg-[#C9AFA3]', text: 'text-[#493D36]' },
  approved: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  new: { dot: 'bg-[#B48A5A]', text: 'text-[#493D36]' },
  in_progress: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  quoted: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  closed: { dot: 'bg-[#6A5E56]', text: 'text-[#6A5E56]' },
  active: { dot: 'bg-[#777C68]', text: 'text-[#493D36]' },
  inactive: { dot: 'bg-[#C9AFA3]', text: 'text-[#6A5E56]' },
};

function formatStatusLabel(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function AdminStatusBadge({ value }: AdminStatusIndicatorProps) {
  const config = TONE_MAP[value] ?? {
    dot: 'bg-[#C9AFA3]',
    text: 'text-[#493D36]',
  };
  const label = config.label ?? formatStatusLabel(value);

  return (
    <span
      className={`inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap ${config.text}`}
    >
      <span
        className={`h-2 w-2 rounded-full shrink-0 ${config.dot}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
