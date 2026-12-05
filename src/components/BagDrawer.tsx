import { useEffect } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatPhp } from '../data/sampleStorefrontData';
import type { BagItem, BranchInfo } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  selectedBranch: BranchInfo;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onInquireStudio: () => void;
}

export function BagDrawer({
  open,
  items,
  selectedBranch,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onInquireStudio,
}: BagDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.pricePhp * item.quantity,
    0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      className="fixed inset-0 z-50 flex justify-end bg-[#493D36]/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#F7F4EF] border-l border-[#E9DED3] flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-[#E9DED3] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-[28px] font-normal text-[#493D36] leading-none">
              Your Bag
            </h2>
            <p className="text-[13px] text-[#777C68] mt-1.5">
              Branch: {selectedBranch.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex items-center justify-center w-10 h-10 -mr-2 text-[#493D36] hover:text-[#777C68] transition-colors"
          >
            <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <ShoppingBag
                className="w-8 h-8 stroke-[1.2] text-[#C9AFA3] mb-4"
                aria-hidden="true"
              />
              <p className="font-serif text-[24px] text-[#493D36] mb-2">
                Your bag is currently empty
              </p>
              <p className="text-[15px] leading-[1.65] text-[#493D36]/70 max-w-xs">
                Explore our signature floral arrangements to begin curating your selection.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E9DED3]">
              {items.map(({ product, quantity }) => (
                <li key={product.id} className="py-5 flex gap-4">
                  <div className="w-20 h-20 shrink-0 bg-[#E9DED3]/50 border border-[#E9DED3] overflow-hidden">
                    <EditorialImage
                      src={product.imageSrc}
                      alt={product.imageAlt}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-[20px] text-[#493D36] leading-tight truncate">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="text-[#493D36]/50 hover:text-[#493D36] transition-colors p-1"
                      >
                        <Trash2 className="w-4 h-4 stroke-[1.4]" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#E9DED3] bg-[#FFFFFF]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, -1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center text-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5 stroke-[1.5]" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-[14px] tabular-nums text-[#493D36]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, 1)}
                          aria-label={`Increase quantity of ${product.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center text-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[1.5]" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="text-[15px] font-medium tabular-nums text-[#493D36]">
                        {formatPhp(product.pricePhp * quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Drawer Footer (Phase 1 Preview Notice — No Checkout / Payment) */}
        <div className="px-6 py-6 border-t border-[#E9DED3] bg-[#E9DED3]/35 space-y-4">
          <div className="flex items-center justify-between text-[16px] text-[#493D36]">
            <span>Estimated Subtotal</span>
            <span className="font-medium tabular-nums">{formatPhp(subtotal)}</span>
          </div>
          <p className="text-[13px] leading-[1.65] text-[#493D36]/75">
            Online ordering and payment are currently in studio preview. Contact our{' '}
            {selectedBranch.name} boutique directly to reserve your arrangement.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onInquireStudio();
            }}
            className="w-full py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
          >
            Contact Studio
          </button>
        </div>
      </aside>
    </div>
  );
}
