import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { DEFAULT_LANDING_CONTENT } from '../../data/sampleStorefrontData';
import type { AdminBranchSetting, AdminSettingsResponse } from '../../types/admin';
import type {
  HeroContent,
  OccasionCoversMap,
  OccasionSlug,
  OurCraftContent,
} from '../../types/storefront';
import { adminApi, parsePesoInputToCentavos } from '../api/adminClient';
import { AdminAccordion } from '../components/AdminAccordion';
import { formatKb, optimizeImageForR2 } from '../utils/imageOptimizer';

const OCCASION_EDITOR_ITEMS: Array<{ id: OccasionSlug; title: string; subtitle: string }> = [
  {
    id: 'birthday',
    title: 'Birthday',
    subtitle: 'Landing page & Occasions cover tile for birthday arrangements.',
  },
  {
    id: 'anniversary',
    title: 'Anniversary',
    subtitle: 'Landing page & Occasions cover tile for romantic & anniversary bouquets.',
  },
  {
    id: 'wedding',
    title: 'Wedding',
    subtitle: 'Landing page & Occasions cover tile for bridal & ceremony florals.',
  },
  {
    id: 'just-because',
    title: 'Just Because',
    subtitle: 'Landing page & Occasions cover tile for everyday & spontaneous florals.',
  },
  {
    id: 'sympathy',
    title: 'Sympathy',
    subtitle: 'Occasions page cover tile for serene tribute & sympathy arrangements.',
  },
];

interface LandingMediaUploaderProps {
  label: string;
  aspectClassName: string;
  previewWidthClassName?: string;
  imageSrc: string;
  imageAlt: string;
  defaultImageSrc: string;
  defaultImageAlt: string;
  onChangeImage: (nextSrc: string) => void;
  onChangeAlt: (nextAlt: string) => void;
}

function LandingMediaUploader({
  label,
  aspectClassName,
  previewWidthClassName = 'md:w-56',
  imageSrc,
  imageAlt,
  defaultImageSrc,
  defaultImageAlt,
  onChangeImage,
  onChangeAlt,
}: LandingMediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [stage, setStage] = useState<'idle' | 'optimizing' | 'uploading'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    setNotice(null);
    setStage('optimizing');
    try {
      const optimized = await optimizeImageForR2(file);
      setStage('uploading');
      const uploaded = await adminApi.uploadProductImage(
        optimized.file,
        'landing'
      );
      onChangeImage(uploaded.url);
      setNotice(
        `Optimized ${formatKb(optimized.originalBytes)} → ${formatKb(uploaded.sizeBytes)} (${optimized.width}×${optimized.height}) · Saved to R2 CDN`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to optimize and upload image.'
      );
    } finally {
      setStage('idle');
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleUploadFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (stage !== 'idle') return;
    const file = e.dataTransfer.files?.[0];
    if (file) void handleUploadFile(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
          {label} (Cloudflare R2 · Max 250 KB)
        </span>
        <button
          type="button"
          onClick={() => {
            onChangeImage(defaultImageSrc);
            onChangeAlt(defaultImageAlt);
            setNotice(null);
            setUploadError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs text-[#6A5E56] hover:text-[#493D36] underline-offset-4 hover:underline"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Default Photo</span>
        </button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`border border-dashed p-4 transition-colors ${
          dragActive
            ? 'border-[#493D36] bg-[#EFE9E0]'
            : 'border-[#D7C7B8] bg-[#F7F4EF]/70'
        }`}
      >
        <div className="flex flex-col md:flex-row gap-4 items-start">
          <div
            className={`w-full ${previewWidthClassName} ${aspectClassName} bg-[#EFE9E0] border border-[#E9DED3] shrink-0 overflow-hidden flex items-center justify-center`}
          >
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={imageAlt || label}
                className="w-full h-full object-cover"
              />
            ) : (
              <ImagePlus className="w-6 h-6 text-[#9B8D84]" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2.5 w-full">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
              aria-label={`Upload ${label}`}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={stage !== 'idle'}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#493D36] text-white text-xs font-medium tracking-wide hover:bg-[#3A302A] disabled:opacity-60"
              >
                {stage !== 'idle' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {stage === 'optimizing'
                    ? 'Optimizing under 250 KB...'
                    : stage === 'uploading'
                      ? 'Uploading to R2...'
                      : 'Upload Photo'}
                </span>
              </button>
              <span className="text-xs text-[#6A5E56]">
                iPhone Camera, Photo Library, or drag & drop
              </span>
            </div>

            <p className="text-[11px] text-[#7D7068] leading-relaxed">
              Images are automatically resized, orientation-corrected, and compressed under 250 KB without quality loss before saving to cdn.mayas-flowers.cc.
            </p>

            {notice && (
              <p className="text-xs text-[#493D36] flex items-start gap-1.5 break-words">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#777C68] shrink-0 mt-0.5" />
                <span>{notice}</span>
              </p>
            )}

            {uploadError && (
              <p className="text-xs text-[#8F4A43]">{uploadError}</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#7D7068] mb-1">
            Image CDN URL / Path
          </label>
          <input
            type="text"
            required
            value={imageSrc}
            onChange={(e) => onChangeImage(e.target.value)}
            placeholder="https://cdn.mayas-flowers.cc/landing/..."
            className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-xs text-[#493D36]"
          />
        </div>
        <div>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[#7D7068] mb-1">
            Image Alt Description
          </label>
          <input
            type="text"
            value={imageAlt}
            onChange={(e) => onChangeAlt(e.target.value)}
            placeholder="Describe the floral scene for accessibility"
            className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-xs text-[#493D36]"
          />
        </div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const [settings, setSettings] = useState<AdminSettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
  const [heroForm, setHeroForm] = useState<HeroContent>(
    DEFAULT_LANDING_CONTENT.hero
  );
  const [ourCraftForm, setOurCraftForm] = useState<OurCraftContent>(
    DEFAULT_LANDING_CONTENT.ourCraft
  );
  const [occasionCoversForm, setOccasionCoversForm] = useState<OccasionCoversMap>(
    DEFAULT_LANDING_CONTENT.occasionCovers
  );

  const [savingHero, setSavingHero] = useState(false);
  const [savingOccasions, setSavingOccasions] = useState(false);
  const [savingOurCraft, setSavingOurCraft] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [savingBranchId, setSavingBranchId] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getSettings();
      setSettings(data);
      setShopName(data.shopName);
      setTagline(data.tagline);
      setHeroForm(data.landingContent?.hero ?? DEFAULT_LANDING_CONTENT.hero);
      setOurCraftForm(
        data.landingContent?.ourCraft ?? DEFAULT_LANDING_CONTENT.ourCraft
      );
      setOccasionCoversForm({
        ...DEFAULT_LANDING_CONTENT.occasionCovers,
        ...(data.landingContent?.occasionCovers ?? {}),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load settings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveHero = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMessage(null);
    setError(null);
    setSavingHero(true);
    try {
      const updated = await adminApi.updateSettings({
        hero: {
          eyebrow: heroForm.eyebrow.trim(),
          headline: heroForm.headline.trim(),
          subheadline: heroForm.subheadline.trim(),
          ctaLabel: heroForm.ctaLabel.trim(),
          imageSrc: heroForm.imageSrc.trim(),
          imageAlt: heroForm.imageAlt.trim(),
        },
      });
      setSettings(updated);
      setHeroForm(updated.landingContent.hero);
      setSavedMessage('Landing page Hero section saved to D1.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save landing page Hero section.'
      );
    } finally {
      setSavingHero(false);
    }
  };

  const handleSaveOurCraft = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMessage(null);
    setError(null);
    setSavingOurCraft(true);
    try {
      const updated = await adminApi.updateSettings({
        ourCraft: {
          eyebrow: ourCraftForm.eyebrow.trim(),
          headline: ourCraftForm.headline.trim(),
          description: ourCraftForm.description.trim(),
          ctaLabel: ourCraftForm.ctaLabel.trim(),
          imageSrc: ourCraftForm.imageSrc.trim(),
          imageAlt: ourCraftForm.imageAlt.trim(),
        },
      });
      setSettings(updated);
      setOurCraftForm(updated.landingContent.ourCraft);
      setSavedMessage('Landing page Our Craft section saved to D1.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save Our Craft section.'
      );
    } finally {
      setSavingOurCraft(false);
    }
  };

  const handleSaveOccasionCovers = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMessage(null);
    setError(null);
    setSavingOccasions(true);
    try {
      const updated = await adminApi.updateSettings({
        occasionCovers: {
          birthday: {
            imageSrc: occasionCoversForm.birthday.imageSrc.trim(),
            imageAlt: occasionCoversForm.birthday.imageAlt.trim(),
          },
          anniversary: {
            imageSrc: occasionCoversForm.anniversary.imageSrc.trim(),
            imageAlt: occasionCoversForm.anniversary.imageAlt.trim(),
          },
          wedding: {
            imageSrc: occasionCoversForm.wedding.imageSrc.trim(),
            imageAlt: occasionCoversForm.wedding.imageAlt.trim(),
          },
          'just-because': {
            imageSrc: occasionCoversForm['just-because'].imageSrc.trim(),
            imageAlt: occasionCoversForm['just-because'].imageAlt.trim(),
          },
          sympathy: {
            imageSrc: occasionCoversForm.sympathy.imageSrc.trim(),
            imageAlt: occasionCoversForm.sympathy.imageAlt.trim(),
          },
        },
      });
      setSettings(updated);
      setOccasionCoversForm({
        ...DEFAULT_LANDING_CONTENT.occasionCovers,
        ...(updated.landingContent?.occasionCovers ?? {}),
      });
      setSavedMessage('Shop by Occasion cover photos saved to D1.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save Shop by Occasion cover photos.'
      );
    } finally {
      setSavingOccasions(false);
    }
  };

  const handleSaveShop = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMessage(null);
    setError(null);
    setSavingShop(true);
    try {
      const updated = await adminApi.updateSettings({
        shopName: shopName.trim(),
        tagline: tagline.trim(),
      });
      setSettings(updated);
      setSavedMessage('Shop identity saved to D1.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save shop settings.'
      );
    } finally {
      setSavingShop(false);
    }
  };

  const handleSaveBranch = async (branch: AdminBranchSetting) => {
    setSavedMessage(null);
    setError(null);
    setSavingBranchId(branch.id);
    try {
      const updated = await adminApi.updateSettings({
        branch: {
          id: branch.id,
          name: branch.name,
          address: branch.address,
          hours: branch.hours,
          phone: branch.phone,
          email: branch.email,
          facebookUrl: branch.facebookUrl,
          pickupNote: branch.pickupNote,
          defaultDeliveryFeeCentavos: branch.defaultDeliveryFeeCentavos,
          isActive: branch.isActive,
        },
      });
      setSettings(updated);
      setSavedMessage(`${branch.name} settings saved to D1.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save branch settings.'
      );
    } finally {
      setSavingBranchId(null);
    }
  };

  const updateBranchField = <K extends keyof AdminBranchSetting>(
    branchId: string,
    field: K,
    value: AdminBranchSetting[K]
  ) => {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        branches: prev.branches.map((b) =>
          b.id === branchId ? { ...b, [field]: value } : b
        ),
      };
    });
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="h-14 bg-white border border-[#E9DED3] animate-pulse" />
        <div className="h-14 bg-white border border-[#E9DED3] animate-pulse" />
        <div className="h-14 bg-white border border-[#E9DED3] animate-pulse" />
        <div className="h-14 bg-white border border-[#E9DED3] animate-pulse" />
      </div>
    );
  }

  const integrationItems = [
    {
      label: 'Cloudflare D1 (DB)',
      configured: Boolean(settings?.integrations.d1Configured),
      note: 'mayas-flowers-db active',
    },
    {
      label: 'Clerk Auth & RBAC',
      configured: Boolean(settings?.integrations.clerkConfigured),
      note: 'CLERK_SECRET_KEY active',
    },
    {
      label: 'Resend Email',
      configured: Boolean(settings?.integrations.resendConfigured),
      note: 'RESEND_API_KEY',
    },
    {
      label: 'Cloudflare R2 (R2_BUCKET)',
      configured: Boolean(settings?.integrations.r2Configured),
      note: 'cdn.mayas-flowers.cc media',
    },
  ];
  const activeBindingsCount = integrationItems.filter((i) => i.configured).length;

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}
      {savedMessage && (
        <div className="p-3 bg-[#F2F5EE] border border-[#C6CEBA] text-xs sm:text-sm text-[#493D36] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#777C68] shrink-0" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Landing Page: Hero Section */}
      <AdminAccordion
        defaultOpen
        compact
        eyebrow="Landing Page Showcase"
        title="Hero Section Content & Image"
        subtitle="Main storefront banner headline, copy, CTA button, and featured photograph."
      >
        <form onSubmit={handleSaveHero} className="space-y-4 text-sm">
          <LandingMediaUploader
            label="Hero Banner Photograph"
            aspectClassName="aspect-[16/9]"
            imageSrc={heroForm.imageSrc}
            imageAlt={heroForm.imageAlt}
            defaultImageSrc={DEFAULT_LANDING_CONTENT.hero.imageSrc}
            defaultImageAlt={DEFAULT_LANDING_CONTENT.hero.imageAlt}
            onChangeImage={(nextSrc) =>
              setHeroForm((prev) => ({ ...prev, imageSrc: nextSrc }))
            }
            onChangeAlt={(nextAlt) =>
              setHeroForm((prev) => ({ ...prev, imageAlt: nextAlt }))
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Eyebrow Label *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={heroForm.eyebrow}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, eyebrow: e.target.value }))
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Button Label *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={heroForm.ctaLabel}
                onChange={(e) =>
                  setHeroForm((prev) => ({ ...prev, ctaLabel: e.target.value }))
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
              Main Headline *
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={heroForm.headline}
              onChange={(e) =>
                setHeroForm((prev) => ({ ...prev, headline: e.target.value }))
              }
              className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
              Subheadline *
            </label>
            <textarea
              rows={2}
              required
              maxLength={320}
              value={heroForm.subheadline}
              onChange={(e) =>
                setHeroForm((prev) => ({
                  ...prev,
                  subheadline: e.target.value,
                }))
              }
              className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
            />
          </div>

          <button
            type="submit"
            disabled={savingHero}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingHero ? 'Saving Hero...' : 'Save Hero Section'}</span>
          </button>
        </form>
      </AdminAccordion>

      {/* Landing Page: Our Craft Section */}
      <AdminAccordion
        compact
        eyebrow="Landing Page Editorial Story"
        title="Our Craft Section Content & Image"
        subtitle="Atelier photograph, story heading, description, and link label."
      >
        <form onSubmit={handleSaveOurCraft} className="space-y-4 text-sm">
          <LandingMediaUploader
            label="Our Craft Atelier Photograph"
            aspectClassName="aspect-[4/3]"
            imageSrc={ourCraftForm.imageSrc}
            imageAlt={ourCraftForm.imageAlt}
            defaultImageSrc={DEFAULT_LANDING_CONTENT.ourCraft.imageSrc}
            defaultImageAlt={DEFAULT_LANDING_CONTENT.ourCraft.imageAlt}
            onChangeImage={(nextSrc) =>
              setOurCraftForm((prev) => ({ ...prev, imageSrc: nextSrc }))
            }
            onChangeAlt={(nextAlt) =>
              setOurCraftForm((prev) => ({ ...prev, imageAlt: nextAlt }))
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Eyebrow Label *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={ourCraftForm.eyebrow}
                onChange={(e) =>
                  setOurCraftForm((prev) => ({
                    ...prev,
                    eyebrow: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Link Button Label *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={ourCraftForm.ctaLabel}
                onChange={(e) =>
                  setOurCraftForm((prev) => ({
                    ...prev,
                    ctaLabel: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
              Section Headline *
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={ourCraftForm.headline}
              onChange={(e) =>
                setOurCraftForm((prev) => ({
                  ...prev,
                  headline: e.target.value,
                }))
              }
              className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
              Story Copy *
            </label>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={ourCraftForm.description}
              onChange={(e) =>
                setOurCraftForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
            />
          </div>

          <button
            type="submit"
            disabled={savingOurCraft}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {savingOurCraft ? 'Saving Our Craft...' : 'Save Our Craft Section'}
            </span>
          </button>
        </form>
      </AdminAccordion>

      {/* Landing Page: Shop by Occasion Cover Photos */}
      <AdminAccordion
        compact
        eyebrow="Landing Page Collections"
        title="Shop by Occasion Cover Photos"
        subtitle="Birthday, Anniversary, Wedding & Just Because appear on the landing page; Sympathy appears on the Occasions page."
        rightMeta={
          <span className="text-[11px] text-[#6A5E56] hidden sm:inline">
            5 covers · 4 on landing
          </span>
        }
      >
        <form onSubmit={handleSaveOccasionCovers} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {OCCASION_EDITOR_ITEMS.map((item) => {
              const current = occasionCoversForm[item.id];
              const defaults = DEFAULT_LANDING_CONTENT.occasionCovers[item.id];
              return (
                <div
                  key={item.id}
                  className="p-3.5 bg-[#FAF8F4] border border-[#E9DED3] space-y-2.5"
                >
                  <div className="border-b border-[#E9DED3] pb-2">
                    <h3 className="font-serif text-lg text-[#493D36]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6A5E56]">{item.subtitle}</p>
                  </div>

                  <LandingMediaUploader
                    label={`${item.title} Cover`}
                    aspectClassName="aspect-[3/4]"
                    previewWidthClassName="md:w-32"
                    imageSrc={current.imageSrc}
                    imageAlt={current.imageAlt}
                    defaultImageSrc={defaults.imageSrc}
                    defaultImageAlt={defaults.imageAlt}
                    onChangeImage={(nextSrc) =>
                      setOccasionCoversForm((prev) => ({
                        ...prev,
                        [item.id]: { ...prev[item.id], imageSrc: nextSrc },
                      }))
                    }
                    onChangeAlt={(nextAlt) =>
                      setOccasionCoversForm((prev) => ({
                        ...prev,
                        [item.id]: { ...prev[item.id], imageAlt: nextAlt },
                      }))
                    }
                  />
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={savingOccasions}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {savingOccasions
                ? 'Saving Occasion Covers...'
                : 'Save Occasion Cover Photos'}
            </span>
          </button>
        </form>
      </AdminAccordion>

      {/* Brand Identity */}
      <AdminAccordion
        compact
        title="Shop Identity"
        subtitle="Core brand name and tagline stored in D1."
        rightMeta={
          shopName ? (
            <span className="text-[11px] text-[#6A5E56] hidden sm:inline truncate max-w-[160px]">
              {shopName}
            </span>
          ) : null
        }
      >
        <form onSubmit={handleSaveShop} className="space-y-3 max-w-2xl text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Shop Name
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Tagline
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingShop}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingShop ? 'Saving...' : 'Save Shop Identity'}</span>
          </button>
        </form>
      </AdminAccordion>

      {/* Branch Settings */}
      <AdminAccordion
        compact
        title="Branch Settings"
        subtitle="Addresses, studio hours, contact numbers, delivery fees, and Facebook URLs."
        rightMeta={
          <span className="text-[11px] text-[#6A5E56]">
            {settings?.branches.length ?? 0} branches
          </span>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(settings?.branches ?? []).map((branch) => (
            <div
              key={branch.id}
              className="bg-[#FAF8F4] border border-[#E9DED3] p-4 space-y-3 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9DED3] pb-2.5">
                <div>
                  <h3 className="font-serif text-xl text-[#493D36] leading-tight">
                    {branch.name}
                  </h3>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#777C68]">
                    Branch ID: {branch.id}
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#493D36]">
                  <input
                    type="checkbox"
                    checked={branch.isActive}
                    onChange={(e) =>
                      updateBranchField(branch.id, 'isActive', e.target.checked)
                    }
                  />
                  <span>Active</span>
                </label>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={branch.address}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'address', e.target.value)
                  }
                  className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={branch.phone}
                    onChange={(e) =>
                      updateBranchField(branch.id, 'phone', e.target.value)
                    }
                    className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={branch.email}
                    onChange={(e) =>
                      updateBranchField(branch.id, 'email', e.target.value)
                    }
                    className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                    Studio Hours
                  </label>
                  <input
                    type="text"
                    value={branch.hours}
                    onChange={(e) =>
                      updateBranchField(branch.id, 'hours', e.target.value)
                    }
                    className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                    Default Delivery Fee (₱)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={(branch.defaultDeliveryFeeCentavos / 100).toFixed(0)}
                    onChange={(e) =>
                      updateBranchField(
                        branch.id,
                        'defaultDeliveryFeeCentavos',
                        parsePesoInputToCentavos(e.target.value)
                      )
                    }
                    className="w-full px-3 py-1.5 bg-white border border-[#E9DED3] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                  Pickup Note
                </label>
                <input
                  type="text"
                  value={branch.pickupNote}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'pickupNote', e.target.value)
                  }
                  className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                  Facebook Page URL
                </label>
                <input
                  type="url"
                  value={branch.facebookUrl}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'facebookUrl', e.target.value)
                  }
                  className="w-full px-3 py-1.5 bg-white border border-[#E9DED3]"
                />
              </div>

              <button
                type="button"
                disabled={savingBranchId === branch.id}
                onClick={() => handleSaveBranch(branch)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingBranchId === branch.id
                    ? 'Saving Branch...'
                    : `Save ${branch.name}`}
                </span>
              </button>
            </div>
          ))}
        </div>
      </AdminAccordion>

      {/* Platform Bindings Checklist */}
      <AdminAccordion
        compact
        title="Cloudflare Environment Readiness"
        subtitle="Server-side environment bindings detected on Cloudflare Pages Functions."
        rightMeta={
          <span className="text-[11px] text-[#777C68] tabular-nums">
            {activeBindingsCount}/{integrationItems.length} active
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-sm">
          {integrationItems.map((item) => (
            <div
              key={item.label}
              className="p-3 bg-[#F7F4EF] border border-[#E9DED3]"
            >
              <p className="font-medium text-xs sm:text-sm text-[#493D36] mb-0.5">
                {item.label}
              </p>
              <p className="text-[11px] text-[#6A5E56]">
                {item.configured ? 'Configured' : 'Not yet configured'} ·{' '}
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </AdminAccordion>
    </div>
  );
}
