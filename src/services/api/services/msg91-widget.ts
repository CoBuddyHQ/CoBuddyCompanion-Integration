import {ENV} from '../../../config/env';

type WidgetResult = { type?: string; message?: string; invisibleVerified?: boolean; };
// The package ships raw TS; keep the typed boundary to the methods we use.
export interface OtpWidgetSdk {
  initializeWidget(widgetId: string, tokenAuth: string): Promise<void>;
  sendOTP(input: {identifier: string}): Promise<WidgetResult | undefined>;
  retryOTP(input: {reqId: string; retryChannel: number}): Promise<WidgetResult | undefined>;
  verifyOTP(input: {reqId: string; otp: string}): Promise<WidgetResult | undefined>;
}

const EXPIRED = 'Your verification code has expired. Request a new code.';
let active: {phone: string; requestId: string} | undefined;
let initialization: Promise<OtpWidgetSdk> | undefined;

export const usesMsg91Widget = () =>
  ENV.MSG91_WIDGET_ENABLED && ['development', 'staging', 'production'].includes(ENV.APP_ENV);

function getWidget(): Promise<OtpWidgetSdk> {
  if (!ENV.MSG91_WIDGET_ID || !ENV.MSG91_WIDGET_TOKEN_AUTH) {
    return Promise.reject(new Error('SMS verification is not configured for this build.'));
  }
  initialization ??= (async () => {
    // Load the native SDK only when the staging feature is used.
    const {OTPWidget} = require('@msg91comm/sendotp-react-native') as {
      OTPWidget: OtpWidgetSdk;
    };
    await OTPWidget.initializeWidget(ENV.MSG91_WIDGET_ID, ENV.MSG91_WIDGET_TOKEN_AUTH);
    return OTPWidget;
  })().catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

function expired(result: WidgetResult | undefined) {
  return /expired|request id.*invalid|invalid.*request id/i.test(result?.message ?? '');
}

export async function sendWidgetOtp(phone: string) {
  const sdk = await getWidget();
  active = undefined;
  let sdkError = '';
  const result: WidgetResult | undefined = await sdk.sendOTP({
    identifier: phone.replace(/^\+/, ''),
  }).catch((err: unknown) => {
    sdkError = err instanceof Error ? err.message.trim() : '';
    return undefined;
  });
  // This flow requires a visible SMS code. Do not accept a silent verification result.
  if (result?.type !== 'success' || result.invisibleVerified || !result.message) {
    const safeProviderMsg =
      !result?.invisibleVerified && typeof result?.message === 'string' && result.message.trim()
        ? result.message.trim()
        : !result?.invisibleVerified && sdkError
          ? sdkError
          : 'Unable to send a verification SMS. Please try again.';
    throw new Error(safeProviderMsg);
  }
  active = {phone, requestId: result.message};
}

export async function resendWidgetOtp(phone: string) {
  const challenge = active;
  if (!challenge || challenge.phone !== phone) {
    return sendWidgetOtp(phone);
  }
  const sdk = await getWidget();
  const result: WidgetResult | undefined = await sdk.retryOTP({
    reqId: challenge.requestId,
    retryChannel: 11,
  }).catch(() => undefined);
  if (expired(result)) {
    return sendWidgetOtp(phone);
  }
  if (result?.type !== 'success') {
    throw new Error('Unable to resend verification code. Please try again later.');
  }
  // The retry endpoint may return a replacement request id.
  if (result.message && /^[a-f0-9]{24,}$/i.test(result.message)) {
    active = {phone, requestId: result.message};
  }
}

export async function verifyWidgetOtp(phone: string, otp: string): Promise<string> {
  const challenge = active;
  if (!challenge || challenge.phone !== phone) {
    throw new Error(EXPIRED);
  }
  const sdk = await getWidget();
  const result: WidgetResult | undefined = await sdk.verifyOTP({
    reqId: challenge.requestId,
    otp,
  }).catch(() => undefined);
  if (expired(result)) {
    active = undefined;
    throw new Error(EXPIRED);
  }
  if (result?.type !== 'success' || !result.message) {
    throw new Error(result ? 'Invalid OTP' : 'Unable to verify the code. Please try again.');
  }
  active = undefined;
  return result.message;
}
