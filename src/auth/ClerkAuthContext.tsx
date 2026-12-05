import {
  ClerkProvider,
  useAuth,
  useClerk,
  useUser,
} from '@clerk/clerk-react';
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
  const { signOut } = useClerk();
  const syncedUserIdRef = useRef<string | null>(null);

  const stableGetToken = useCallback(async () => {
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [getToken]);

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
      signOut: stableSignOut,
      syncCustomerToD1,
    }),
    [
      isLoaded,
      isSignedIn,
      mappedUser,
      stableGetToken,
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
  variables: {
    colorPrimary: '#493D36',
    colorText: '#493D36',
    colorTextSecondary: '#6A5E56',
    colorBackground: '#FFFFFF',
    colorInputBackground: '#F7F4EF',
    colorInputText: '#493D36',
    borderRadius: '0px',
    fontFamily: '"DM Sans", system-ui, sans-serif',
  },
  elements: {
    card: 'shadow-none border border-[#E9DED3] rounded-none',
    headerTitle: 'font-serif font-normal text-[#493D36]',
    formButtonPrimary:
      'bg-[#493D36] hover:bg-[#3A302A] text-[#F7F4EF] rounded-none tracking-[0.12em] uppercase text-[13px] font-medium shadow-none',
    formFieldInput:
      'border-[#E9DED3] focus:border-[#777C68] rounded-none bg-[#F7F4EF]',
    footerActionLink: 'text-[#777C68] hover:text-[#493D36]',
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
