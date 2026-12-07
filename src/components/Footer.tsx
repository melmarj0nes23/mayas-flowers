import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { BranchInfo, PolicyDocumentType, StorefrontRoute } from '../types/storefront';

interface FooterProps {
  branches: BranchInfo[];
  onNavigate: (route: StorefrontRoute) => void;
  onOpenPolicy: (doc: PolicyDocumentType) => void;
  compactOnMobile?: boolean;
}

export function Footer({
  branches,
  onNavigate,
  onOpenPolicy,
  compactOnMobile = false,
}: FooterProps) {
  return (
    <footer className="bg-[#E9DED3]/70 text-[#493D36] border-t border-[#C9AFA3]/40">
      <div
        className={`max-w-[1520px] lg:max-w-[1580px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 ${
          compactOnMobile ? 'py-10 lg:py-20' : 'py-16 lg:py-20'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-8 text-center sm:text-left">
          {/* Brand Column */}
          <div className="sm:col-span-2 lg:col-span-4 pr-0 lg:pr-8">
            <a
              href={ROUTE_REGISTRY.home.path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  onNavigate('home');
                }
              }}
              className="inline-flex items-center justify-center sm:justify-start gap-3.5 font-serif text-[28px] sm:text-[30px] font-normal text-[#493D36] tracking-[-0.01em] mb-4"
            >
              <img
                src="/assets/maya-logo.png"
                alt="Maya's Flower Shop logo"
                className="w-12 h-12 rounded-full object-cover shrink-0"
              />
              <span>Maya&apos;s Flower Shop</span>
            </a>
            <p className="text-[15px] leading-[1.7] text-[#493D36]/75 max-w-xs mx-auto sm:mx-0 mb-6">
              Make Every Moment Bloom. Thoughtfully arranged seasonal florals crafted in Batangas for life&apos;s meaningful moments.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[13px] tracking-[0.08em] uppercase text-[#493D36]/80">
              {branches.map((branch) => (
                <a
                  key={branch.id}
                  href={branch.facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#777C68] transition-colors border-b border-transparent hover:border-[#777C68] pb-0.5 whitespace-nowrap"
                >
                  Facebook ({branch.id === 'calaca' ? 'Calaca' : 'Lemery'})
                </a>
              ))}
            </div>
          </div>

          {/* Shop Navigation */}
          <div className={compactOnMobile ? 'hidden lg:block lg:col-span-2' : 'lg:col-span-2'}>
            <h3 className="text-[12px] tracking-[0.16em] uppercase text-[#777C68] mb-4">
              Shop
            </h3>
            <ul className="space-y-2.5 text-[15px] text-[#493D36]/80">
              <li>
                <a
                  href={ROUTE_REGISTRY.home.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('home');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href={ROUTE_REGISTRY.shop.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('shop');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Shop Flowers
                </a>
              </li>
              <li>
                <a
                  href={ROUTE_REGISTRY.occasions.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('occasions');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Moments
                </a>
              </li>
              <li>
                <a
                  href={ROUTE_REGISTRY.about.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('about');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  About Us
                </a>
              </li>
            </ul>
          </div>

          {/* Customer Support */}
          <div className={compactOnMobile ? 'hidden lg:block lg:col-span-2' : 'lg:col-span-2'}>
            <h3 className="text-[12px] tracking-[0.16em] uppercase text-[#777C68] mb-4">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-[15px] text-[#493D36]/80">
              <li>
                <a
                  href={ROUTE_REGISTRY.track.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('track');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Track Order
                </a>
              </li>
              <li>
                <a
                  href={ROUTE_REGISTRY.contact.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('contact');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Contact Studio
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('care')}
                  className="hover:text-[#493D36] transition-colors text-center sm:text-left"
                >
                  Flower Care Guide
                </button>
              </li>
              <li>
                <a
                  href={ROUTE_REGISTRY.privacy.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('privacy');
                    }
                  }}
                  className="hover:text-[#493D36] transition-colors inline-block"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPolicy('terms')}
                  className="hover:text-[#493D36] transition-colors text-center sm:text-left"
                >
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>
          </div>

          {/* Branch Information */}
          <div
            className={
              compactOnMobile
                ? 'hidden lg:block lg:col-span-4'
                : 'sm:col-span-2 lg:col-span-4'
            }
          >
            <h3 className="text-[12px] tracking-[0.16em] uppercase text-[#777C68] mb-4">
              Our Branches
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {branches.map((branch) => (
                <div key={branch.id} className="text-[14px] leading-[1.65] text-[#493D36]/80">
                  <p className="font-medium text-[#493D36] mb-1">{branch.name}</p>
                  <p className="mb-1">{branch.address}</p>
                  <p className="text-[#493D36]/75 mt-1 tabular-nums">{branch.phone}</p>
                  <p className="text-[#493D36]/70 break-all">{branch.email}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Hairline Legal Bar */}
        <div
          className={`${
            compactOnMobile ? 'mt-8 lg:mt-14' : 'mt-14'
          } pt-6 border-t border-[#C9AFA3]/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#493D36]/70 text-center sm:text-left`}
        >
          <p>&copy; {new Date().getFullYear()} Maya&apos;s Flower Shop. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-6 gap-y-2">
            <a
              href={ROUTE_REGISTRY.privacy.path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  onNavigate('privacy');
                }
              }}
              className="hover:text-[#493D36] transition-colors"
            >
              Privacy Policy
            </a>
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="hover:text-[#493D36] transition-colors"
            >
              Terms and Conditions
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
