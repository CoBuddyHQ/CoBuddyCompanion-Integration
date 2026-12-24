import { useTranslation } from 'react-i18next';
import { useAdminConfig } from '../../config/adminValues';
import { MasterDataService } from '../../services/api/services/masterData.service';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  TextInput } from
'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';

import AppHeader from '../../components/layout/AppHeader';
import { useRequestStore, FilterState, DEFAULT_FILTER } from '../../store/slices/requestStore';
import { colors, useThemeColors, useThemedStyles, type ThemeColors } from '../../theme/colors';
import { fontFamily } from '../../theme/typography';

export function BookingRequestsFilterScreen() {
    const { colors: _tc, isDark: _isDark } = useThemeColors();
    const styles = useThemedStyles(_create_styles);const { t } = useTranslation();
  const navigation = useNavigation();
  const admin = useAdminConfig();
  React.useEffect(() => {
    MasterDataService.fetchMasterData(true).catch(() => {});
  }, []);
  const EXPERIENCE_CATEGORIES = Object.entries(admin.categoryDetails).map(([id, details]) => ({
    id,
    label: details.label,
    icon: details.icon,
  }));

  const { storeFilter, setStoreFilter, resetStoreFilter } = useRequestStore(
    useShallow((s) => ({
      storeFilter: s.activeFilter,
      setStoreFilter: s.setFilter,
      resetStoreFilter: s.resetFilter
    }))
  );

  const [localFilter, setLocalFilter] = useState<FilterState>(storeFilter || DEFAULT_FILTER);

  const handleReset = () => {
    setLocalFilter(DEFAULT_FILTER);
    resetStoreFilter();
    navigation.goBack();
  };

  const handleApply = () => {
    setStoreFilter(localFilter);
    navigation.goBack();
  };

  const toggleCategory = (catId: string) => {
    setLocalFilter((prev) => {
      if (prev.categories.includes(catId)) {
        return { ...prev, categories: prev.categories.filter((c) => c !== catId) };
      }
      return { ...prev, categories: [...prev.categories, catId] };
    });
  };

  // Count active filters
  let activeCount = 0;
  if (localFilter.status !== 'all') activeCount++;
  if (localFilter.minEarning > 0) activeCount++;
  if (localFilter.categories.length > 0) activeCount += localFilter.categories.length;
  if (localFilter.sortBy !== 'newest') activeCount++;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar barStyle={_isDark ? 'light-content' : 'dark-content'} backgroundColor={_tc.rootBg} />
      
      <AppHeader
        title={t("application.filter_requests")}
        showBack={true}
        rightText={t("application.reset")}
        onRightTextPress={handleReset} />
      

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
        
        {/* ── SORT BY SECTION ── */}
        <Text style={styles.sectionLabel}>{t("application.sort_by")}</Text>
        <View style={styles.radioGroup}>
          {(['newest', 'expiring_soon', 'highest_earning'] as const).map((sortType) => {
            const isSelected = localFilter.sortBy === sortType;
            let label = '';
            let iconName = '';

            if (sortType === 'newest') {
              label = 'Newest First';
              iconName = 'sort';
            } else if (sortType === 'expiring_soon') {
              label = 'Expiring Soon';
              iconName = 'timer';
            } else {
              label = 'Highest Earning';
              iconName = 'attach-money';
            }

            return (
              <TouchableOpacity accessibilityRole="button"
                key={sortType}
                style={styles.radioRow}
                onPress={() => setLocalFilter((p) => ({ ...p, sortBy: sortType }))}
                activeOpacity={0.7}>
                
                <View style={styles.radioLeft}>
                  <Icon name={iconName} size={20} color={_tc.textMuted} />
                  <Text style={[styles.radioLabel, isSelected && styles.radioLabelSelected]}>
                    {label}
                  </Text>
                </View>
                <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                  {isSelected && <Icon name="check" size={14} color={_tc.onGold} />}
                </View>
              </TouchableOpacity>);

          })}
        </View>

        {/* ── STATUS SECTION ── */}
        <Text style={styles.sectionLabel}>{t("application.request_status")}</Text>
        <View style={styles.radioGroup}>
          {(['all', 'pending', 'counter_proposed', 'expired'] as const).map((status) => {
            const isSelected = localFilter.status === status;
            let label = '';
            let iconName = '';

            if (status === 'all') {
              label = 'All Requests';
              iconName = 'all-inbox';
            } else if (status === 'pending') {
              label = 'Pending';
              iconName = 'schedule';
            } else if (status === 'counter_proposed') {
              label = 'Countered';
              iconName = 'compare-arrows';
            } else {
              label = 'Expired';
              iconName = 'event-busy';
            }

            return (
              <TouchableOpacity accessibilityRole="button"
                key={status}
                style={styles.radioRow}
                onPress={() => setLocalFilter((p) => ({ ...p, status }))}
                activeOpacity={0.7}>
                
                <View style={styles.radioLeft}>
                  <Icon name={iconName} size={20} color={_tc.textMuted} />
                  <Text style={[styles.radioLabel, isSelected && styles.radioLabelSelected]}>
                    {label}
                  </Text>
                </View>
                <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                  {isSelected && <Icon name="check" size={14} color={_tc.onGold} />}
                </View>
              </TouchableOpacity>);

          })}
        </View>

        {/* ── EXPERIENCE TYPE SECTION ── */}
        <Text style={styles.sectionLabel}>{t("application.experience_type")}</Text>
        <View style={styles.grid}>
          {EXPERIENCE_CATEGORIES.map((cat) => {
            const isSelected = localFilter.categories.includes(cat.id);
            return (
              <TouchableOpacity accessibilityRole="button"
                key={cat.id}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => toggleCategory(cat.id)}
                activeOpacity={0.7}>
                
                <Icon
                  name={cat.icon}
                  size={24}
                  color={isSelected ? _tc.gold : _tc.textMuted} />
                
                <Text style={[styles.cardText, isSelected && styles.cardTextSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>);

          })}
        </View>

        {/* ── MINIMUM EARNING SECTION ── */}
        <Text style={styles.sectionLabel}>{t("application.minimum_earning")}</Text>
        
        {/* Part A: Manual Input */}
        <View style={styles.earningInputContainer}>
          <Text style={styles.earningPrefix}>{t("content.requests.BookingRequestsFilterScreen.text")}</Text>
          <TextInput
            style={styles.earningInput}
            keyboardType="numeric"
            placeholder={t("application.enter_amount")}
            placeholderTextColor={_tc.textMuted}
            value={localFilter.minEarning ? localFilter.minEarning.toString() : ''}
            onChangeText={(text) => {
              const num = parseInt(text.replace(/[^0-9]/g, ''), 10);
              setLocalFilter((p) => ({ ...p, minEarning: isNaN(num) ? 0 : num }));
            }} />
          
        </View>

        {/* Part B: Quick Select Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.earningQuickBar}>
          
          {[0, 500, 1000, 2000, 5000].map((val) => {
            const isSelected = localFilter.minEarning === val;
            const label = val === 0 ? t("content.requests.BookingRequestsFilterScreen.any") : `₹${val.toLocaleString('en-IN')}`;

            return (
              <TouchableOpacity accessibilityRole="button"
                key={val}
                style={[styles.earningPill, isSelected && styles.earningPillSelected]}
                onPress={() => setLocalFilter((p) => ({ ...p, minEarning: val }))}
                activeOpacity={0.7}>
                
                <Text style={[styles.earningPillText, isSelected && styles.earningPillTextSelected]}>
                  {label}
                </Text>
              </TouchableOpacity>);

          })}
        </ScrollView>

      </ScrollView>

      {/* ── FIXED BOTTOM BUTTON ── */}
      <View style={styles.bottomBar}>
        <TouchableOpacity accessibilityRole="button" style={styles.applyBtn} onPress={handleApply} activeOpacity={0.85}>
          <Text style={styles.applyBtnText}>
            {activeCount > 0 ? `Apply Filters (${activeCount} active)` : t("content.requests.BookingRequestsFilterScreen.apply_filters")}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>);

}

const _create_styles = (_tc: ThemeColors, _isDark: boolean) => StyleSheet.create({
          root: {
            flex: 1,
            backgroundColor: _tc.rootBg
          },
          scrollContent: {
            paddingHorizontal: 20,
            paddingBottom: 24
          },
          sectionLabel: {
            fontFamily: fontFamily.interBold,
            fontSize: 11,
            color: _tc.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 1.2,
            marginTop: 28,
            marginBottom: 12
          },
          radioGroup: {
            marginBottom: 8
          },
          radioRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: _tc.hairline
          },
          radioLeft: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12
          },
          radioLabel: {
            fontFamily: fontFamily.interMedium,
            fontSize: 15,
            color: _tc.textPrimary
          },
          radioLabelSelected: {
            color: _tc.gold,
            fontFamily: fontFamily.interSemiBold
          },
          radioCircle: {
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 2,
            borderColor: _tc.textMuted,
            alignItems: 'center',
            justifyContent: 'center'
          },
          radioCircleSelected: {
            borderColor: _tc.gold,
            backgroundColor: _tc.gold
          },
          grid: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12
          },
          card: {
            width: '48%',
            backgroundColor: _tc.elevatedSurface || '#1A1A1A', // fallback if elevatedSurface missing
            borderRadius: 12,
            borderWidth: 1,
            borderColor: 'transparent',
            padding: 16,
            alignItems: 'center',
            gap: 8
          },
          cardSelected: {
            backgroundColor: 'rgba(214,168,79,0.08)',
            borderColor: _tc.gold
          },
          cardText: {
            fontFamily: fontFamily.interMedium,
            fontSize: 14,
            color: _tc.textPrimary
          },
          cardTextSelected: {
            fontFamily: fontFamily.interBold,
            color: _tc.gold
          },
          earningInputContainer: {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: _tc.subtleTint,
            borderWidth: 1,
            borderColor: 'rgba(214,168,79,0.3)',
            borderRadius: 12,
            paddingHorizontal: 16,
            height: 64,
            marginBottom: 16
          },
          earningPrefix: {
            fontFamily: fontFamily.interBold,
            fontSize: 24,
            color: _tc.gold,
            marginRight: 8
          },
          earningInput: {
            flex: 1,
            fontFamily: fontFamily.interBold,
            fontSize: 24,
            color: _tc.gold
          },
          earningQuickBar: {
            paddingRight: 20,
            gap: 8
          },
          earningPill: {
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 8,
            backgroundColor: _tc.subtleTint
          },
          earningPillSelected: {
            backgroundColor: 'rgba(214,168,79,0.15)',
            borderWidth: 1,
            borderColor: _tc.gold
          },
          earningPillText: {
            fontFamily: fontFamily.interMedium,
            fontSize: 14,
            color: _tc.textMuted
          },
          earningPillTextSelected: {
            fontFamily: fontFamily.interBold,
            color: _tc.gold
          },
          bottomBar: {
            backgroundColor: _tc.rootBg,
            borderTopWidth: 1,
            borderTopColor: _tc.hairline,
            paddingHorizontal: 20,
            paddingVertical: 16
          },
          applyBtn: {
            height: 52,
            borderRadius: 12,
            backgroundColor: _tc.gold,
            alignItems: 'center',
            justifyContent: 'center'
          },
          applyBtnText: {
            fontFamily: fontFamily.interBold,
            fontSize: 16,
            color: _tc.onGold
          }
        });