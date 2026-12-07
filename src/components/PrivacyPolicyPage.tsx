import { Mail, MapPin, Phone } from 'lucide-react';
import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { BranchInfo, StorefrontRoute } from '../types/storefront';

interface PrivacyPolicyPageProps {
  branches: BranchInfo[];
  onNavigate: (route: StorefrontRoute) => void;
}

const POLICY_SECTIONS = [
  {
    id: 'overview',
    title: '1. Overview & Commitment to Privacy',
    paragraphs: [
      "Maya’s Flower Shop (“we,” “our,” or “us”) respects your privacy and is committed to protecting the personal information you share with our floral studios in Calaca and Lemery, Batangas, Philippines.",
      'This Privacy Policy explains what information we collect when you browse our website (mayas-flowers.cc), submit a quote or contact inquiry, message us on Facebook Messenger, email our studios, place an order, or create an optional client account. We handle all personal data in accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).',
    ],
  },
  {
    id: 'information-collected',
    title: '2. Information We Collect',
    paragraphs: [
      'We collect only the personal details reasonably needed to prepare quotations, fulfill floral orders, and respond to your inquiries:',
    ],
    bullets: [
      'Contact & Inquiry Details: Your name, mobile number, optional email address, preferred studio branch (Calaca or Lemery), occasion, preferred date, target budget, selected arrangements, and message notes.',
      'Order & Delivery Information: Recipient name and contact number, local Batangas delivery address or studio pickup preference, handwritten card message, and order payment reference details.',
      'Messaging & Support Channels: If you contact us through Facebook Messenger, email, SMS, or our website forms, we receive your public profile name/handle (such as your Facebook Messenger sender ID and display name) and the messages you send so our florists can assist you.',
      'Optional Client Account Data: If you choose to sign in, we store your account identifier, preferred branch, saved quote bag items, and inquiry history linked to your account.',
    ],
  },
  {
    id: 'how-we-use',
    title: '3. How We Use Your Information',
    paragraphs: [
      'We use your personal information strictly for legitimate studio operations and customer care:',
    ],
    bullets: [
      'Preparing custom floral quotations and confirming seasonal stem availability.',
      'Crafting, scheduling, and coordinating same-day or scheduled Batangas delivery and studio pickup.',
      'Responding promptly to inquiries across our website, Facebook Messenger, and email in our studio inbox.',
      'Sending order confirmations, receipt tracking updates, and fulfillment notifications.',
      'Maintaining accurate internal studio records, receipts, and customer support history.',
    ],
  },
  {
    id: 'sharing',
    title: '4. Sharing & Service Providers',
    paragraphs: [
      'We never sell, rent, or trade your personal information to third parties for marketing or advertising.',
      'We share personal details only when strictly necessary to operate our studio and deliver your flowers: with our assigned local delivery courier (recipient name, address, and contact number for delivery coordination) and with trusted technical infrastructure providers that support our website hosting, email notifications, authentication, and unified studio messaging inbox. These providers process data solely on our behalf to deliver those services.',
    ],
  },
  {
    id: 'retention-security',
    title: '5. Data Retention & Security',
    paragraphs: [
      'We keep inquiry, order, and messaging records only for as long as needed to fulfill your requests, provide follow-up support, and satisfy basic accounting and legal record-keeping obligations.',
      'Access to studio order records, inquiries, and customer messages is restricted to authorized Maya’s Flower Shop staff. All data transmitted through our website is encrypted in transit over HTTPS.',
    ],
  },
  {
    id: 'rights-deletion',
    title: '6. Your Privacy Rights & Data Deletion Requests',
    paragraphs: [
      'Under the Philippine Data Privacy Act of 2012, you have the right to access, correct, or request the deletion of your personal data held by Maya’s Flower Shop—including website inquiries, optional account details, and Facebook Messenger or email support records.',
      'To request deletion of your personal data, please email flowershopmaya@gmail.com with the subject line “Data Deletion Request” and include the name, phone number, email address, or Facebook Messenger name associated with your inquiry or order. You may also contact our Calaca or Lemery studio directly by phone. We will verify your request and remove your personal records within 14 business days, except where retention is required by law.',
    ],
  },
  {
    id: 'updates',
    title: '7. Updates to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time to reflect improvements in our studio services or legal requirements. Any updates will be published directly on this page with the revised effective date.',
    ],
  },
];

export function PrivacyPolicyPage({
  branches,
  onNavigate,
}: PrivacyPolicyPageProps) {
  return (
    <section className="bg-[#F7F4EF] pt-10 pb-16 sm:pt-12 sm:pb-20 lg:pt-16 lg:pb-24">
      <div className="max-w-[920px] mx-auto px-5 sm:px-8 lg:px-10">
        {/* Header */}
        <header className="pb-8 sm:pb-10 border-b border-[#E9DED3]">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Maya&apos;s Flower Shop · Legal &amp; Data Privacy
          </p>
          <h1 className="font-serif text-[36px] sm:text-[46px] lg:text-[52px] font-normal leading-[1.08] text-[#493D36] mb-4">
            Privacy Policy
          </h1>
          <p className="text-[15px] sm:text-[16px] leading-[1.7] text-[#493D36]/75 max-w-2xl">
            How Maya&apos;s Flower Shop collects, uses, protects, and deletes personal
            information across our website, studio orders, email, and Facebook Messenger
            inquiries.
          </p>
          <p className="mt-4 text-[12px] tracking-[0.14em] uppercase text-[#777C68]">
            Effective Date: April 2026 · Calaca &amp; Lemery, Batangas
          </p>
        </header>

        {/* Policy Body */}
        <article className="py-10 sm:py-12 space-y-10 sm:space-y-12">
          {POLICY_SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-28 space-y-4"
            >
              <h2 className="font-serif text-[24px] sm:text-[28px] font-normal leading-snug text-[#493D36]">
                {section.title}
              </h2>
              <div className="space-y-3.5 text-[15px] sm:text-[16px] leading-[1.8] text-[#493D36]/80">
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul className="list-disc pl-5 sm:pl-6 space-y-2.5 pt-1">
                    {section.bullets.map((bullet, index) => (
                      <li key={index}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}

          {/* Studio Contact Card */}
          <section
            id="contact-privacy"
            className="pt-8 border-t border-[#E9DED3] space-y-6"
          >
            <div>
              <h2 className="font-serif text-[24px] sm:text-[28px] font-normal leading-snug text-[#493D36] mb-2">
                8. Contact Our Studios
              </h2>
              <p className="text-[15px] sm:text-[16px] leading-[1.75] text-[#493D36]/80">
                If you have questions about this Privacy Policy or wish to submit a data
                access, correction, or deletion request, please reach out to us at either
                studio:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {branches.map((branch) => (
                <div
                  key={branch.id}
                  className="bg-[#FDFBF8] border border-[#E9DED3] p-5 sm:p-6 space-y-2.5"
                >
                  <p className="font-serif text-[20px] text-[#493D36]">
                    {branch.name}
                  </p>
                  <p className="flex items-start gap-2.5 text-[14px] leading-[1.6] text-[#493D36]/80">
                    <MapPin
                      className="w-4 h-4 text-[#777C68] shrink-0 mt-0.5 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span>{branch.address}</span>
                  </p>
                  <p className="flex items-center gap-2.5 text-[14px] text-[#493D36]/80 tabular-nums">
                    <Phone
                      className="w-4 h-4 text-[#777C68] shrink-0 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span>{branch.phone}</span>
                  </p>
                  <p className="flex items-center gap-2.5 text-[14px] text-[#493D36]/80 break-all">
                    <Mail
                      className="w-4 h-4 text-[#777C68] shrink-0 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <a
                      href={`mailto:${branch.email}`}
                      className="underline underline-offset-4 hover:text-[#777C68] transition-colors"
                    >
                      {branch.email}
                    </a>
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href={ROUTE_REGISTRY.contact.path}
                onClick={(e) => {
                  if (shouldInterceptNavClick(e)) {
                    e.preventDefault();
                    onNavigate('contact');
                  }
                }}
                className="inline-flex items-center justify-center px-6 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.14em] uppercase hover:bg-[#5b4d44] transition-colors"
              >
                Contact Studio
              </a>
              <a
                href={ROUTE_REGISTRY.home.path}
                onClick={(e) => {
                  if (shouldInterceptNavClick(e)) {
                    e.preventDefault();
                    onNavigate('home');
                  }
                }}
                className="inline-flex items-center justify-center px-6 py-3 border border-[#C9AFA3] text-[#493D36] text-[13px] tracking-[0.14em] uppercase hover:border-[#493D36] transition-colors"
              >
                Return Home
              </a>
            </div>
          </section>
        </article>
      </div>
    </section>
  );
}
