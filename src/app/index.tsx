import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useOnboarding } from '@/context/OnboardingContext';

/**
 * Root entry point — sends the user straight to the right first screen.
 *
 * The native splash (app logo) stays up until AuthGuard has resolved the
 * session, profile and onboarding state (see _layout.tsx), so by the time
 * this renders we already know where to go: no login-page flash for people
 * who are signed in, no blank screen in between.
 */
export default function Index() {
  const { accessState } = useAuth();
  const { status: onboarding } = useOnboarding();

  switch (accessState) {
    case 'approved':
      return <Redirect href={(onboarding === 'needed' ? '/(onboarding)/welcome' : '/(tabs)') as any} />;
    case 'email-unverified':
      return <Redirect href={'/(auth)/verify-email' as any} />;
    case 'profile-required':
    case 'pending':
    case 'rejected':
    case 'suspended':
    case 'profile-error':
      return <Redirect href={'/(auth)/account-setup' as any} />;
    default:
      return <Redirect href={'/(auth)/login' as any} />;
  }
}
