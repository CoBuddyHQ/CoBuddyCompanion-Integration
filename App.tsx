import { GitHubUpdatePrompt } from './src/components/system/GitHubUpdatePrompt';
import { NotificationBannerHost } from './src/components/notifications/NotificationBannerHost';
import { ThemedAlertHost } from './src/components/feedback/ThemedAlertHost';
import { AppLockGate } from './src/components/security/AppLockGate';
import { ActiveCallBanner } from './src/components/call/ActiveCallBanner';
import { registerNotificationNavigator } from './src/services/notifications/notificationRouter';
import React, { useEffect, useMemo } from 'react';
import './src/i18n';
import { StatusBar, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import RootNavigator from './src/navigation/RootNavigator';
import { Routes } from './src/navigation/routes';
import { colors, useThemeColors } from './src/theme/colors';
import { useAuthStore } from './src/store/slices/authStore';
import { useAppLockStore } from './src/store/slices/appLockStore';
import { syncCompanionAndroidSystemBars, useUIStore } from './src/store/slices/uiStore';
import { useNotificationStore } from './src/store/slices/notificationStore';
import { socketService } from './src/services/api/services/socket.service';
import { companionCallManager } from './src/services/api/services/callManager';
import { firebaseService } from './src/services/firebase/firebase.service';
import { MasterDataService } from './src/services/api/services/masterData.service';
import { FlowTracker } from './src/services/flowTracker';
import { initAppStateSync, queryClient } from './src/services/serverState';

export const navigationRef = createNavigationContainerRef<any>();

const App: React.FC = () => {
  const restoreAuth = useAuthStore((s) => s.restoreAuth);
  const authStatus = useAuthStore((s) => s.authStatus);
  const addNotification = useNotificationStore((s) => s.addNotification);
  const { colors: themeColors, isDark } = useThemeColors();
  useEffect(() => {
    syncCompanionAndroidSystemBars(isDark);
  }, [isDark]);
  const navTheme = useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      dark: isDark,
      colors: {
        ...(isDark ? DarkTheme : DefaultTheme).colors,
        primary: themeColors.gold,
        background: themeColors.rootBg,
        card: themeColors.secondaryBg,
        text: themeColors.textPrimary,
        border: themeColors.borderSurface,
        notification: themeColors.softWarning,
      },
    }),
    [isDark, themeColors],
  );

  // ── Restore auth on mount & start AppState sync ───────────────────────────
  useEffect(() => {
    void useUIStore.getState().hydrate();
    void useAppLockStore.getState().hydrate();
    companionCallManager.registerNavigationHandler((screen, params) => {
      if (!navigationRef.isReady()) return;
      if (screen === 'incoming') {
        (navigationRef.navigate as any)(Routes.INCOMING_CALL, params);
      } else {
        (navigationRef.navigate as any)(Routes.IN_SESSION_CALL, params);
      }
    });
    registerNotificationNavigator((screen, params) => {
      if (!navigationRef.isReady()) return;
      (navigationRef.navigate as any)(screen, params);
    });
    queryClient.initPersistence().catch(() => {});
    MasterDataService.fetchMasterData(false).catch(() => {});
    restoreAuth();
    const cleanup = initAppStateSync(async () => {
      await MasterDataService.fetchMasterData(false).catch(() => {});
    });
    return cleanup;
  }, []);

  // ── Wire Socket.IO & Firebase FCM after auth ──────────────────────────────
  useEffect(() => {
    if (authStatus === 'active' || authStatus === 'applying' || authStatus === 'pending_verification') {
      // Connect global app socket for booking request alerts & notifications
      socketService.connectApp();

      // Initialize Firebase FCM — registers device token with backend
      firebaseService.initialize((notif) => {
        // Foreground push notification received — add to in-app store
        if (notif.title) {
          addNotification({
            notificationId: `fcm-${Date.now()}`,
            category: 'system',
            title: notif.title,
            body: notif.body ?? '',
            isRead: false,
            createdAt: new Date().toISOString(),
          } as any);
        }
      }).catch(() => {});
    } else if (authStatus === 'unauthenticated') {
      // Clean up on logout
      socketService.disconnectAll();
      firebaseService.cleanup();
    }
  }, [authStatus]);

  return (
    <GestureHandlerRootView style={[styles.container, { backgroundColor: themeColors.rootBg }]}>
      <SafeAreaProvider>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={themeColors.rootBg}
          translucent={false}
        />
        <NavigationContainer
          ref={navigationRef}
          theme={navTheme}
          onStateChange={() => {
            if (navigationRef.isReady()) {
              const currentRoute = navigationRef.getCurrentRoute();
              if (currentRoute && currentRoute.name) {
                FlowTracker.saveActiveScreen(currentRoute.name);
              }
            }
          }}
        >
          <RootNavigator />
        </NavigationContainer>
        <ActiveCallBanner />
        <AppLockGate />
        <NotificationBannerHost />
        <ThemedAlertHost />
        <GitHubUpdatePrompt />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;
