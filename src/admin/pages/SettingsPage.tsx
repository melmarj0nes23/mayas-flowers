import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import type { AdminBranchSetting, AdminSettingsResponse } from '../../types/admin';
import { adminApi, parsePesoInputToCentavos } from '../api/adminClient';

export function SettingsPage() {
  const [settings, setSettings] = useState<AdminSettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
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
      <div className="space-y-4">
        <div className="h-44 bg-white border border-[#E9DED3] animate-pulse" />
        <div className="h-64 bg-white border border-[#E9DED3] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
          {error}
        </div>
      )}
      {savedMessage && (
        <div className="p-4 bg-[#F2F5EE] border border-[#C6CEBA] text-sm text-[#493D36] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#777C68]" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Brand Identity */}
      <section className="bg-white border border-[#E9DED3] p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-[#493D36] mb-1">
          Shop Identity
        </h2>
        <p className="text-sm text-[#6A5E56] mb-6">
          Core brand details stored in D1 `app_settings`.
        </p>

        <form onSubmit={handleSaveShop} className="space-y-4 max-w-2xl text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Shop Name
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Tagline
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingShop}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingShop ? 'Saving...' : 'Save Shop Identity'}</span>
          </button>
        </form>
      </section>

      {/* Branch Settings */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(settings?.branches ?? []).map((branch) => (
          <div
            key={branch.id}
            className="bg-white border border-[#E9DED3] p-6 space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-3">
              <div>
                <h3 className="font-serif text-2xl text-[#493D36]">
                  {branch.name}
                </h3>
                <p className="text-xs uppercase tracking-[0.14em] text-[#777C68]">
                  Branch ID: {branch.id}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#493D36]">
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
              <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Address
              </label>
              <input
                type="text"
                value={branch.address}
                onChange={(e) =>
                  updateBranchField(branch.id, 'address', e.target.value)
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={branch.phone}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'phone', e.target.value)
                  }
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={branch.email}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'email', e.target.value)
                  }
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Studio Hours
                </label>
                <input
                  type="text"
                  value={branch.hours}
                  onChange={(e) =>
                    updateBranchField(branch.id, 'hours', e.target.value)
                  }
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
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
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Pickup Note
              </label>
              <input
                type="text"
                value={branch.pickupNote}
                onChange={(e) =>
                  updateBranchField(branch.id, 'pickupNote', e.target.value)
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Facebook Page URL
              </label>
              <input
                type="url"
                value={branch.facebookUrl}
                onChange={(e) =>
                  updateBranchField(branch.id, 'facebookUrl', e.target.value)
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
            </div>

            <button
              type="button"
              disabled={savingBranchId === branch.id}
              onClick={() => handleSaveBranch(branch)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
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
      </section>

      {/* Platform Bindings Checklist */}
      <section className="bg-white border border-[#E9DED3] p-6">
        <h2 className="font-serif text-2xl text-[#493D36] mb-1">
          Cloudflare Environment Readiness
        </h2>
        <p className="text-sm text-[#6A5E56] mb-4">
          Server-side environment bindings detected on Cloudflare Pages
          Functions.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          {[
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
              label: 'Resend Email (Future)',
              configured: Boolean(settings?.integrations.resendConfigured),
              note: 'Optional RESEND_API_KEY',
            },
            {
              label: 'Cloudflare R2 (R2_BUCKET)',
              configured: Boolean(settings?.integrations.r2Configured),
              note: 'cdn.mayas-flowers.cc media',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="p-4 bg-[#F7F4EF] border border-[#E9DED3]"
            >
              <p className="font-medium text-[#493D36] mb-1">{item.label}</p>
              <p className="text-xs text-[#6A5E56]">
                {item.configured ? 'Configured' : 'Not yet configured'} ·{' '}
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
