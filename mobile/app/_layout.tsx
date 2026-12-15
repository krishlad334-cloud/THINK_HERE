import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_900Black } from '@expo-google-fonts/inter';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { GlobalOverlays } from '@/components/GlobalOverlays';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { SocketProvider, useSocket } from '@/contexts/SocketContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { queryClient } from '@/services/queryClient';

SplashScreen.preventAutoHideAsync().catch(() => {});

let isCheckingOta = false;
let hasTriggeredOtaReload = false;

async function checkAndApplyOtaUpdate(canReload = true) {
  if (__DEV__ || !Updates.isEnabled || isCheckingOta || hasTriggeredOtaReload) return;
  isCheckingOta = true;
  try {
    const result = await Updates.checkForUpdateAsync();
    if (result.isAvailable) {
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew && canReload) {
        hasTriggeredOtaReload = true;
        await Updates.reloadAsync();
      }
    }
  } catch {
    // Silent fallback when offline or in unsupported runtime
  } finally {
    isCheckingOta = false;
  }
}

function RootNavigator() {
  const { isDark, palette } = useTheme();
  const { isAuthenticated, isAuthLoading, user, role } = useAuth();
  const { activeCall, incomingCall } = useSocket();
  const segments = useSegments();
  const router = useRouter();
  const wasAuthenticatedRef = useRef(false);
  const canAutoReloadRef = useRef(true);

  useEffect(() => {
    const firstSeg = segments[0];
    const inSensitiveFlow =
      firstSeg === 'chat' ||
      firstSeg === 'thought' ||
      firstSeg === 'assessment' ||
      firstSeg === 'jobs';
    canAutoReloadRef.current = !activeCall && !incomingCall && !inSensitiveFlow;
  }, [activeCall, incomingCall, segments]);

  useEffect(() => {
    checkAndApplyOtaUpdate(true);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkAndApplyOtaUpdate(canAutoReloadRef.current);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    const firstSeg = segments[0];
    const inAuthGroup = firstSeg === '(auth)';
    const onEntryOrOnboarding = !firstSeg || firstSeg === 'onboarding';
    const onAssessment = firstSeg === 'assessment';

    if (!isAuthenticated) {
      wasAuthenticatedRef.current = false;
      if (!inAuthGroup && !onEntryOrOnboarding) {
        router.replace('/(auth)/login');
      }
      return;
    }

    // Automatically check and apply any newly published OTA update right after login.
    if (!wasAuthenticatedRef.current) {
      wasAuthenticatedRef.current = true;
      checkAndApplyOtaUpdate(!activeCall && !incomingCall);
    }

    const needsConsultantExam = role === 'consultant' && !user?.assessmentPassed;
    if (needsConsultantExam && !onAssessment) {
      router.replace('/assessment');
    } else if (!needsConsultantExam && (inAuthGroup || onAssessment)) {
      router.replace('/(tabs)');
    }
  }, [isAuthLoading, isAuthenticated, role, segments, user?.assessmentPassed, router, activeCall, incomingCall]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="assessment" options={{ gestureEnabled: false }} />
        <Stack.Screen name="thought/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="thought/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="saved-solutions" />
        <Stack.Screen name="calls" />
        <Stack.Screen name="jobs/resume" />
        <Stack.Screen name="jobs/apply/[id]" options={{ presentation: 'modal' }} />
      </Stack>
      <GlobalOverlays />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_900Black,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <LanguageProvider>
                <ToastProvider>
                  <AuthProvider>
                    <SocketProvider>
                      <RootNavigator />
                    </SocketProvider>
                  </AuthProvider>
                </ToastProvider>
              </LanguageProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
