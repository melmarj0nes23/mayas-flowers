import {
  ClerkProvider,
  useAuth,
  useClerk,
  useUser,
} from '@clerk/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { BranchId } from '../types/storefront';

export interface AppAuthUser {
  id: string;
  fullName: string | null;
  firstName: string | null;
  email: string | null;
  imageUrl: string | null;
}

export interface AppAuthState {
  clerkEnabled: boolean;
  clerkLoading: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  user: AppAuthUser | null;
  getToken: () => Promise<string | null>;
  openSignIn: (redirectUrl?: string) => void;
  signOut: () => Promise<void>;
  syncCustomerToD1: (preferredBranchId?: BranchId) => Promise<void>;
}

const DEFAULT_AUTH_STATE: AppAuthState = {
  clerkEnabled: false,
  clerkLoading: false,
  isLoaded: true,
  isSignedIn: false,
  user: null,
  getToken: async () => null,
  openSignIn: () => {},
  signOut: async () => {},
  syncCustomerToD1: async () => {},
};

const ClerkStateContext = createContext<AppAuthState>(DEFAULT_AUTH_STATE);

export function useAppAuth(): AppAuthState {
  return useContext(ClerkStateContext);
}

function ClerkBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { getToken } = useAuth();
  const { signOut, openSignIn } = useClerk();
  const syncedUserIdRef = useRef<string | null>(null);

  const stableGetToken = useCallback(async () => {
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [getToken]);

  const stableOpenSignIn = useCallback(
    (redirectUrl = '/admin') => {
      openSignIn({ forceRedirectUrl: redirectUrl });
    },
    [openSignIn]
  );

  const stableSignOut = useCallback(async () => {
    syncedUserIdRef.current = null;
    await signOut();
  }, [signOut]);

  const syncCustomerToD1 = useCallback(
    async (preferredBranchId?: BranchId) => {
      if (!isSignedIn || !user?.id) return;
      const token = await stableGetToken();
      if (!token) return;
      try {
        await fetch('/api/customer/me', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...(preferredBranchId ? { preferredBranchId } : {}),
          }),
        });
      } catch {
        // Non-blocking sync when running without Pages Functions
      }
    },
    [isSignedIn, user?.id, stableGetToken]
  );

  // Automatically link newly created/signed-in Clerk accounts into D1 customers table
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user?.id) return;
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;
    syncCustomerToD1();
  }, [isLoaded, isSignedIn, user?.id, syncCustomerToD1]);

  const mappedUser = useMemo<AppAuthUser | null>(() => {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      firstName: user.firstName,
      email: user.primaryEmailAddress?.emailAddress ?? null,
      imageUrl: user.imageUrl,
    };
  }, [user]);

  const value = useMemo<AppAuthState>(
    () => ({
      clerkEnabled: true,
      clerkLoading: !isLoaded,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      user: mappedUser,
      getToken: stableGetToken,
      openSignIn: stableOpenSignIn,
      signOut: stableSignOut,
      syncCustomerToD1,
    }),
    [
      isLoaded,
      isSignedIn,
      mappedUser,
      stableGetToken,
      stableOpenSignIn,
      stableSignOut,
      syncCustomerToD1,
    ]
  );

  return (
    <ClerkStateContext.Provider value={value}>
      {children}
    </ClerkStateContext.Provider>
  );
}

const CLERK_APPEARANCE = {
  cssLayerName: 'clerk',
  options: {
    elevation: 'flush' as const,
  },
  variables: {
    colorPrimary: '#493D36',
    colorForeground: '#493D36',
    colorMutedForeground: '#6A5E56',
    colorBackground: '#FFFFFF',
    colorInput: '#F7F4EF',
    colorInputForeground: '#493D36',
    colorBorder: '#E9DED3',
    colorRing: '#493D36',
    colorShadow: 'transparent',
    borderRadius: '0px',
    fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none border-0 rounded-none bg-transparent',
    card: 'w-full shadow-none rounded-none border-0 bg-transparent p-0 gap-6 items-stretch',
    header: 'w-full text-left items-start gap-1.5',
    headerTitle:
      'font-serif text-[32px] font-normal text-[#493D36] tracking-[-0.01em] leading-[1.12] text-left',
    headerSubtitle: 'text-[14px] text-[#493D36]/75 leading-relaxed text-left',
    main: 'w-full items-stretch',
    form: 'w-full items-stretch text-left gap-5',
    formHeader: 'w-full text-left items-start gap-1.5',
    formHeaderTitle:
      'font-serif text-[26px] font-normal text-[#493D36] leading-tight text-left',
    formHeaderSubtitle: 'text-[14px] text-[#493D36]/75 text-left',
    socialButtonsBlockButton:
      'rounded-none border border-[#E9DED3] bg-[#F7F4EF]/70 hover:bg-[#F7F4EF] hover:border-[#493D36] text-[#493D36] shadow-none transition-colors h-11',
    socialButtonsBlockButtonText: 'text-[13px] font-medium text-[#493D36]',
    dividerLine: 'bg-[#E9DED3]',
    dividerText: 'text-[11px] uppercase tracking-[0.16em] text-[#777C68]',
    formFieldLabel:
      'text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] font-normal text-left',
    formFieldInput:
      'rounded-none border border-[#D7C7B8] bg-[#F7F4EF] text-[#493D36] text-[15px] focus:border-[#493D36] focus:bg-[#FFFFFF] focus:ring-0 shadow-none h-11',
    formButtonPrimary:
      'w-full rounded-none bg-[#493D36] hover:bg-[#3A302A] text-[#F7F4EF] tracking-[0.15em] uppercase text-[13px] font-medium py-3.5 shadow-none transition-colors',
    identityPreview:
      'w-full max-w-none flex items-center justify-between rounded-none border border-[#D7C7B8] bg-[#F7F4EF] px-4 py-3 text-left',
    identityPreviewText: 'text-[14px] text-[#493D36] font-normal text-left truncate',
    identityPreviewEditButton: 'text-[#6A5E56] hover:text-[#493D36] shrink-0',
    otpCodeField: 'w-full flex flex-col items-start gap-3',
    otpCodeFieldInputs: 'w-full flex flex-wrap items-center justify-start gap-1.5 sm:gap-2.5',
    otpCodeFieldInput:
      'w-10 h-11 sm:w-12 sm:h-12 rounded-none border-[1.5px] border-[#C9AFA3] bg-[#F7F4EF] text-[#493D36] text-[18px] font-medium text-center focus:border-[#493D36] focus:bg-[#FFFFFF] focus:ring-0 shadow-none transition-colors',
    otpCodeFieldErrorText: 'text-xs text-[#8F4A43] text-left',
    otpCodeFieldSuccessText: 'text-xs text-[#777C68] text-left',
    formResendCodeLink:
      'text-[13px] text-[#493D36] underline underline-offset-4 hover:text-[#777C68] self-start text-left',
    footer: 'bg-transparent border-t border-[#E9DED3] pt-4 mt-4 items-start text-left',
    footerAction: 'bg-transparent justify-start text-left',
    footerActionText: 'text-[13px] text-[#493D36]/70',
    footerActionLink:
      'text-[13px] text-[#493D36] underline underline-offset-4 hover:text-[#777C68]',
  },
};

export function ClerkAppProvider({ children }: { children: ReactNode }) {
  const buildTimeKey =
    (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined)?.trim() ||
    '';
  const validBuildKey = buildTimeKey.startsWith('pk_') ? buildTimeKey : '';

  const [publishableKey, setPublishableKey] = useState<string>(validBuildKey);
  const [resolvingKey, setResolvingKey] = useState<boolean>(!validBuildKey);

  useEffect(() => {
    if (validBuildKey) return;
    let active = true;
    fetch('/api/auth/config')
      .then(async (res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('Content-Type') ?? '';
        if (!ct.toLowerCase().includes('application/json')) return null;
        return (await res.json()) as { clerkPublishableKey?: string | null };
      })
      .then((data) => {
        if (!active) return;
        const key = data?.clerkPublishableKey?.trim() || '';
        if (key.startsWith('pk_')) {
          setPublishableKey(key);
        }
      })
      .catch(() => {
        // Fallback cleanly when Functions runtime isn't active
      })
      .finally(() => {
        if (active) setResolvingKey(false);
      });
    return () => {
      active = false;
    };
  }, [validBuildKey]);

  const navigateSpa = useCallback((to: string, replace = false) => {
    try {
      const targetUrl = new URL(to, window.location.origin);
      const nextPath = `${targetUrl.pathname}${targetUrl.search}`;
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {
      window.history.pushState({}, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, []);

  if (!publishableKey) {
    return (
      <ClerkStateContext.Provider
        value={{
          ...DEFAULT_AUTH_STATE,
          clerkLoading: resolvingKey,
        }}
      >
        {children}
      </ClerkStateContext.Provider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      afterSignOutUrl="/"
      routerPush={(to) => navigateSpa(to, false)}
      routerReplace={(to) => navigateSpa(to, true)}
      appearance={CLERK_APPEARANCE}
    >
      <ClerkBridge>{children}</ClerkBridge>
    </ClerkProvider>
  );
}
