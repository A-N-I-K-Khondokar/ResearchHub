import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Stack, useRouter, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  SourceSerif4_600SemiBold,
  SourceSerif4_700Bold,
} from '@expo-google-fonts/source-serif-4';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { DialogProvider } from '@/context/DialogContext';
import { CollabProvider } from '@/context/CollabContext';
import { ContactCardProvider } from '@/context/ContactCardContext';
import { OnboardingProvider, useOnboarding } from '@/context/OnboardingContext';

// Keep the native splash (app logo) up until the first real screen is ready:
// fonts loaded AND auth / profile / onboarding resolved (hidden in AuthGuard).
SplashScreen.preventAutoHideAsync().catch(() => {
  /* ignore */
});
SplashScreen.setOptions?.({ duration: 250, fade: true });

/** Safety net: never keep the splash longer than this (e.g. offline start). */
const SPLASH_MAX_MS = 8000;
const hideSplash = () => SplashScreen.hideAsync().catch(() => {
  /* ignore */
});

// ---------------------------------------------------------------------------
// Route protection — runs inside AuthProvider so useAuth() is available
// ---------------------------------------------------------------------------

/**
 * Auth-aware routing guard.
 *
 * Rules:
 *  1. While auth or profile is loading → render nothing (avoid navigation flicker).
 *  2. Unauthenticated → allow only public auth screens; redirect protected routes to login.
 *  3. Email unverified → lock to verify-email screen.
 *  4. Profile loading → hold in loading state; no premature redirect.
 *  5. Profile required / Pending / Rejected / Suspended / Error → restrict to account-setup checkpoint.
 *  6. Approved → grant access to protected research tabs; redirect auth screens to (tabs).
 *     A newly approved account first sees the one-time welcome in (onboarding).
 *
 * Public segments: (auth), index (sends the user to their first screen).
 * Protected segments: (tabs), (onboarding), (research), (profile), (explore).
 */
function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoading, isProfileLoading, accessState } = useAuth();
  const { status: onboarding } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // 1. Wait for both Firebase Auth and Firestore profile to resolve
    if (isLoading || isProfileLoading || accessState === 'profile-loading') return;
    if (!segments) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inTabs = segments[0] === '(tabs)';
    const inOnboarding = segments[0] === '(onboarding)';
    const inResearch = segments[0] === '(research)';
    const inProfile = segments[0] === '(profile)';
    const inExplore = segments[0] === '(explore)';
    const inProtected = inTabs || inOnboarding || inResearch || inProfile || inExplore;

    const currentScreen = segments[1];

    switch (accessState) {
      case 'unauthenticated': {
        // Unauthenticated: redirect protected routes to login
        if (inProtected) {
          router.replace('/(auth)/login' as any);
        } else if (inAuthGroup) {
          const authRestrictedScreens = ['account-setup', 'verify-email'];
          if (authRestrictedScreens.includes(currentScreen ?? '')) {
            router.replace('/(auth)/login' as any);
          }
        }
        break;
      }

      case 'email-unverified': {
        // Unverified email: lock to verify-email screen
        const allowedUnverifiedScreens = ['verify-email'];
        if (!inAuthGroup || !allowedUnverifiedScreens.includes(currentScreen ?? '')) {
          router.replace('/(auth)/verify-email' as any);
        }
        break;
      }

      case 'profile-required':
      case 'pending':
      case 'rejected':
      case 'suspended':
      case 'profile-error': {
        // Unapproved / Onboarding / Restricted: lock to account-setup checkpoint
        if (!inAuthGroup || currentScreen !== 'account-setup') {
          router.replace('/(auth)/account-setup' as any);
        }
        break;
      }

      case 'approved': {
        if (onboarding === 'loading') break;
        // First time after approval: one-time welcome
        if (onboarding === 'needed') {
          if (!inOnboarding) router.replace('/(onboarding)/welcome' as any);
          break;
        }
        // Approved: grant protected access; redirect away from auth flow screens
        if (inAuthGroup) {
          router.replace('/(tabs)' as any);
        }
        break;
      }

      default:
        break;
    }
  }, [isLoading, isProfileLoading, accessState, onboarding, segments, router]);

  // Ready = we know the first screen. Until then the native splash stays up
  // (instead of a blank page followed by a login-page flash).
  const ready =
    !(isLoading || isProfileLoading || accessState === 'profile-loading') &&
    !(accessState === 'approved' && onboarding === 'loading');

  useEffect(() => {
    if (!ready) return;
    // Let the first screen paint, then reveal it.
    const t = setTimeout(hideSplash, 50);
    return () => clearTimeout(t);
  }, [ready]);

  if (!ready) return null;

  return <>{children}</>;
}

// ---------------------------------------------------------------------------
// Stack navigator
// ---------------------------------------------------------------------------

function RootNavigation() {
  const { colors, isDark } = useTheme();

  return (
    <>
    {/* One app-wide status bar that follows the theme */}
    <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.surface} />
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(research)/[id]" />
      <Stack.Screen name="(profile)/[id]" />
      <Stack.Screen name="(profile)/saved" />
      <Stack.Screen name="(profile)/network" />
      <Stack.Screen name="(explore)/search" />
      <Stack.Screen name="(explore)/topic-researchers" />
      <Stack.Screen name="+not-found" />
    </Stack>
    </>
  );
}

// ---------------------------------------------------------------------------
// Root layout
// ---------------------------------------------------------------------------

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SourceSerif4_600SemiBold,
    SourceSerif4_700Bold,
  });

  // The splash is hidden by AuthGuard once the first screen is known;
  // this only guarantees it never stays up forever.
  useEffect(() => {
    const t = setTimeout(hideSplash, SPLASH_MAX_MS);
    return () => clearTimeout(t);
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <DialogProvider>
          <AuthProvider>
            <ContactCardProvider>
              <CollabProvider>
                <OnboardingProvider>
                  <AuthGuard>
                    <RootNavigation />
                  </AuthGuard>
                </OnboardingProvider>
              </CollabProvider>
            </ContactCardProvider>
          </AuthProvider>
          </DialogProvider>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
