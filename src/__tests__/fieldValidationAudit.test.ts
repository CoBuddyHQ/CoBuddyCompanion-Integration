import {
  validateAddressLine,
  validateBankAccount,
  validateDateOfBirth,
  validateDisplayName,
  validateGST,
  validateIFSC,
  validateLegalName,
  validatePAN,
  validatePhone,
  validatePIN,
  validatePINMatch,
  validateUPI,
} from '../utils/validators';

describe('Companion validators audit', () => {
  it('accepts Cashfree 6-40 alphanumeric bank accounts including leading zeros', () => {
    expect(validateBankAccount('026291800001191')).toBeNull();
    expect(validateBankAccount('AB1234')).toBeNull();
    expect(validateBankAccount('1'.repeat(40))).toBeNull();
    expect(validateBankAccount('12345')).not.toBeNull();
    expect(validateIFSC('YESB0000262')).toBeNull();
    expect(validateIFSC('YESB1000262')).not.toBeNull();
  });

  it('fixes UPI regex character-range bug and rejects double-@ garbage', () => {
    expect(validateUPI('user.name_1@okaxis')).toBeNull();
    expect(validateUPI('ab@upi')).toBeNull();
    expect(validateUPI('foo@bar@upi')).not.toBeNull();
    expect(validateUPI('bad\\[@upi')).not.toBeNull();
  });

  it('validates GSTIN state code and cross-field PAN match', () => {
    expect(validatePAN('abcde1234f')).toBeNull();
    expect(validateGST('22ABCDE1234F1Z5', 'ABCDE1234F')).toBeNull();
    expect(validateGST('22ZZZZZ9999Z1Z5', 'ABCDE1234F')).toMatch(/match your entered PAN/i);
    expect(validateGST('00ABCDE1234F1Z5', 'ABCDE1234F')).toMatch(/state code/i);
  });

  it('supports Unicode names, mononyms, and realistic addresses', () => {
    expect(validateLegalName('आर्यन')).toBeNull();
    expect(validateLegalName('R. K. Sharma')).toBeNull();
    expect(validateDisplayName('Priya Sharma')).toBeNull();
    expect(validateAddressLine("St. John's Road, R&D Colony (East)")).toBeNull();
  });

  it('rejects invalid NaN dates, minors, and weak sequential/repeated PINs', () => {
    expect(validateDateOfBirth(new Date('invalid'))).not.toBeNull();
    expect(validateDateOfBirth(new Date('2015-01-01'))).not.toBeNull();
    expect(validateDateOfBirth(new Date('1940-01-01'))).toBeNull();
    expect(validatePIN('0123')).not.toBeNull();
    expect(validatePIN('9876')).not.toBeNull();
    expect(validatePIN('1111')).not.toBeNull();
    expect(validatePIN('4829')).toBeNull();
    expect(validatePINMatch('4829', ' 4829 ')).toBeNull();
    expect(validatePhone('+91 98765 43210')).toBeNull();
    expect(validatePhone('00919876543210')).toBeNull();
  });
});
