/**
 * IncidentReportScreen (CPN-134)
 * File a safety incident report during or after a session.
 */
import React, {useState} from 'react';
import {View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, StatusBar, Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useNavigation, useRoute} from '@react-navigation/native';
import AppHeader from '../../components/layout/AppHeader';
import {colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import {fontFamily} from '../../theme/typography';
import {spacing} from '../../theme/spacing';
import {radius} from '../../theme/radius';
import {Routes} from '../../navigation/routes';
import {useSafetyStore} from '../../store/slices/safetyStore';
import { SafetyService } from '../../services/api/services';
import { pickMedia } from '../../utils/mediaPicker';
import { useTranslation } from "react-i18next";
import { useAdminConfig } from "../../config/adminValues";
import { MasterDataService } from "../../services/api/services/masterData.service";



const WHEN_OPTS = ['During session', 'After session'];

export function IncidentReportScreen(): React.JSX.Element {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const s = useThemedStyles(_create_s);
    const { t } = useTranslation();
    const admin = useAdminConfig();
    React.useEffect(() => {
      MasterDataService.fetchMasterData(true).catch(() => {});
    }, []);
   
  const navigation = useNavigation<any>();
   
  const route = useRoute<any>();
  const prefillSession: string = route.params?.sessionId ?? '';

  const [incidentType, setIncidentType] = useState('');
  const [sessionId,    setSessionId]    = useState(prefillSession);
  const [description,  setDescription]  = useState('');
  const [when,         setWhen]         = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<any[]>([]);

  const handleAddEvidence = async () => {
    Alert.alert(
      t('safety.add_evidence'),
      t('alerts.choose_how_you_want_to_upload'),
      [
        {
          text: t('alerts.camera'),
          onPress: async () => {
            const result = await pickMedia('camera', { mediaType: 'photo' });
            if (result) setEvidenceFiles(prev => [...prev, result]);
          },
        },
        {
          text: t('alerts.gallery'),
          onPress: async () => {
            const result = await pickMedia('gallery', { mediaType: 'photo' });
            if (result) setEvidenceFiles(prev => [...prev, result]);
          },
        },
        { text: t('common.cancel'), style: 'cancel' }
      ]
    );
  };

  const fileIncident = useSafetyStore(s => s.fileIncident);

  const canSubmit = incidentType.length > 0 && description.trim().length > 10;

  const handleSubmit = async () => {
    if (!canSubmit) {return;}
    try {
      const reportId = await fileIncident(sessionId.trim() || null, incidentType, description.trim());
      let evidenceWarning: string | null = null;
      if (reportId && evidenceFiles.length > 0) {
        const formData = new FormData();
        evidenceFiles.forEach((file) => {
          formData.append('evidence', {
            uri: file.uri,
            type: file.type || 'image/jpeg',
            name: file.name || `evidence_${Date.now()}.jpg`,
          } as any);
        });
        try {
          await SafetyService.addIncidentEvidence(reportId, formData);
        } catch (evidenceError: any) {
          evidenceWarning = evidenceError?.message || 'Evidence photos could not be uploaded.';
        }
      }
      if (evidenceWarning) {
        Alert.alert(
          'Report Submitted Without Evidence',
          `Your incident report was saved, but the attached photos failed to upload: ${evidenceWarning}`,
          [{ text: 'OK', onPress: () => navigation.navigate(Routes.INCIDENT_SUBMITTED, { type: 'incident' }) }],
        );
        return;
      }
      navigation.navigate(Routes.INCIDENT_SUBMITTED, {type: 'incident'});
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      <AppHeader title={t('safety.incident_report')} showBack
        onBackPress={() => navigation.canGoBack() ? navigation.goBack() : undefined} />

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <Text style={s.subtitle}> {t('safety.report_a_safety_concern_during_or_after_a_session')} </Text>

        {/* Incident type grid */}
        <Text style={s.sectionLabel}> {t('safety.incident_type')} </Text>
        <View style={s.typeGrid}>
          {admin.incidentTypes.map(item => (
            <TouchableOpacity accessibilityRole="button" key={item.code}
              style={[s.typeCard, incidentType === item.code && s.typeCardActive]}
              onPress={() => setIncidentType(item.code)} activeOpacity={0.75}>
              <Icon name={((item as any).icon ?? "warning") as any} size={22}
                color={incidentType === item.code ? _tc.gold : _tc.textMuted} />
              <Text style={[s.typeLabel, incidentType === item.code && s.typeLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Session ID */}
        <Text style={s.sectionLabel}> {t('safety.related_session_id_optional')} </Text>
        <TextInput style={s.input} value={sessionId} onChangeText={setSessionId}
          placeholder={t('safety.e_g_ses_001')} placeholderTextColor={_tc.textMuted}
          selectionColor={_tc.gold} returnKeyType="next" />

        {/* Description */}
        <Text style={s.sectionLabel}> {t('safety.what_happened')} </Text>
        <View style={s.descWrap}>
          <TextInput style={s.descInput} value={description}
            onChangeText={t => setDescription(t.slice(0, 1000))}
            placeholder={t('safety.describe_the_incident_in_detail')}
            placeholderTextColor={_tc.textMuted}
            multiline selectionColor={_tc.gold} textAlignVertical="top" />
          <Text style={s.charCount}>{description.length}/1000</Text>
        </View>

        {/* When */}
        <Text style={s.sectionLabel}> {t('safety.when_did_it_happen')} </Text>
        <View style={s.whenRow}>
          {WHEN_OPTS.map(w => (
            <TouchableOpacity accessibilityRole="button" key={w}
              style={[s.whenPill, when === w && s.whenPillActive]}
              onPress={() => setWhen(w)} activeOpacity={0.75}>
              <Text style={[s.whenText, when === w && s.whenTextActive]}>{w}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Attach evidence */}
        <TouchableOpacity accessibilityRole="button" style={s.attachRow}
          onPress={handleAddEvidence}
          activeOpacity={0.75}>
          <Icon name="attach-file" size={18} color={_tc.gold} />
          <Text style={s.attachText}> {t('safety.attach_evidence')} {evidenceFiles.length > 0 ? `(${evidenceFiles.length})` : ''} </Text>
          <Icon name="chevron-right" size={18} color={_tc.textMuted} />
        </TouchableOpacity>

        <View style={{height: 80}} />
      </ScrollView>

      <View style={s.bar}>
        <TouchableOpacity accessibilityRole="button"
          style={[s.btnSubmit, !canSubmit && s.btnDisabled]}
          onPress={handleSubmit} disabled={!canSubmit} activeOpacity={0.85}>
          <Icon name="flag" size={18} color="#fff" style={{marginRight: 8}} />
          <Text style={s.btnSubmitText}> {t('safety.submit_report')} </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
export default IncidentReportScreen;

const _create_s = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: {flex: 1, backgroundColor: _tc.rootBg},
          scroll: {flex: 1},
          content: {paddingHorizontal: spacing.lg, paddingTop: spacing.md},
          subtitle: {fontFamily: fontFamily.interRegular, fontSize: 13, color: _tc.textSecondary,
            lineHeight: 19, marginBottom: spacing.lg},
          sectionLabel: {fontFamily: fontFamily.interBold, fontSize: 11, color: _tc.textMuted,
            textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm},
          typeGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg},
          typeCard: {width: '47%', alignItems: 'center', gap: 8, paddingVertical: spacing.md,
            backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1.5, borderColor: _tc.hairline},
          typeCardActive: {borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.08)'},
          typeLabel: {fontFamily: fontFamily.interSemiBold, fontSize: 12, color: _tc.textMuted, textAlign: 'center'},
          typeLabelActive: {color: _tc.gold},
          input: {backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1.5, borderColor: _tc.hairline,
            paddingHorizontal: spacing.md, height: 50,
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary, marginBottom: spacing.lg},
          descWrap: {backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1.5, borderColor: _tc.hairline, marginBottom: spacing.lg, overflow: 'hidden'},
          descInput: {padding: spacing.md, minHeight: 150,
            fontFamily: fontFamily.interRegular, fontSize: 14, color: _tc.textPrimary},
          charCount: {fontFamily: fontFamily.interRegular, fontSize: 11, color: _tc.textMuted,
            textAlign: 'right', paddingHorizontal: spacing.md, paddingBottom: spacing.sm},
          whenRow: {flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg},
          whenPill: {flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.full,
            borderWidth: 1.5, borderColor: _tc.border, backgroundColor: _tc.cardSurface},
          whenPillActive: {borderColor: _tc.gold, backgroundColor: 'rgba(214,168,79,0.10)'},
          whenText: {fontFamily: fontFamily.interSemiBold, fontSize: 13, color: _tc.textMuted},
          whenTextActive: {color: _tc.gold},
          attachRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
            backgroundColor: _tc.cardSurface, borderRadius: radius.lg,
            borderWidth: 1, borderColor: 'rgba(214,168,79,0.20)', padding: spacing.md},
          attachText: {fontFamily: fontFamily.interSemiBold, fontSize: 14, color: _tc.gold, flex: 1},
          bar: {paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.xl,
            borderTopWidth: 1, borderTopColor: _tc.hairline},
          btnSubmit: {height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            borderRadius: radius.md, backgroundColor: '#C0392B'},
          btnDisabled: {opacity: 0.45},
          btnSubmitText: {fontFamily: fontFamily.interBold, fontSize: 15, color: '#fff'},
        });
