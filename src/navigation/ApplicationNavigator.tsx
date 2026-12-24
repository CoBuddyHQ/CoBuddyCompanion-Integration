/**
 * CoBuddy Companion App - Application Navigator (CPN-021 to CPN-050)
 * KYC / Application flow:
 *   Phase 4A (CPN-021 to CPN-032) — COMPLETE
 *   Phase 4B (CPN-033 to CPN-044) — COMPLETE
 *   Phase 4C (CPN-045+)           — PlaceholderScreen
 */
import React, {useEffect, useState} from 'react';
import {View, ActivityIndicator, BackHandler, Alert} from 'react-native';
import {useThemeColors} from '../theme/colors';
import {FlowTracker} from '../services/flowTracker';
import {createStackNavigator} from '@react-navigation/stack';
import {ApplicationStackParamList} from '../types/navigation.types';
import {Routes} from './routes';
import {defaultStackScreenOptions} from './navigatorOptions';
import PlaceholderScreen from '../screens/states/PlaceholderScreen';
import {useApplicationStore} from '../store/slices/applicationStore';

// ─── Phase 4A screens (CPN-021 to CPN-032) ───────────────────────────────────
import JourneyIntroScreen from '../screens/application/JourneyIntroScreen';
import EligibilityConfirmationScreen from '../screens/application/EligibilityConfirmationScreen';
import BasicDetailsScreen from '../screens/application/BasicDetailsScreen';
import BioIntroductionScreen from '../screens/application/BioIntroductionScreen';
import BackgroundDeclarationScreen from '../screens/application/BackgroundDeclarationScreen';
import ExperienceCategoriesScreen from '../screens/application/ExperienceCategoriesScreen';
import InterestsPersonalityScreen from '../screens/application/InterestsPersonalityScreen';
import WorkPreferenceScreen from '../screens/application/WorkPreferenceScreen';
import CityServiceAreaScreen from '../screens/application/CityServiceAreaScreen';
import CommunicationActivityPreferencesScreen from '../screens/application/CommunicationActivityPreferencesScreen';
import PublicVenuePreferenceScreen from '../screens/application/PublicVenuePreferenceScreen';
import BoundariesSafetyScreen from '../screens/application/BoundariesSafetyScreen';

// ─── Phase 4B screens (CPN-033 to CPN-044) ───────────────────────────────────
import {CompanionPricingScreen} from '../screens/application/CompanionPricingScreen';
import {LanguagesSelectionScreen} from '../screens/application/LanguagesSelectionScreen';
import {ProfilePhotoUploadScreen} from '../screens/application/ProfilePhotoUploadScreen';
import {GovernmentIDTypeScreen} from '../screens/application/GovernmentIDTypeScreen';
import {GovernmentIDUploadScreen} from '../screens/application/GovernmentIDUploadScreen';
import {SelfieCaptureScreen} from '../screens/application/SelfieCaptureScreen';
import {LivenessDetectionScreen} from '../screens/application/LivenessDetectionScreen';
import {AddressVerificationScreen} from '../screens/application/AddressVerificationScreen';
import {PANTaxDetailsScreen} from '../screens/application/PANTaxDetailsScreen';
import {AddBankAccountScreen} from '../screens/application/AddBankAccountScreen';
import {BankAccountVerificationScreen} from '../screens/application/BankAccountVerificationScreen';
import {UPIDetailsScreen} from '../screens/application/UPIDetailsScreen';

// ─── Phase 4C screens (CPN-045 to CPN-050) ──────────────────────────────────
import {ProfileSetupIntroScreen}          from '../screens/application/ProfileSetupIntroScreen';
import {ProfileCompletionChecklistScreen} from '../screens/application/ProfileCompletionChecklistScreen';
import {ApplicationProgressScreen}        from '../screens/application/ApplicationProgressScreen';
import {ApplicationReviewInfoScreen}      from '../screens/application/ApplicationReviewInfoScreen';
import {SubmitProfileForApprovalScreen}   from '../screens/application/SubmitProfileForApprovalScreen';
import {ApplicationSavedDraftScreen}      from '../screens/application/ApplicationSavedDraftScreen';

const VALID_APPLICATION_ROUTES = new Set<string>([
  Routes.JOURNEY_INTRO,
  Routes.ELIGIBILITY_CONFIRMATION,
  Routes.BASIC_DETAILS,
  Routes.BIO_INTRODUCTION,
  Routes.BACKGROUND_DECLARATION,
  Routes.EXPERIENCE_CATEGORIES,
  Routes.INTERESTS_PERSONALITY,
  Routes.WORK_PREFERENCE,
  Routes.CITY_SERVICE_AREA,
  Routes.SERVICE_STYLE_PREFERENCES,
  Routes.PUBLIC_VENUE_PREFERENCE,
  Routes.BOUNDARIES_SAFETY,
  Routes.COMPANION_PRICING,
  Routes.LANGUAGES_SELECTION,
  Routes.PROFILE_PHOTO_UPLOAD,
  Routes.GOVERNMENT_ID_TYPE,
  Routes.GOVERNMENT_ID_UPLOAD,
  Routes.SELFIE_CAPTURE,
  Routes.LIVENESS_DETECTION,
  Routes.ADDRESS_VERIFICATION,
  Routes.PAN_TAX_DETAILS,
  Routes.ADD_BANK_ACCOUNT,
  Routes.BANK_ACCOUNT_VERIFICATION,
  Routes.UPI_DETAILS,
  Routes.PROFILE_SETUP_INTRO,
  Routes.PROFILE_COMPLETION_CHECKLIST,
  Routes.APPLICATION_PROGRESS,
  Routes.APPLICATION_REVIEW_INFO,
  Routes.SUBMIT_PROFILE_FOR_APPROVAL,
  Routes.APPLICATION_SAVED_DRAFT,
]);

const Stack = createStackNavigator<ApplicationStackParamList>();

const ApplicationNavigator: React.FC = () => {
  const {colors: _tc} = useThemeColors();
  const [resolvedRoute, setResolvedRoute] = useState<string | null>(null);
  const applicationEntryRoute = useApplicationStore((s) => s.applicationEntryRoute);

  useEffect(() => {
    let isMounted = true;
    const resolveProgress = async () => {
      try {
        const result = await FlowTracker.reconcileApplicationProgress();
        if (isMounted) {
          const target = result.screenName && VALID_APPLICATION_ROUTES.has(result.screenName)
            ? result.screenName
            : applicationEntryRoute && VALID_APPLICATION_ROUTES.has(applicationEntryRoute)
              ? applicationEntryRoute
              : Routes.JOURNEY_INTRO;
          setResolvedRoute(target);
        }
      } catch {
        if (isMounted) {
          setResolvedRoute(
            applicationEntryRoute && VALID_APPLICATION_ROUTES.has(applicationEntryRoute)
              ? applicationEntryRoute
              : Routes.JOURNEY_INTRO
          );
        }
      }
    };
    resolveProgress();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const handleHardwareBack = () => {
      const {navigationRef} = require('../../App');
      const currentRoute = navigationRef?.isReady?.()
        ? navigationRef.getCurrentRoute?.()?.name
        : undefined;
      if (currentRoute === Routes.APPLICATION_SAVED_DRAFT) {
        return false;
      }
      Alert.alert(
        'Save Application Progress?',
        'Your completed steps are securely saved. You can safely return and continue anytime.',
        [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Save & Exit',
            onPress: () => {
              const appState = useApplicationStore.getState();
              appState.setDraftSaved?.(new Date().toISOString());
              appState.setApplicationEntryRoute(Routes.APPLICATION_SAVED_DRAFT as any);
              try {
                if (navigationRef?.isReady?.()) {
                  navigationRef.navigate(Routes.APPLICATION_SAVED_DRAFT as any);
                }
              } catch {
                // Safe no-op if navigator is unmounting
              }
            },
          },
        ]
      );
      return true;
    };

    const backSub = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => backSub.remove();
  }, []);

  if (!resolvedRoute) {
    return (
      <View style={{ flex: 1, backgroundColor: _tc.rootBg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={_tc.gold} />
      </View>
    );
  }

  const safeInitialRoute = resolvedRoute as keyof ApplicationStackParamList;

  return (
    <Stack.Navigator
      initialRouteName={safeInitialRoute}
      screenOptions={defaultStackScreenOptions}>

      {/* ── Phase 4A: Application Profile (CPN-021 to CPN-032) ── */}
      <Stack.Screen name={Routes.JOURNEY_INTRO}           component={JourneyIntroScreen} />
      <Stack.Screen name={Routes.ELIGIBILITY_CONFIRMATION} component={EligibilityConfirmationScreen} />
      <Stack.Screen name={Routes.BASIC_DETAILS}           component={BasicDetailsScreen} />
      <Stack.Screen name={Routes.BIO_INTRODUCTION}        component={BioIntroductionScreen} />
      <Stack.Screen name={Routes.BACKGROUND_DECLARATION}  component={BackgroundDeclarationScreen} />
      <Stack.Screen name={Routes.EXPERIENCE_CATEGORIES}   component={ExperienceCategoriesScreen} />
      <Stack.Screen name={Routes.INTERESTS_PERSONALITY}   component={InterestsPersonalityScreen} />
      <Stack.Screen name={Routes.WORK_PREFERENCE}         component={WorkPreferenceScreen} />
      <Stack.Screen name={Routes.CITY_SERVICE_AREA}       component={CityServiceAreaScreen} />
      <Stack.Screen name={Routes.SERVICE_STYLE_PREFERENCES} component={CommunicationActivityPreferencesScreen} />
      <Stack.Screen name={Routes.PUBLIC_VENUE_PREFERENCE} component={PublicVenuePreferenceScreen} />
      <Stack.Screen name={Routes.BOUNDARIES_SAFETY}       component={BoundariesSafetyScreen} />

      {/* ── Phase 4B: Financial & Verification (CPN-033 to CPN-044) ── */}
      <Stack.Screen name={Routes.COMPANION_PRICING}          component={CompanionPricingScreen} />
      <Stack.Screen name={Routes.LANGUAGES_SELECTION}        component={LanguagesSelectionScreen} />
      <Stack.Screen name={Routes.PROFILE_PHOTO_UPLOAD}       component={ProfilePhotoUploadScreen} />
      <Stack.Screen name={Routes.GOVERNMENT_ID_TYPE}         component={GovernmentIDTypeScreen} />
      <Stack.Screen name={Routes.GOVERNMENT_ID_UPLOAD}       component={GovernmentIDUploadScreen} />
      <Stack.Screen name={Routes.SELFIE_CAPTURE}             component={SelfieCaptureScreen} />
      <Stack.Screen name={Routes.LIVENESS_DETECTION}         component={LivenessDetectionScreen} />
      <Stack.Screen name={Routes.ADDRESS_VERIFICATION}       component={AddressVerificationScreen} />
      <Stack.Screen name={Routes.PAN_TAX_DETAILS}            component={PANTaxDetailsScreen} />
      <Stack.Screen name={Routes.ADD_BANK_ACCOUNT}           component={AddBankAccountScreen} />
      <Stack.Screen name={Routes.BANK_ACCOUNT_VERIFICATION}  component={BankAccountVerificationScreen} />
      <Stack.Screen name={Routes.UPI_DETAILS}                component={UPIDetailsScreen} />

      {/* ── Phase 4C: Profile Setup & Draft (CPN-045 to CPN-050) ── */}
      <Stack.Screen name={Routes.PROFILE_SETUP_INTRO}          component={ProfileSetupIntroScreen} />
      <Stack.Screen name={Routes.PROFILE_COMPLETION_CHECKLIST} component={ProfileCompletionChecklistScreen} />
      <Stack.Screen name={Routes.APPLICATION_PROGRESS}          component={ApplicationProgressScreen} />
      <Stack.Screen name={Routes.APPLICATION_REVIEW_INFO}       component={ApplicationReviewInfoScreen} />
      <Stack.Screen name={Routes.SUBMIT_PROFILE_FOR_APPROVAL}   component={SubmitProfileForApprovalScreen} />
      <Stack.Screen name={Routes.APPLICATION_SAVED_DRAFT}       component={ApplicationSavedDraftScreen} />
    </Stack.Navigator>
  );
};

export default ApplicationNavigator;
