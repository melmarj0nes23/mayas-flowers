import { useEffect } from 'react';
import { MapPin, User, X } from 'lucide-react';
import type { BranchId, BranchInfo } from '../types/storefront';

interface AccountDrawerProps {
  open: boolean;
  branches: BranchInfo[];
  selectedBranchId: BranchId;
  onSelectBranch: (id: BranchId) => void;
  onClose: () => void;
}

export function AccountDrawer({
  open,
  branches,
  selectedBranchId,
  onSelectBranch,
  onClose,
}: AccountDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Client preferences"
      className="fixed inset-0 z-50 flex justify-end bg-[#493D36]/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#F7F4EF] border-l border-[#E9DED3] flex flex-col justify-between p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between pb-5 border-b border-[#E9DED3]">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 stroke-[1.4] text-[#777C68]" aria-hidden="true" />
              <h2 className="font-serif text-[28px] font-normal text-[#493D36] leading-none">
                Client Studio
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close client studio panel"
              className="inline-flex items-center justify-center w-10 h-10 -mr-2 text-[#493D36] hover:text-[#777C68] transition-colors"
            >
              <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
            </button>
          </div>

          <div className="py-8 space-y-8">
            <div>
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-3">
                Preferred Branch
              </p>
              <div className="space-y-3">
                {branches.map((branch) => {
                  const isSelected = branch.id === selectedBranchId;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => onSelectBranch(branch.id)}
                      className={`w-full text-left p-4 border transition-colors ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#493D36]'
                          : 'bg-[#E9DED3]/25 border-[#E9DED3] hover:border-[#C9AFA3]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-serif text-[22px] text-[#493D36]">
                          {branch.name}
                        </span>
                        <MapPin
                          className={`w-4 h-4 stroke-[1.4] ${
                            isSelected ? 'text-[#493D36]' : 'text-[#493D36]/40'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-[14px] leading-[1.55] text-[#493D36]/75">{branch.address}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#E9DED3] pt-6">
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-2">
                Member Accounts
              </p>
              <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
                Personal client accounts, saved recipient notes, and order tracking will be introduced in an upcoming release of Maya&apos;s Flower Shop.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 px-6 border border-[#493D36] text-[#493D36] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#493D36] hover:text-[#F7F4EF] transition-colors"
        >
          Return to Storefront
        </button>
      </aside>
    </div>
  );
}
