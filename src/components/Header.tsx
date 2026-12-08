import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, MapPin, Menu, ShoppingBag, User, X } from 'lucide-react';
import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { BranchId, BranchInfo, StorefrontRoute } from '../types/storefront';

interface HeaderProps {
  activeRoute: StorefrontRoute;
  onNavigate: (route: StorefrontRoute) => void;
  branches: BranchInfo[];
  selectedBranchId: BranchId;
  onSelectBranch: (branchId: BranchId) => void;
  bagCount: number;
  onOpenBag: () => void;
  onOpenAccount: () => void;
  stickySubBar?: ReactNode;
}

const NAV_ITEMS: { id: StorefrontRoute; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'shop', label: 'Shop Flowers' },
  { id: 'occasions', label: 'Moments' },
  { id: 'track', label: 'Track Order' },
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact' },
];

const BRANCH_FACEBOOK_URLS: Record<BranchId, string> = {
  calaca: 'https://www.facebook.com/profile.php?id=61596202048450',
  lemery: 'https://www.facebook.com/profile.php?id=61570833030065',
};

const SHARED_SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/mayas.flowershop',
  tiktok: 'https://www.tiktok.com/@mayas.flowershop',
  x: 'https://x.com/mayas_flowers',
} as const;

export function Header({
  activeRoute,
  onNavigate,
  branches,
  selectedBranchId,
  onSelectBranch,
  bagCount,
  onOpenBag,
  onOpenAccount,
  stickySubBar,
}: HeaderProps) {
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [mobileBranchMenuOpen, setMobileBranchMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const branchDropdownRef = useRef<HTMLDivElement>(null);
  const mobileBranchDropdownRef = useRef<HTMLDivElement>(null);
  const restoreScrollOnCloseRef = useRef(true);

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        branchDropdownRef.current &&
        !branchDropdownRef.current.contains(event.target as Node)
      ) {
        setBranchMenuOpen(false);
      }
      if (
        mobileBranchDropdownRef.current &&
        !mobileBranchDropdownRef.current.contains(event.target as Node)
      ) {
        setMobileBranchMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setBranchMenuOpen(false);
        setMobileBranchMenuOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useLayoutEffect(() => {
    if (!mobileMenuOpen) return;
    restoreScrollOnCloseRef.current = true;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';

    return () => {
      const prevScrollBehavior = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';

      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;

      if (restoreScrollOnCloseRef.current) {
        window.scrollTo({
          top: scrollY,
          left: 0,
          behavior: 'instant' as ScrollBehavior,
        });
      }

      requestAnimationFrame(() => {
        html.style.scrollBehavior = prevScrollBehavior;
      });
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (route: StorefrontRoute) => {
    restoreScrollOnCloseRef.current = false;
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-[#F7F4EF]/95 backdrop-blur-sm text-[#493D36]">
      {/* Primary Navigation Row */}
      <div className="border-b border-[#E9DED3]">
        <div className="max-w-[1520px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 h-[68px] lg:h-[76px] flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
          {/* Left: Wordmark (plus mobile menu toggle on small screens) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 text-[#493D36] hover:text-[#777C68] transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 stroke-[1.5]" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5 stroke-[1.5]" aria-hidden="true" />
              )}
            </button>

            <a
              href={ROUTE_REGISTRY.home.path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  handleNavClick('home');
                }
              }}
              className="inline-flex items-center gap-2 sm:gap-2.5 font-serif text-[25px] sm:text-[32px] font-normal tracking-[-0.01em] text-[#493D36] whitespace-nowrap shrink-0 leading-none"
            >
              <img
                src="/assets/maya-logo.png"
                alt="Maya's Flower Shop logo"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover shrink-0"
              />
              <span>Maya&apos;s.</span>
            </a>
          </div>

          {/* Center: Navigation Links (Desktop) */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center justify-center gap-8 xl:gap-10"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <a
                  key={item.id}
                  href={ROUTE_REGISTRY[item.id].path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      handleNavClick(item.id);
                    }
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1.5 text-[14px] xl:text-[15px] tracking-[0.05em] whitespace-nowrap shrink-0 transition-colors duration-200 ${
                    isActive
                      ? 'text-[#493D36] font-medium'
                      : 'text-[#493D36]/75 hover:text-[#493D36]'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 right-0 bottom-0 h-px bg-[#493D36] transition-transform duration-200 origin-left ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Right: Account & Shopping Bag Icons */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Account"
              className="inline-flex items-center justify-center w-10 h-10 text-[#493D36] hover:text-[#777C68] transition-colors duration-150"
            >
              <User className="w-[19px] h-[19px] stroke-[1.4]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              aria-label={`Shopping bag${bagCount > 0 ? `, ${bagCount} items` : ''}`}
              className="inline-flex items-center justify-center gap-1.5 min-w-10 h-10 px-1 text-[#493D36] hover:text-[#777C68] transition-colors duration-150"
            >
              <ShoppingBag className="w-[19px] h-[19px] stroke-[1.4]" aria-hidden="true" />
              {bagCount > 0 && (
                <span className="text-[13px] font-medium tabular-nums text-[#493D36]">
                  ({bagCount})
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Discreet Branch Selector Bar (Desktop only; moved into mobile hamburger menu below lg) */}
      <div className="hidden lg:block border-b border-[#E9DED3]/80 bg-[#F7F4EF]/95">
        <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 h-10 flex items-center justify-between text-[13px] text-[#493D36]/80">
          <div className="relative flex items-center min-w-0" ref={branchDropdownRef}>
            <button
              type="button"
              onClick={() => setBranchMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={branchMenuOpen}
              className="inline-flex items-center gap-2 py-1.5 text-[13px] tracking-[0.02em] text-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap min-w-0 max-w-full"
            >
              <MapPin className="w-3.5 h-3.5 stroke-[1.5] text-[#777C68] shrink-0" aria-hidden="true" />
              <span className="text-[#493D36]/65">Studio Branch:</span>
              <span className="font-medium text-[#493D36] truncate">{selectedBranch.name}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 stroke-[1.5] text-[#493D36]/70 transition-transform duration-150 ${
                  branchMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {branchMenuOpen && (
              <div
                role="listbox"
                aria-label="Select studio branch"
                className="absolute left-0 top-full mt-1 w-[min(18rem,calc(100vw-2.5rem))] bg-[#FFFFFF] border border-[#E9DED3] py-1.5 shadow-[0_12px_32px_-12px_rgba(73,61,54,0.12)] z-40"
              >
                {branches.map((branch) => {
                  const isSelected = branch.id === selectedBranchId;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectBranch(branch.id);
                        setBranchMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 flex flex-col gap-0.5 transition-colors ${
                        isSelected
                          ? 'bg-[#F7F4EF] text-[#493D36]'
                          : 'text-[#493D36]/80 hover:bg-[#F7F4EF]/60 hover:text-[#493D36]'
                      }`}
                    >
                      <span className="text-[14px] font-medium flex items-center justify-between">
                        <span>{branch.name}</span>
                        {isSelected && (
                          <span className="text-[11px] tracking-[0.08em] uppercase text-[#777C68]">
                            Selected
                          </span>
                        )}
                      </span>
                      <span className="text-[12px] text-[#493D36]/65 truncate">
                        {branch.address}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="text-[12px] tracking-[0.05em] text-[#777C68] whitespace-nowrap">
            Batangas Floral Atelier
          </span>
        </div>
      </div>

      {/* Slim Mobile Branch Selector Bar (Landing page only so it never stacks with Shop sticky tabs) */}
      {activeRoute === 'home' && (
        <div className="lg:hidden border-b border-[#E9DED3]/80 bg-[#F7F4EF]/95">
          <div className="px-4 sm:px-8 h-9 flex items-center justify-between text-[12.5px] text-[#493D36]/80">
            <div
              className="relative flex items-center min-w-0 flex-1"
              ref={mobileBranchDropdownRef}
            >
              <button
                type="button"
                onClick={() => setMobileBranchMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={mobileBranchMenuOpen}
                className="w-full inline-flex items-center justify-between gap-2 py-1 text-[12.5px] tracking-[0.02em] text-[#493D36] hover:text-[#777C68] transition-colors min-w-0"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin
                    className="w-3.5 h-3.5 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[#493D36]/65 shrink-0">Studio:</span>
                  <span className="font-medium text-[#493D36] truncate">
                    {selectedBranch.name}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.1em] text-[#777C68] shrink-0">
                  <span>Switch</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 stroke-[1.5] transition-transform duration-150 ${
                      mobileBranchMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {mobileBranchMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Select studio branch"
                  className="absolute left-0 right-0 top-full mt-1 bg-[#FFFFFF] border border-[#E9DED3] py-1.5 shadow-[0_12px_32px_-12px_rgba(73,61,54,0.12)] z-40"
                >
                  {branches.map((branch) => {
                    const isSelected = branch.id === selectedBranchId;
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelectBranch(branch.id);
                          setMobileBranchMenuOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 flex flex-col gap-0.5 transition-colors ${
                          isSelected
                            ? 'bg-[#F7F4EF] text-[#493D36]'
                            : 'text-[#493D36]/80 hover:bg-[#F7F4EF]/60 hover:text-[#493D36]'
                        }`}
                      >
                        <span className="text-[14px] font-medium flex items-center justify-between">
                          <span>{branch.name}</span>
                          {isSelected && (
                            <span className="text-[11px] tracking-[0.08em] uppercase text-[#777C68]">
                              Selected
                            </span>
                          )}
                        </span>
                        <span className="text-[12px] text-[#493D36]/65 truncate">
                          {branch.address}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional Persistent Sub-Bar anchored flush to the bottom edge of Header */}
      {stickySubBar && (
        <div className="absolute top-full inset-x-0 z-10 pointer-events-none">
          {stickySubBar}
        </div>
      )}

      {/* Mobile Full-Screen Navigation Portal (locks background scroll & keeps header pinned) */}
      {mobileMenuOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="lg:hidden fixed inset-0 z-50 bg-[#F7F4EF] text-[#493D36] flex flex-col overscroll-none"
          >
            {/* Pinned Top Header Bar inside Full-Screen Menu */}
            <div className="shrink-0 border-b border-[#E9DED3] bg-[#F7F4EF]">
              <div className="max-w-[1520px] mx-auto px-4 sm:px-8 h-[68px] flex items-center justify-between gap-2 sm:gap-6">
                <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="inline-flex items-center justify-center w-10 h-10 -ml-2 text-[#493D36] hover:text-[#777C68] transition-colors"
                  >
                    <X className="w-5 h-5 stroke-[1.5]" aria-hidden="true" />
                  </button>

                  <a
                    href={ROUTE_REGISTRY.home.path}
                    onClick={(e) => {
                      if (shouldInterceptNavClick(e)) {
                        e.preventDefault();
                        handleNavClick('home');
                      }
                    }}
                    className="inline-flex items-center gap-2 sm:gap-2.5 font-serif text-[25px] sm:text-[32px] font-normal tracking-[-0.01em] text-[#493D36] whitespace-nowrap shrink-0 leading-none"
                  >
                    <img
                      src="/assets/maya-logo.png"
                      alt="Maya's Flower Shop logo"
                      className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover shrink-0"
                    />
                    <span>Maya&apos;s.</span>
                  </a>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAccount();
                    }}
                    aria-label="Account"
                    className="inline-flex items-center justify-center w-10 h-10 text-[#493D36] hover:text-[#777C68] transition-colors duration-150"
                  >
                    <User className="w-[19px] h-[19px] stroke-[1.4]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenBag();
                    }}
                    aria-label={`Shopping bag${bagCount > 0 ? `, ${bagCount} items` : ''}`}
                    className="inline-flex items-center justify-center gap-1.5 min-w-10 h-10 px-1 text-[#493D36] hover:text-[#777C68] transition-colors duration-150"
                  >
                    <ShoppingBag className="w-[19px] h-[19px] stroke-[1.4]" aria-hidden="true" />
                    {bagCount > 0 && (
                      <span className="text-[13px] font-medium tabular-nums text-[#493D36]">
                        ({bagCount})
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Full-Screen Menu Body (isolated scroll, zero background chaining) */}
            <nav
              aria-label="Mobile navigation links"
              className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col justify-between"
            >
              <ul className="flex flex-col divide-y divide-[#E9DED3]/70">
                {NAV_ITEMS.map((item) => {
                  const isActive = activeRoute === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={ROUTE_REGISTRY[item.id].path}
                        onClick={(e) => {
                          if (shouldInterceptNavClick(e)) {
                            e.preventDefault();
                            handleNavClick(item.id);
                          }
                        }}
                        className={`block py-4 text-[18px] tracking-[0.04em] transition-colors ${
                          isActive
                            ? 'text-[#493D36] font-medium'
                            : 'text-[#493D36]/75 hover:text-[#493D36]'
                        }`}
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>

              {/* Branch-Specific Social Links */}
              <div className="mt-8 pt-6 border-t border-[#E9DED3] flex items-center justify-between gap-4">
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#777C68]">
                  Follow · {selectedBranchId === 'lemery' ? 'Lemery' : 'Calaca'}
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href={BRANCH_FACEBOOK_URLS[selectedBranchId] ?? BRANCH_FACEBOOK_URLS.calaca}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Maya's Flower Shop ${selectedBranchId === 'lemery' ? 'Lemery' : 'Calaca'} on Facebook`}
                    className="w-9 h-9 inline-flex items-center justify-center border border-[#E9DED3] bg-white text-[#493D36] hover:border-[#493D36] transition-colors"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.6v3h2.7v8h3.2z" />
                    </svg>
                  </a>
                  <a
                    href={SHARED_SOCIAL_LINKS.instagram}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Maya's Flower Shop on Instagram"
                    className="w-9 h-9 inline-flex items-center justify-center border border-[#E9DED3] bg-white text-[#493D36] hover:border-[#493D36] transition-colors"
                  >
                    <svg className="w-4 h-4 stroke-current fill-none" viewBox="0 0 24 24" strokeWidth="1.75" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                    </svg>
                  </a>
                  <a
                    href={SHARED_SOCIAL_LINKS.tiktok}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Maya's Flower Shop on TikTok"
                    className="w-9 h-9 inline-flex items-center justify-center border border-[#E9DED3] bg-white text-[#493D36] hover:border-[#493D36] transition-colors"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M16.6 5.82s.51.5 0 0A4.278 4.278 0 0 1 15.54 3h-3.09v12.4a2.592 2.592 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
                    </svg>
                  </a>
                  <a
                    href={SHARED_SOCIAL_LINKS.x}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Maya's Flower Shop on X"
                    className="w-9 h-9 inline-flex items-center justify-center border border-[#E9DED3] bg-white text-[#493D36] hover:border-[#493D36] transition-colors"
                  >
                    <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </a>
                </div>
              </div>
            </nav>
          </div>,
          document.body
        )}
    </header>
  );
}
