export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'E-mail ou senha inválidos.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com este e-mail.';
    case 'auth/weak-password':
      return 'A senha é muito fraca. Escolha uma senha mais segura.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    case 'auth/network-request-failed':
      return 'Não foi possível conectar. Verifique sua internet e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'Este método de autenticação ainda não está habilitado no Firebase.';
    case 'auth/secure-storage-unavailable':
      return 'Não foi possível acessar o armazenamento seguro da sessão. Reinicie o aplicativo.';
    default:
      return 'Não foi possível concluir a operação. Tente novamente.';
  }
}
