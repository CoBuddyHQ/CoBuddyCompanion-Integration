import {
  clearTransientBankVerification,
  getTransientBankVerification,
  setTransientBankVerification,
} from '../utils/transientBankVerification';

describe('transientBankVerification memory holder', () => {
  afterEach(() => {
    clearTransientBankVerification();
  });

  it('stores transiently in memory and clears completely after use', () => {
    expect(getTransientBankVerification()).toBeNull();
    setTransientBankVerification({
      bankAccount: '026291800001191',
      ifsc: 'YESB0000262',
      name: 'John Doe',
    });
    expect(getTransientBankVerification()).toEqual({
      bankAccount: '026291800001191',
      ifsc: 'YESB0000262',
      name: 'John Doe',
    });
    clearTransientBankVerification();
    expect(getTransientBankVerification()).toBeNull();
  });
});
