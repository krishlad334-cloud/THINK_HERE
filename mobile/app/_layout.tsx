import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_900Black } from '@expo-google-fonts/inter';
import { SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { GlobalOverlays } from '@/components/GlobalOverlays';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { SocketProvider } from '@/contexts/SocketContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { queryClient } from '@/services/queryClient';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isDark, palette } = useTheme();
  const { isAuthenticated, isAuthLoading, user, role } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isAuthLoading) return;
    const firstSeg = segments[0];
    const inAuthGroup = firstSeg === '(auth)';
    const onEntryOrOnboarding = !firstSeg || firstSeg === 'onboarding';
    const onAssessment = firstSeg === 'assessment';

    if (!isAuthenticated) {
      if (!inAuthGroup && !onEntryOrOnboarding) {
        router.replace('/(auth)/login');
      }
      return;
    }

    const needsConsultantExam = role === 'consultant' && !user?.assessmentPassed;
    if (needsConsultantExam && !onAssessment) {
      router.replace('/assessment');
    } else if (!needsConsultantExam && (inAuthGroup || onAssessment)) {
      router.replace('/(tabs)');
    }
  }, [isAuthLoading, isAuthenticated, role, segments, user?.assessmentPassed, router]);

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
  const [otaUpdateReady, setOtaUpdateReady] = useState(false);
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

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return undefined;

    let isChecking = false;
    const checkOtaUpdate = async () => {
      if (isChecking) return;
      isChecking = true;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          const fetched = await Updates.fetchUpdateAsync();
          if (fetched.isNew) {
            setOtaUpdateReady(true);
          }
        }
      } catch {
        // Silent fallback when offline or in unsupported runtime
      } finally {
        isChecking = false;
      }
    };

    checkOtaUpdate();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkOtaUpdate();
      }
    });

    return () => sub.remove();
  }, []);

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
                      {otaUpdateReady ? <UpdateReadyBanner /> : null}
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

function UpdateReadyBanner() {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={() => {
        Updates.reloadAsync().catch(() => {});
      }}
      style={[styles.updateBanner, { bottom: Math.max(70, insets.bottom + 64) }]}
    >
      <Text style={styles.updateBannerText}>New update ready — Tap to apply</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  updateBanner: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#0891b2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 999,
  },
  updateBannerText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
});
