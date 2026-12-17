import { getAuthErrorMessage } from './getAuthErrorMessage';

describe('getAuthErrorMessage', () => {
  it('maps invalid credentials to a safe user-facing message', () => {
    expect(getAuthErrorMessage({ code: 'auth/invalid-credential' })).toBe(
      'E-mail ou senha inválidos.',
    );
  });

  it('maps a weak password to an actionable message', () => {
    expect(getAuthErrorMessage({ code: 'auth/weak-password' })).toBe(
      'A senha é muito fraca. Escolha uma senha mais segura.',
    );
  });

  it('uses a generic message for unknown and non-object errors', () => {
    const genericMessage = 'Não foi possível concluir a operação. Tente novamente.';

    expect(getAuthErrorMessage({ code: 'auth/unrecognized-error' })).toBe(genericMessage);
    expect(getAuthErrorMessage(null)).toBe(genericMessage);
  });
});
