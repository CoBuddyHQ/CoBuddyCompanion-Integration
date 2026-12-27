declare const __dirname: string;
const fs = require('fs');
const path = require('path');

const SRC_ROOT = path.resolve(__dirname, '..');

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsx(full, out);
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

describe('Companion full-app Light/Dark/System theme coverage guard', () => {
  const screenFiles = walkTsx(path.join(SRC_ROOT, 'screens'));

  it('has zero hardcoded barStyle="light-content" across all Companion screens', () => {
    // Intentionally dark-maroon (#1A0505) emergency screens require light status bar icons in all themes.
    const ALWAYS_DARK_EMERGENCY_SCREENS = new Set([
      path.join('screens', 'safety', 'SOSScreen.tsx'),
      path.join('screens', 'safety', 'SOSConfirmationScreen.tsx'),
    ]);
    const offenders: string[] = [];
    for (const file of screenFiles) {
      const rel = path.relative(SRC_ROOT, file);
      if (ALWAYS_DARK_EMERGENCY_SCREENS.has(rel)) continue;
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes('barStyle="light-content"')) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('has zero static colors.* references in StyleSheet.create or screen bodies', () => {
    const offenders: string[] = [];
    for (const file of screenFiles) {
      const text = fs.readFileSync(file, 'utf8');
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Ignore comments
        if (/^\s*(\/\/|\*)/.test(line)) continue;
        if (/\bcolors\.[a-zA-Z]/.test(line)) {
          offenders.push(`${path.relative(SRC_ROOT, file)}:${i + 1}: ${line.trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps the 3 reported screenshot screens fully reactive (no dark navy hexes or static styles)', () => {
    for (const rel of [
      'screens/earnings/EarningsDashboardScreen.tsx',
      'screens/dashboard/HomeDashboardScreen.tsx',
      'screens/profile/CompanionProfileScreen.tsx',
    ]) {
      const text = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
      expect(text).toContain('useThemeColors()');
      expect(text).toContain('useThemedStyles(');
      expect(text).not.toMatch(/#07111F|#0D1B2E|#101B2D|#1E2D45|#0B1628/i);
      expect(text).not.toContain('barStyle="light-content"');
    }
  });

  it('keeps shared overlay components (ThemedAlertHost, ActionButton, StatusChip, EmptyState, LoadingState, AppScreen, NotificationBannerHost) reactive', () => {
    for (const rel of [
      'components/feedback/ThemedAlertHost.tsx',
      'components/actions/ActionButton.tsx',
      'components/feedback/StatusChip.tsx',
      'components/feedback/EmptyState.tsx',
      'components/feedback/LoadingState.tsx',
      'components/layout/AppScreen.tsx',
      'components/notifications/NotificationBannerHost.tsx',
      'components/security/AppLockGate.tsx',
      'components/call/ActiveCallBanner.tsx',
    ]) {
      const text = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf8');
      expect(text).toContain('useThemeColors()');
      expect(text).not.toMatch(/#07111F|#121B2E|#0D1B2E/i);
    }
  });

  it('guards OTP single-back, DigiLocker onGold contrast, and button fontWeight', () => {
    const otp = fs.readFileSync(path.join(SRC_ROOT, 'screens/auth/OTPVerificationScreen.tsx'), 'utf8');
    expect(otp).toContain('BackHandler.addEventListener');
    expect(otp).toContain('Keyboard.dismiss()');
    expect(otp).toContain('handleGoBack');
    expect(otp).not.toContain('rgba(16, 27, 45, 0.40)');

    const govId = fs.readFileSync(path.join(SRC_ROOT, 'screens/application/GovernmentIDTypeScreen.tsx'), 'utf8');
    expect(govId).not.toMatch(/modeTabTextActive:\s*\{[^}]*_tc\.rootBg/);
    expect(govId).not.toMatch(/loadingBtnText:[^}]*_tc\.rootBg/);
    expect(govId).toContain("variant={errorMessage ? 'gold-outline' : 'ghost'}");

    const typo = fs.readFileSync(path.join(SRC_ROOT, 'theme/typography.ts'), 'utf8');
    expect(typo).toMatch(/buttonLg:\s*\{[^}]*fontWeight:\s*'700'/);
    expect(typo).toMatch(/displayMd:\s*\{[^}]*fontWeight:\s*'600'/);
  });

  it('has zero foreground color: _tc.rootBg or color={_tc.rootBg} across screens/components/navigation', () => {
    const files = [
      ...walkTsx(path.join(SRC_ROOT, 'screens')),
      ...walkTsx(path.join(SRC_ROOT, 'components')),
      ...walkTsx(path.join(SRC_ROOT, 'navigation')),
    ];
    const offenders: string[] = [];
    const re = /(?<![A-Za-z0-9_])color(\s*:\s*|\=\{[^}]*?)_tc\.rootBg\b/;
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      if (re.test(text)) {
        offenders.push(path.relative(SRC_ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('wires SelfieCaptureScreen and LivenessDetectionScreen to in-app LiveSelfieCameraModal', () => {
    const selfie = fs.readFileSync(path.join(SRC_ROOT, 'screens/application/SelfieCaptureScreen.tsx'), 'utf8');
    const liveness = fs.readFileSync(path.join(SRC_ROOT, 'screens/application/LivenessDetectionScreen.tsx'), 'utf8');
    expect(selfie).toContain('LiveSelfieCameraModal');
    expect(liveness).toContain('LiveSelfieCameraModal');
    expect(selfie).not.toContain('captureFrontSelfie(');
    expect(liveness).not.toContain('captureFrontSelfie(');
  });
});
