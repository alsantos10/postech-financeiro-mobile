import { render, screen } from '@testing-library/react-native';

import { AuthFormError } from './AuthFormField';

describe('AuthFormError', () => {
  it('does not render when there is no error message', async () => {
    await render(<AuthFormError message={null} />);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders the message with alert semantics', async () => {
    await render(<AuthFormError message="E-mail ou senha inválidos." />);

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('E-mail ou senha inválidos.')).toBeTruthy();
  });
});
