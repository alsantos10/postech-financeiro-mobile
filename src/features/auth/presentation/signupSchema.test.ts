import { signupSchema } from './signupSchema';

const signupValues = (password: string) => ({
  name: 'Test User',
  email: 'test@example.com',
  password,
  confirmPassword: password,
});

describe('signupSchema password policy', () => {
  it('accepts a password at the 8-character minimum with all required classes', () => {
    expect(signupSchema.safeParse(signupValues('S3nh@Xy7')).success).toBe(true);
  });

  it('accepts a long password with all required character classes', () => {
    expect(signupSchema.safeParse(signupValues('SenhaSegura2026!')).success).toBe(true);
  });

  it.each([
    ['short', 'Senha1!'],
    ['without lowercase', 'SENHAFORTE2026!'],
    ['without uppercase', 'senhaforte2026!'],
    ['without a number', 'SenhaForteabc!'],
    ['without a symbol', 'SenhaForte2026'],
  ])('rejects a password that is %s', (_reason, password) => {
    expect(signupSchema.safeParse(signupValues(password)).success).toBe(false);
  });
});
