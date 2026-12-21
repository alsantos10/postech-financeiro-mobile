# Bytebank Mobile

Aplicativo de gerenciamento financeiro desenvolvido com React Native, Expo e Firebase para o Tech Challenge FIAP. As Fases 3 e 4 evoluem no mesmo projeto mobile.

## Requisitos

- Node.js aceito pelo Expo SDK 58: `^22.13.0`, `^24.3.0`, `^26.0.0` ou `>=27.0.0`.
- npm.
- Android Studio/emulador Android ou dispositivo com Expo Go. Para iOS, macOS e simulador/dispositivo compatível.

## Funcionalidades atuais

- Autenticação Firebase por e-mail e senha, cadastro, recuperação de senha e sessão persistida com AsyncStorage.
- Home com saldo consolidado, opção para ocultar o valor, até cinco transações recentes agrupadas por mês e atualização manual.
- Extrato completo com filtros por tipo, subtipo, operação, categoria e período, paginação por cursor, atualização manual e horário da última atualização.
- Criação, edição e exclusão de movimentações com direção derivada da operação, categorias fixas e valores em centavos; as datas aceitas abrangem hoje e os últimos 12 meses.
- Recibos opcionais no formulário de transação: câmera, galeria ou PDF, limitados a 10 MB; recibos existentes podem ser abertos, substituídos ou removidos.
- Área Estatísticas com gráficos de transferências por meio, investimentos por modalidade/operação, saídas por categoria e evolução mensal de entradas e saídas. Cada visão oferece períodos de 1, 3, 6 ou 12 meses e extrato paginado pertinente. Depósitos podem ser isolados pelo filtro de tipo em Transações; não há gráfico exclusivo para eles, e o gráfico mensal agrega todas as entradas.
- Investimentos com volume movimentado total, distribuição por modalidade e evolução líquida acumulada mensal, separados em aplicações, resgates e rendimentos.
- Perfil para consulta do nome e e-mail da conta autenticada.
- Saldo e transações recentes são atualizados após alterações.

## Arquitetura e estado

As features seguem camadas de domínio, aplicação, infraestrutura e apresentação onde aplicável. A composição em `src/app/_layout.tsx` conecta os casos de uso aos adaptadores Firebase; telas e contextos de apresentação consomem as operações injetadas, sem importar o repositório concreto. O app usa o Firebase de desenvolvimento em execução; mocks e fakes ficam restritos aos testes, sem modo mock selecionável no aplicativo.

- `src/features/auth/`: domínio, adaptador Firebase e apresentação de autenticação.
- `src/features/transactions/`: domínio, casos de uso, análise paginada, repositório Firestore e apresentação de transações/estatísticas.
- `src/shared/contexts/`: sessão, saldo, transações recentes e operações de transação.
- `src/shared/firebase/`: configuração e inicialização do Firebase.
- `src/app/`: rotas Expo Router.
- `src/app-tests/`: testes de apresentação fora da árvore de rotas do Expo Router.

A camada de repositório de transações usa cache em memória por usuário, com validade de 30 segundos. Leituras com falha não são cacheadas; alterações bem-sucedidas invalidam os dados e logout limpa o cache daquele usuário. Na Home, os controles de atualização junto ao saldo e às transações recentes chamam a mesma rotina, que atualiza ambos os conjuntos ignorando o cache. Home, extrato, Estatísticas e Investimentos exibem o horário da última atualização; o cache não oferece persistência offline. As demais etapas de reatividade, performance e segurança da Fase 4 ainda estão em andamento. Cartões e Configurações ficam fora do escopo desta entrega e podem ser reavaliados depois: no web, Cartões exibe exemplos sem ações integradas, e Configurações contém apenas texto informativo.

Enquanto a Home está em foco e o app está em primeiro plano, uma assinatura Firestore observa apenas as cinco transações mais recentes do usuário. Mudanças confirmadas nessa seleção, inclusive por outro dispositivo, invalidam o cache e recarregam as recentes e o saldo agregado. A assinatura é encerrada ao sair da Home, colocar o app em segundo plano ou trocar de usuário; falhas de sincronização são informadas na Home. Ao retornar, os dados são consultados novamente. Alterações externas em transações mais antigas podem não ser detectadas: use a atualização manual para conferir o saldo e as demais telas. A assinatura limitada e as consultas de saldo e lista geram leituras Firestore; seu custo e desempenho ainda precisam ser medidos.

## Configuração do Firebase

1. Copie `.env.example` para `.env.local`.

   PowerShell:

   ```powershell
   if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
   ```

   macOS/Linux:

   ```bash
   test -f .env.local || cp .env.example .env.local
   ```

2. Preencha as variáveis `EXPO_PUBLIC_FIREBASE_*` com a configuração do app web Firebase associado ao projeto.
3. No Firebase Console, habilite o provedor de e-mail/senha em Authentication e crie o banco Firestore.
4. Antes de usar dados financeiros no projeto, publique as regras e índices do Firestore:

   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes --project SEU_PROJECT_ID
   ```

`.env.local` é ignorado pelo Git. Não o inclua no repositório. As variáveis `EXPO_PUBLIC_*` são incluídas no bundle do cliente; a API key de configuração Firebase não é um segredo e deve ter as restrições de API adequadas. Nunca coloque credenciais administrativas ou service accounts no app.

## Executar

Instale as dependências e inicie o Expo:

```bash
npm install
npx expo start
```

Use `a` no terminal do Expo para abrir o Android ou execute:

```bash
npm run android
```

Para iOS e web:

```bash
npm run ios
npm run web
```

Se o Metro estiver em modo localhost e o emulador Android não conseguir conectar:

```bash
adb reverse tcp:8081 tcp:8081
```

Consulte [ANDROID_LOCAL.md](./ANDROID_LOCAL.md) para instruções de AVD e testes no Windows.

## Testes e qualidade

```bash
npm test
npx tsc --noEmit
npm run lint
```

Os testes unitários e de UI não inicializam nem acessam o Firebase. Para executar os testes de integração e regras:

```bash
npm run test:integration
```

Para executar testes unitários/UI e integração em sequência:

```bash
npm run test:all
```

Os testes de integração usam exclusivamente a Firebase Emulator Suite e o projeto local `demo-postech-financeiro-mobile`, sem carregar `.env.local` nem acessar o projeto Firebase real.

## Firebase Emulator Suite

Pré-requisitos: dependências instaladas com `npm install` e JDK 25 ou superior (a Firebase CLI 16 requer Java 25). `npm run test:integration` inicia Auth, Firestore e Storage, executa as suítes e encerra os emuladores ao final.

Portas locais: Auth `9099`, Firestore `8080` e Storage `9199`. O `.firebaserc` e os comandos de teste selecionam o projeto `demo-*`. As regras do Firestore restringem transações ao UID autenticado e validam campos, tipo/subtipo, direção do saldo, valor em centavos e datas. As regras do Storage restringem recibos ao UID autenticado, aceitam PDF/JPEG/PNG e limitam cada arquivo a 10 MB; foram publicadas no projeto Firebase `postech-financeiro-mobile`. A validação com Storage Emulator permanece pendente.

## Dados e limitações conhecidas

As transações ficam em `users/{uid}/transactions`. O saldo consolidado é calculado pela diferença entre os totais de entradas e saídas usando agregações do Firestore, sem depender da página ou dos filtros do extrato. As consultas da lista usam paginação por cursor e filtros por tipo, subtipo, operação, categoria e período. Os gráficos percorrem todas as páginas do período antes de agregar os dados; os extratos de cada visão mantêm paginação por cursor.

O cache de leituras está implementado em memória, com TTL de 30 segundos e atualização manual. A assinatura em tempo real limita-se às transações recentes na Home; alterações externas em registros antigos podem exigir atualização manual. Pré-carregamento, medições de performance e a validação completa de segurança da Fase 4 permanecem pendentes.
