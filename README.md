# Bytebank Mobile

Aplicativo de gerenciamento financeiro integrado à nuvem para o Tech Challenge FIAP, desenvolvido com React Native, Expo e Firebase. As Fases 3 e 4 serão evoluídas neste mesmo projeto.

## Requisitos

- Node.js compatível com a versão Expo definida no `package.json`
- npm
- Expo Go para desenvolvimento inicial ou emulador/dispositivo com development build, conforme as dependências utilizadas

## Configuração do Firebase

1. Copie `.env.example` para `.env.local`.
2. Preencha as variáveis `EXPO_PUBLIC_FIREBASE_*` com a configuração do app web Firebase associado ao projeto.
3. No Firebase Console, habilite o provedor de e-mail/senha em Authentication. Habilite os demais serviços à medida que forem implementados; as regras do Firestore e Storage devem restringir os dados ao usuário autenticado.
4. Não coloque credenciais administrativas/service account no app. As variáveis `EXPO_PUBLIC_*` são incluídas no bundle do cliente; a API key de configuração Firebase não é um segredo e deve ter as restrições de API adequadas.

`.env.local` é ignorado pelo Git. Não o inclua no repositório. Para ambientes diferentes, use configurações e projetos Firebase próprios.

## Executar

```bash
npm install
npx expo start
```

Use os comandos apresentados pelo Expo para abrir o app em um emulador ou dispositivo. Para executar a versão web de desenvolvimento:

```bash
npm run web
```

## Comandos

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:watch
npm run test:coverage
```

Os testes unitários e de UI não inicializam nem acessam o Firebase. A integração com os emuladores será adicionada junto às regras e aos repositórios Firebase.

## Estrutura

- `src/app/`: rotas Expo Router.
- `src/shared/firebase/`: inicialização do Firebase Auth, Firestore e Storage.
- `src/features/auth/`: contrato, adaptador Firebase e telas de login, cadastro e recuperação.
- `src/shared/contexts/`: sessão global via Context API.
- `src/shared/firebase/`: inicialização do Firebase Auth, Firestore e Storage.
- `src/shared/theme/`: tokens visuais Bytebank.

O Firebase Auth usa persistência React Native com AsyncStorage. A tela autenticada está em construção; transações, regras de acesso e funcionalidades financeiras serão adicionadas por etapas conforme os planos das Fases 3 e 4.
