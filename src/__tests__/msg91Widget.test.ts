import {
  sendWidgetOtp, resendWidgetOtp, verifyWidgetOtp, usesMsg91Widget, type OtpWidgetSdk,
} from '../services/api/services/msg91-widget';

jest.mock('@msg91comm/sendotp-react-native', () => ({
  OTPWidget: {
    initializeWidget: jest.fn().mockResolvedValue(undefined),
    sendOTP: jest.fn(),
    retryOTP: jest.fn(),
    verifyOTP: jest.fn(),
  },
}));
jest.mock('../config/env', () => ({
  ENV: {
    APP_ENV: 'staging',
    MSG91_WIDGET_ENABLED: true,
    MSG91_WIDGET_ID: 'test-widget',
    MSG91_WIDGET_TOKEN_AUTH: 'test-widget-token',
  },
}));

const {OTPWidget} = require('@msg91comm/sendotp-react-native') as {OTPWidget: OtpWidgetSdk};

const phone = '+12025550123';
const first = '000102030405060708091011';
const second = '101102030405060708091011';
const code = '592741';

it('normalizes the phone, resends by SMS, then returns only the provider token', async () => {
  expect(usesMsg91Widget()).toBe(true);
  jest.mocked(OTPWidget.sendOTP).mockResolvedValue({type: 'success', message: first});
  jest.mocked(OTPWidget.retryOTP).mockResolvedValue({type: 'success', message: second});
  jest.mocked(OTPWidget.verifyOTP).mockResolvedValue({type: 'success', message: 'widget-result-token'});

  await sendWidgetOtp(phone);
  expect(OTPWidget.sendOTP).toHaveBeenCalledWith({identifier: '12025550123'});
  await resendWidgetOtp(phone);
  expect(OTPWidget.retryOTP).toHaveBeenCalledWith({reqId: first, retryChannel: 11});
  await expect(verifyWidgetOtp(phone, code)).resolves.toBe('widget-result-token');
  expect(OTPWidget.verifyOTP).toHaveBeenCalledWith({reqId: second, otp: code});
  await expect(verifyWidgetOtp(phone, code)).rejects.toThrow('expired');
});

it('rejects expired codes and does not accept an invisible login result', async () => {
  jest.mocked(OTPWidget.sendOTP).mockResolvedValue({type: 'success', message: first});
  await sendWidgetOtp(phone);
  jest.mocked(OTPWidget.verifyOTP).mockResolvedValue({type: 'error', message: 'OTP expired'});
  await expect(verifyWidgetOtp(phone, code)).rejects.toThrow('expired');

  jest.mocked(OTPWidget.sendOTP).mockResolvedValue({
    type: 'success', message: 'not-an-otp-challenge', invisibleVerified: true,
  });
  await expect(sendWidgetOtp(phone)).rejects.toThrow('Unable to send');

  jest.mocked(OTPWidget.sendOTP).mockResolvedValue({
    type: 'error', message: 'Blocked country code',
  });
  await expect(sendWidgetOtp(phone)).rejects.toThrow('Blocked country code');
});
