/**
 * CoBuddy Companion App — Root Navigator
 * Top-level navigator that switches between Auth, Application, and MainApp flows.
 */

import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import {createStackNavigator} from '@react-navigation/stack';
import {useAuthStore} from '../store/slices/authStore';
import { companionCallManager } from '../services/api/services/callManager';
import {RootStackParamList} from '../types/navigation.types';
import AuthNavigator from './AuthNavigator';
import OnboardingNavigator from './OnboardingNavigator';
import ApplicationNavigator from './ApplicationNavigator';
import VerificationNavigator from './VerificationNavigator';
import CompanionTabNavigator from './CompanionTabNavigator';
import ProfileStack from './stacks/ProfileStack';
import {Routes} from './routes';
import {defaultStackScreenOptions} from './navigatorOptions';
import PlaceholderScreen from '../screens/states/PlaceholderScreen';
import {AvailabilityCalendarScreen} from '../screens/availability/AvailabilityCalendarScreen';
import {WeeklyRecurringAvailabilityScreen} from '../screens/availability/WeeklyRecurringAvailabilityScreen';
import {BlockTimeDayOffScreen} from '../screens/availability/BlockTimeDayOffScreen';
import {SOSScreen} from '../screens/safety/SOSScreen';
import {SOSConfirmationScreen} from '../screens/safety/SOSConfirmationScreen';
import {SupportCenterScreen} from '../screens/support/SupportCenterScreen';
import {PayoutRequestScreen} from '../screens/earnings/PayoutRequestScreen';
import {PayoutReviewScreen} from '../screens/earnings/PayoutReviewScreen';
import {PayoutSuccessScreen} from '../screens/earnings/PayoutSuccessScreen';
import {PayoutPendingScreen} from '../screens/earnings/PayoutPendingScreen';
import {PayoutFailedScreen} from '../screens/earnings/PayoutFailedScreen';
import {BankDetailsScreen} from '../screens/settings/BankDetailsScreen';
import {CreateSupportTicketScreen} from '../screens/support/CreateSupportTicketScreen';
import {SupportTicketDetailScreen} from '../screens/support/SupportTicketDetailScreen';
import {BookingRequestsInboxScreen} from '../screens/requests/BookingRequestsInboxScreen';
import {UpcomingSessionsScreen} from '../screens/sessions/UpcomingSessionsScreen';
import {EarningsDashboardScreen} from '../screens/earnings/EarningsDashboardScreen';
import {NewBookingRequestDetailScreen} from '../screens/requests/NewBookingRequestDetailScreen';
import {SessionDetailScreen} from '../screens/sessions/SessionDetailScreen';
import {CompanionSafetyHubScreen} from '../screens/safety/CompanionSafetyHubScreen';
import {CompanionProfileScreen} from '../screens/profile/CompanionProfileScreen';
import {AddAvailabilitySlotScreen}    from '../screens/availability/AddAvailabilitySlotScreen';
import {EditAvailabilitySlotScreen}   from '../screens/availability/EditAvailabilitySlotScreen';
import {AvailabilityConflictScreen}   from '../screens/availability/AvailabilityConflictScreen';
import {LiveAvailabilityToggleScreen} from '../screens/availability/LiveAvailabilityToggleScreen';
import {VacationModeScreen}           from '../screens/availability/VacationModeScreen';
import {CustomerTrustSnapshotScreen}     from '../screens/requests/CustomerTrustSnapshotScreen';
import {SuggestDifferentTimeScreen}      from '../screens/requests/SuggestDifferentTimeScreen';
import {ExpiredBookingRequestScreen}     from '../screens/requests/ExpiredBookingRequestScreen';
import {BookingRequestEmptyStateScreen}  from '../screens/requests/BookingRequestEmptyStateScreen';
import {BookingRequestsFilterScreen}     from '../screens/requests/BookingRequestsFilterScreen';
import {BookingAcceptConfirmationScreen} from '../screens/requests/BookingAcceptConfirmationScreen';
import {BookingAcceptedSuccessScreen}    from '../screens/requests/BookingAcceptedSuccessScreen';
import {BookingRejectReasonScreen}       from '../screens/requests/BookingRejectReasonScreen';
import {BookingDeclinedSuccessScreen}    from '../screens/requests/BookingDeclinedSuccessScreen';
import {AccountSuspendedScreen}          from '../screens/account/AccountSuspendedScreen';
import {AccountDeactivatedScreen}        from '../screens/account/AccountDeactivatedScreen';
import {AccountUnderManualReviewScreen}  from '../screens/account/AccountUnderManualReviewScreen';
import {AccountReactivationRequestScreen} from '../screens/account/AccountReactivationRequestScreen';
import {PolicyViolationNoticeScreen}     from '../screens/account/PolicyViolationNoticeScreen';
import {NetworkErrorScreen}              from '../screens/system/NetworkErrorScreen';
import {MaintenanceModeScreen}           from '../screens/system/MaintenanceModeScreen';
import {ForceUpdateScreen}               from '../screens/system/ForceUpdateScreen';
import {IncomingCallScreen}              from '../screens/sessions/IncomingCallScreen';
import {NavigationToVenueScreen}         from '../screens/sessions/NavigationToVenueScreen';
import {PreArrivalScreen}                from '../screens/sessions/PreArrivalScreen';
import {ArrivalCheckInScreen}            from '../screens/sessions/ArrivalCheckInScreen';
import {CustomerArrivalVerificationScreen} from '../screens/sessions/CustomerArrivalVerificationScreen';
import {ActiveSessionScreen}             from '../screens/sessions/ActiveSessionScreen';
import {InSessionChatScreen}             from '../screens/sessions/InSessionChatScreen';
import {InSessionCallScreen}             from '../screens/sessions/InSessionCallScreen';
import {LiveLocationSharingScreen}       from '../screens/sessions/LiveLocationSharingScreen';
import {ExtendSessionRequestScreen}      from '../screens/sessions/ExtendSessionRequestScreen';
import {ExtendSessionConfirmationScreen} from '../screens/sessions/ExtendSessionConfirmationScreen';
import {EarlyEndSessionScreen}           from '../screens/sessions/EarlyEndSessionScreen';
import {CancelSessionRequestScreen}      from '../screens/sessions/CancelSessionRequestScreen';
import {CancellationReasonScreen}        from '../screens/sessions/CancellationReasonScreen';
import {CancellationReviewPendingScreen} from '../screens/sessions/CancellationReviewPendingScreen';
import {CustomerNoShowScreen}            from '../screens/sessions/CustomerNoShowScreen';
import {PostSessionNotesScreen}          from '../screens/sessions/PostSessionNotesScreen';
import {SessionCompleteScreen}           from '../screens/sessions/SessionCompleteScreen';
import {CustomerRatingFeedbackScreen}    from '../screens/sessions/CustomerRatingFeedbackScreen';
import {HelpArticleScreen}               from '../screens/support/HelpArticleScreen';
import {LiveSupportChatScreen}           from '../screens/support/LiveSupportChatScreen';
import {DisputeCenterScreen}             from '../screens/support/DisputeCenterScreen';
import {DisputeDetailScreen}             from '../screens/support/DisputeDetailScreen';
import {AppealDecisionScreen}            from '../screens/support/AppealDecisionScreen';
import {DigitalSessionPassScreen}        from '../screens/sessions/DigitalSessionPassScreen';
import {SessionReminderScreen}           from '../screens/sessions/SessionReminderScreen';
import {VenueMeetingPointDetailScreen}   from '../screens/sessions/VenueMeetingPointDetailScreen';
import {SessionPrepChecklistScreen}      from '../screens/sessions/SessionPrepChecklistScreen';
import {CustomerProfileSafetySummaryScreen} from '../screens/sessions/CustomerProfileSafetySummaryScreen';
import {PublicVenueRulesScreen}          from '../screens/safety/PublicVenueRulesScreen';
import {ReportCustomerScreen}            from '../screens/safety/ReportCustomerScreen';
import {BlockCustomerScreen}             from '../screens/safety/BlockCustomerScreen';
import {CompletedPayoutsScreen}          from '../screens/earnings/CompletedPayoutsScreen';
import {DailyEarningsBreakdownScreen}    from '../screens/earnings/DailyEarningsBreakdownScreen';
import {PayoutHistoryScreen}             from '../screens/earnings/PayoutHistoryScreen';
import {TransactionDetailScreen}         from '../screens/earnings/TransactionDetailScreen';
import {RefundPenaltyExplanationScreen}  from '../screens/earnings/RefundPenaltyExplanationScreen';
import {AddTrustedContactScreen}         from '../screens/safety/AddTrustedContactScreen';
import {TrustedContactsScreen}           from '../screens/safety/TrustedContactsScreen';
import {EditTrustedContactScreen}        from '../screens/safety/EditTrustedContactScreen';
import {IncidentReportScreen}            from '../screens/safety/IncidentReportScreen';
import {TrustScoreDashboardScreen}       from '../screens/profile/TrustScoreDashboardScreen';
import {BadgesAchievementsScreen}        from '../screens/profile/BadgesAchievementsScreen';
import {ProfilePreviewScreen}            from '../screens/profile/ProfilePreviewScreen';

const Stack = createStackNavigator<RootStackParamList>();

const RootNavigator: React.FC = () => {
  const {authStatus, companionId} = useAuthStore();
  const { useAccountStatusStore } = require('../store/slices/accountStatusStore');
  const { AdminConfig, useAdminConfig } = require('../config/adminValues');
  const { shouldForceUpdate } = require('../utils/appVersion');
  const { MasterDataService } = require('../services/api/services/masterData.service');
  useAdminConfig();
  const accountStatus = useAccountStatusStore((st: any) => st.accountStatus);
  const restoreStatus = useAccountStatusStore((st: any) => st.restoreStatus);

  const maintenanceActive = Boolean(AdminConfig.configLoaded && AdminConfig.appConfig?.maintenanceMode);
  const forceUpdateActive = shouldForceUpdate(AdminConfig.configLoaded, AdminConfig.appConfig);
  const isHardBlocked = accountStatus === 'suspended' || accountStatus === 'deactivated';

  useEffect(() => {
    void restoreStatus();
  }, [restoreStatus]);

  useEffect(() => {
    if (authStatus !== 'unauthenticated' && companionId) {
      void useAccountStatusStore.getState().refreshStatus();
    } else if (authStatus === 'unauthenticated' && accountStatus === 'active') {
      void useAccountStatusStore.getState().clearAccountStatus();
    }
  }, [authStatus, companionId, accountStatus]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void MasterDataService.fetchMasterData(false).catch(() => null);
        if (authStatus !== 'unauthenticated' || isHardBlocked) {
          void useAccountStatusStore.getState().refreshStatus();
        }
      }
    });
    return () => sub.remove();
  }, [authStatus, isHardBlocked]);

  useEffect(() => {
    const canReceiveCalls =
      !isHardBlocked &&
      !maintenanceActive &&
      !forceUpdateActive &&
      authStatus === 'active';
    if (!canReceiveCalls) return;

    let appState = AppState.currentState || 'active';
    if (appState === 'active') {
      void companionCallManager.checkPendingCall();
    }
    const sub = AppState.addEventListener('change', (state) => {
      appState = state;
      if (state === 'active') {
        void companionCallManager.checkPendingCall();
        const availSvc = require('../services/api/services/availability.service').AvailabilityService;
        const useAvail = require('../store/slices/availabilityStore').useAvailabilityStore;
        void availSvc
          ?.getPresence?.()
          ?.then((presence: any) => {
            if (presence && typeof presence.isEffectivelyOnline === 'boolean') {
              useAvail?.setState?.({ isAvailable: presence.isEffectivelyOnline });
            }
          })
          ?.catch?.(() => {});
      }
    });
    const timer = setInterval(() => {
      if (appState === 'active' && !require('../services/api/services/socket.service').socketService?.isAppConnected?.()) {
        void companionCallManager.checkPendingCall();
      }
    }, 20000);
    // Authoritative foreground presence heartbeat every 3 minutes (never runs in background).
    const heartbeatTimer = setInterval(() => {
      if (appState !== 'active') return;
      const availSvc = require('../services/api/services/availability.service').AvailabilityService;
      const useAvail = require('../store/slices/availabilityStore').useAvailabilityStore;
      if (!useAvail?.getState?.()?.isAvailable) return;
      const sendHeartbeat = async () => {
        let coordsPayload:
          | { latitude: number; longitude: number; accuracy?: number; locationConsent: boolean }
          | undefined;
        try {
          const { PermissionsAndroid, Platform } = require('react-native');
          if (Platform.OS === 'android') {
            const fineOk = await PermissionsAndroid.check(
              PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            );
            const coarseOk = fineOk
              ? true
              : await PermissionsAndroid.check(
                  PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
                );
            if (coarseOk) {
              const { getCurrentDeviceLocation } = require('../services/deviceLocation');
              const pos = await getCurrentDeviceLocation(4000);
              if (pos && Number.isFinite(pos.latitude) && Number.isFinite(pos.longitude)) {
                coordsPayload = {
                  latitude: pos.latitude,
                  longitude: pos.longitude,
                  ...(typeof pos.accuracy === 'number' ? { accuracy: pos.accuracy } : {}),
                  locationConsent: true,
                };
              }
            }
          }
        } catch {
          coordsPayload = undefined;
        }
        const presence: any = await availSvc?.heartbeat?.(coordsPayload);
        if (presence && presence.isOnline === false) {
          useAvail?.setState?.({ isAvailable: false });
        }
      };
      void sendHeartbeat().catch(() => {});
    }, 3 * 60 * 1000);
    (timer as any)?.unref?.();
    (heartbeatTimer as any)?.unref?.();
    return () => {
      sub.remove();
      clearInterval(timer);
      clearInterval(heartbeatTimer);
    };
  }, [authStatus, isHardBlocked, maintenanceActive, forceUpdateActive]);

  return (
    <Stack.Navigator
      screenOptions={defaultStackScreenOptions}>
      {maintenanceActive ? (
        <Stack.Screen
          name={Routes.MAINTENANCE_MODE}
          component={MaintenanceModeScreen}
          options={{headerShown: false, gestureEnabled: false}}
        />
      ) : forceUpdateActive ? (
        <Stack.Screen
          name={Routes.FORCE_UPDATE}
          component={ForceUpdateScreen}
          options={{headerShown: false, gestureEnabled: false}}
        />
      ) : accountStatus === 'suspended' ? (
        <>
          <Stack.Screen
            name={Routes.ACCOUNT_SUSPENDED}
            component={AccountSuspendedScreen}
            options={{headerShown: false, gestureEnabled: false}}
          />
          <Stack.Screen
            name={Routes.ACCOUNT_REACTIVATION_REQUEST}
            component={AccountReactivationRequestScreen}
            options={{headerShown: false}}
          />
          <Stack.Screen
            name={Routes.POLICY_VIOLATION_NOTICE}
            component={PolicyViolationNoticeScreen}
            options={{headerShown: false, gestureEnabled: false}}
          />
          <Stack.Screen
            name={Routes.ACCOUNT_UNDER_MANUAL_REVIEW}
            component={AccountUnderManualReviewScreen}
            options={{headerShown: false}}
          />
        </>
      ) : accountStatus === 'deactivated' ? (
        <>
          <Stack.Screen
            name={Routes.ACCOUNT_DEACTIVATED}
            component={AccountDeactivatedScreen}
            options={{headerShown: false, gestureEnabled: false}}
          />
          <Stack.Screen
            name={Routes.ACCOUNT_REACTIVATION_REQUEST}
            component={AccountReactivationRequestScreen}
            options={{headerShown: false}}
          />
        </>
      ) : authStatus === 'unauthenticated' ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : authStatus === 'onboarding' ? (
        <Stack.Screen name="Onboarding" component={OnboardingNavigator} />
      ) : authStatus === 'applying' ? (
        <Stack.Screen name="Application" component={ApplicationNavigator} />
      ) : authStatus === 'pending_verification' ? (
        <Stack.Screen name="Verification" component={VerificationNavigator} />
      ) : (
        <Stack.Screen name="MainApp" component={CompanionTabNavigator} />
      )}

      {/* System-level modal screens gated behind active/authenticated app state */}
      {!maintenanceActive && !forceUpdateActive && !isHardBlocked && (
        <>
          <Stack.Screen
            name={Routes.ACCOUNT_UNDER_MANUAL_REVIEW}
            component={AccountUnderManualReviewScreen}
            options={{headerShown: false}}
          />
          <Stack.Screen
            name={Routes.ACCOUNT_REACTIVATION_REQUEST}
            component={AccountReactivationRequestScreen}
            options={{headerShown: false}}
          />
          <Stack.Screen
            name={Routes.POLICY_VIOLATION_NOTICE}
            component={PolicyViolationNoticeScreen}
            options={{headerShown: false, gestureEnabled: false}}
          />
          <Stack.Screen
            name={Routes.NETWORK_ERROR}
            component={NetworkErrorScreen}
            options={{headerShown: false, gestureEnabled: false}}
          />
          <Stack.Screen
            name={Routes.INCOMING_CALL}
            component={IncomingCallScreen}
            options={{headerShown: false, gestureEnabled: false, presentation: 'modal'}}
          />
          {/* ── Global cross-tab screens ── */}
      <Stack.Screen
        name={Routes.AVAILABILITY_CALENDAR}
        component={AvailabilityCalendarScreen}
        options={{headerShown: false, presentation: 'modal'}}
      />
      <Stack.Screen
        name={Routes.WEEKLY_RECURRING_AVAILABILITY}
        component={WeeklyRecurringAvailabilityScreen}
        options={{headerShown: false, presentation: 'modal'}}
      />
      <Stack.Screen
        name={Routes.BLOCK_TIME_DAY_OFF}
        component={BlockTimeDayOffScreen}
        options={{headerShown: false, presentation: 'modal'}}
      />
      <Stack.Screen
        name={Routes.VACATION_MODE}
        component={VacationModeScreen}
        options={{headerShown: false}}
      />
      {/* ── Global SOS modals — reachable from any screen ── */}
      <Stack.Screen
        name={Routes.SOS}
        component={SOSScreen}
        options={{headerShown: false, gestureEnabled: false, presentation: 'modal'}}
      />
      <Stack.Screen
        name={Routes.SOS_CONFIRMATION}
        component={SOSConfirmationScreen}
        options={{headerShown: false, gestureEnabled: false}}
      />
      {/* ── Global Support screen — reachable from any tab ── */}
      <Stack.Screen
        name={Routes.SUPPORT_CENTER}
        component={SupportCenterScreen}
        options={{headerShown: false}}
      />
      {/* ── Global earnings/support screens — reachable from Quick Actions ── */}
      <Stack.Screen
        name={Routes.PAYOUT_REQUEST}
        component={PayoutRequestScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.PAYOUT_REVIEW}
        component={PayoutReviewScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.PAYOUT_SUCCESS}
        component={PayoutSuccessScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.PAYOUT_PENDING}
        component={PayoutPendingScreen}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.PAYOUT_FAILED}
        component={PayoutFailedScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.BANK_DETAILS}
        component={BankDetailsScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.CREATE_SUPPORT_TICKET}
        component={CreateSupportTicketScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.SUPPORT_TICKET_DETAIL}
        component={SupportTicketDetailScreen as any}
        options={{headerShown: false}}
      />
      {/* ── Global cross-tab screens — wired from HomeDashboard and other hubs ── */}
      <Stack.Screen
        name={Routes.BOOKING_REQUESTS_INBOX}
        component={BookingRequestsInboxScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.UPCOMING_SESSIONS}
        component={UpcomingSessionsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EARNINGS_DASHBOARD}
        component={EarningsDashboardScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.NEW_BOOKING_REQUEST_DETAIL}
        component={NewBookingRequestDetailScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.SESSION_DETAIL}
        component={SessionDetailScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.COMPANION_SAFETY_HUB}
        component={CompanionSafetyHubScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.COMPANION_PROFILE}
        component={CompanionProfileScreen}
        options={{headerShown: false}}
      />
      {/* Global standalone stack for Profile/Safety accessed without switching tabs */}
      <Stack.Screen
        name="GlobalProfileStack"
        component={ProfileStack}
        options={{headerShown: false}}
      />
      {/* ── Availability sub-screens — reachable from Calendar (global modal) ── */}
      <Stack.Screen
        name={Routes.ADD_AVAILABILITY_SLOT}
        component={AddAvailabilitySlotScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EDIT_AVAILABILITY_SLOT}
        component={EditAvailabilitySlotScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.AVAILABILITY_CONFLICT}
        component={AvailabilityConflictScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.LIVE_AVAILABILITY_TOGGLE}
        component={LiveAvailabilityToggleScreen}
        options={{headerShown: false}}
      />
      {/* ── Booking Request sub-screens (globally accessible) ── */}
      <Stack.Screen
        name={Routes.CUSTOMER_TRUST_SNAPSHOT}
        component={CustomerTrustSnapshotScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.SUGGEST_DIFFERENT_TIME}
        component={SuggestDifferentTimeScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EXPIRED_BOOKING_REQUEST}
        component={ExpiredBookingRequestScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.BOOKING_REQUEST_EMPTY_STATE}
        component={BookingRequestEmptyStateScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.BOOKING_REQUESTS_FILTER}
        component={BookingRequestsFilterScreen as any}
        options={{headerShown: false, presentation: 'modal'}}
      />
      {/* ── Booking request flow screens (globally promoted so screens outside RequestsStack can navigate to them) ── */}
      <Stack.Screen
        name={Routes.BOOKING_ACCEPT_CONFIRMATION}
        component={BookingAcceptConfirmationScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.BOOKING_ACCEPTED_SUCCESS}
        component={BookingAcceptedSuccessScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.BOOKING_REJECT_REASON}
        component={BookingRejectReasonScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.BOOKING_DECLINED_SUCCESS}
        component={BookingDeclinedSuccessScreen as any}
        options={{headerShown: false}}
      />
      {/* ── Live Session Lifecycle Screens (globally accessible) ── */}
      <Stack.Screen
        name={Routes.NAVIGATION_TO_VENUE}
        component={NavigationToVenueScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.PRE_ARRIVAL}
        component={PreArrivalScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.ARRIVAL_CHECK_IN}
        component={ArrivalCheckInScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.CUSTOMER_ARRIVAL_VERIFICATION}
        component={CustomerArrivalVerificationScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.ACTIVE_SESSION}
        component={ActiveSessionScreen as any}
        options={{headerShown: false, gestureEnabled: false, headerLeft: () => null}}
      />
      <Stack.Screen
        name={Routes.IN_SESSION_CHAT}
        component={InSessionChatScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.IN_SESSION_CALL}
        component={InSessionCallScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.LIVE_LOCATION_SHARING}
        component={LiveLocationSharingScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EXTEND_SESSION_REQUEST}
        component={ExtendSessionRequestScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EXTEND_SESSION_CONFIRMATION}
        component={ExtendSessionConfirmationScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.EARLY_END_SESSION}
        component={EarlyEndSessionScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.CANCEL_SESSION_REQUEST}
        component={CancelSessionRequestScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.CANCELLATION_REASON}
        component={CancellationReasonScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.CANCELLATION_REVIEW_PENDING}
        component={CancellationReviewPendingScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.CUSTOMER_NO_SHOW}
        component={CustomerNoShowScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.POST_SESSION_NOTES}
        component={PostSessionNotesScreen as any}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name={Routes.SESSION_COMPLETE}
        component={SessionCompleteScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      <Stack.Screen
        name={Routes.CUSTOMER_RATING_FEEDBACK}
        component={CustomerRatingFeedbackScreen as any}
        options={{headerShown: false, gestureEnabled: false}}
      />
      {/* ── Cross-tab Support, Session, Safety, Earnings & Profile routes ── */}
      <Stack.Screen name={Routes.HELP_ARTICLE} component={HelpArticleScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.LIVE_SUPPORT_CHAT} component={LiveSupportChatScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.DISPUTE_CENTER} component={DisputeCenterScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.DISPUTE_DETAIL} component={DisputeDetailScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.APPEAL_DECISION} component={AppealDecisionScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.DIGITAL_SESSION_PASS} component={DigitalSessionPassScreen as any} options={{headerShown: false}} />
      <Stack.Screen name={Routes.SESSION_REMINDER} component={SessionReminderScreen as any} options={{headerShown: false}} />
      <Stack.Screen name={Routes.VENUE_MEETING_POINT_DETAIL} component={VenueMeetingPointDetailScreen as any} options={{headerShown: false}} />
      <Stack.Screen name={Routes.SESSION_PREP_CHECKLIST} component={SessionPrepChecklistScreen as any} options={{headerShown: false}} />
      <Stack.Screen name={Routes.CUSTOMER_PROFILE_SAFETY_SUMMARY} component={CustomerProfileSafetySummaryScreen as any} options={{headerShown: false}} />
      <Stack.Screen name={Routes.PUBLIC_VENUE_RULES} component={PublicVenueRulesScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.REPORT_CUSTOMER} component={ReportCustomerScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.BLOCK_CUSTOMER} component={BlockCustomerScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.COMPLETED_PAYOUTS} component={CompletedPayoutsScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.DAILY_EARNINGS_BREAKDOWN} component={DailyEarningsBreakdownScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.TRANSACTION_HISTORY} component={PayoutHistoryScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.TRANSACTION_DETAIL} component={TransactionDetailScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.REFUND_PENALTY_EXPLANATION} component={RefundPenaltyExplanationScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.ADD_TRUSTED_CONTACT} component={AddTrustedContactScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.TRUSTED_CONTACTS} component={TrustedContactsScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.EDIT_TRUSTED_CONTACT} component={EditTrustedContactScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.INCIDENT_REPORT} component={IncidentReportScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.TRUST_SCORE_DASHBOARD} component={TrustScoreDashboardScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.BADGES_ACHIEVEMENTS} component={BadgesAchievementsScreen} options={{headerShown: false}} />
      <Stack.Screen name={Routes.PROFILE_PREVIEW} component={ProfilePreviewScreen} options={{headerShown: false}} />
        </>
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
