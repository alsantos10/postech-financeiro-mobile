# Bytebank Mobile

Aplicativo de gerenciamento financeiro desenvolvido com React Native, Expo e Firebase para o Tech Challenge FIAP. As Fases 3 e 4 evoluem no mesmo projeto mobile.

## Requisitos

- Node.js aceito pelo Expo SDK 58: `^22.13.0`, `^24.3.0`, `^26.0.0` ou `>=27.0.0`.
- JDK 25 ou superior para executar a Firebase Emulator Suite.
- npm.
- Android Studio/emulador Android ou dispositivo com Expo Go. Para iOS, macOS e simulador/dispositivo compatível.

## Funcionalidades atuais

- Autenticação Firebase por e-mail e senha, cadastro, recuperação de senha e sessão persistida: SecureStore nas plataformas nativas e persistência do navegador no web.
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

No web, o Expo Router do SDK 58 utiliza carregamento assíncrono de rotas por padrão. Conforme a [documentação do Expo](https://docs.expo.dev/router/web/async-routes/), essa divisão está habilitada por padrão no web em desenvolvimento e produção; no nativo, as rotas assíncronas são experimentais, exigem ativação explícita e não se aplicam a builds de produção. O projeto não ativa essa opção no Android nem afirma redução do bundle nativo.

Enquanto a Home está em foco e o app está em primeiro plano, uma assinatura Firestore observa apenas as cinco transações mais recentes do usuário. Mudanças confirmadas nessa seleção, inclusive por outro dispositivo, invalidam o cache e recarregam as recentes e o saldo agregado. A assinatura é encerrada ao sair da Home, colocar o app em segundo plano ou trocar de usuário; falhas de sincronização são informadas na Home. Ao retornar, os dados são consultados novamente. Alterações externas em transações mais antigas podem não ser detectadas: use a atualização manual para conferir o saldo e as demais telas. A assinatura limitada e as consultas de saldo e lista geram leituras Firestore; seu custo e desempenho ainda precisam ser medidos.

Ao apontar para “Ver todas” ou iniciar o toque, a Home pré-carrega a primeira página do extrato com o filtro padrão. A navegação aproveita a consulta já concluída ou em andamento, respeitando a invalidação do cache; não há pré-carregamento ao apenas abrir a Home. Apontar para o botão sem navegar ainda pode gerar leituras Firestore. Se o pré-carregamento falhar, a falha é registrada e o extrato mantém seus estados de erro e nova tentativa.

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
4. Antes de usar dados financeiros no projeto, publique as regras e índices do Firestore e as regras do Storage:

   ```bash
   npx firebase deploy --only firestore:rules,firestore:indexes --project SEU_PROJECT_ID
   npx firebase deploy --only storage --project SEU_PROJECT_ID
   ```

`.env.local` é ignorado pelo Git. Não o inclua no repositório. As variáveis `EXPO_PUBLIC_*` são incluídas no bundle do cliente; a API key de configuração Firebase não é um segredo e deve ter as restrições de API adequadas. Nunca coloque credenciais administrativas ou service accounts no app.

Para abrir recibos no navegador, configure no bucket o [CORS para as origens web necessárias](https://firebase.google.com/docs/storage/web/download-files#cors_configuration). A configuração CORS do projeto de desenvolvimento permite `GET` de `http://localhost:8081`; ela não é aplicada automaticamente ao criar outro projeto. Ao atualizar CORS, preserve eventuais regras existentes.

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
npm run test:integration
npm run test:all
```

Os testes unitários e de UI não acessam o Firebase real; os testes de persistência inicializam o SDK com respostas simuladas. `npm run test:integration` inicia Auth, Firestore e Storage, executa os testes isolados e encerra os emuladores.

## Firebase Emulator Suite

As regras versionadas do Firestore restringem transações ao UID autenticado e validam campos, tipo/subtipo, direção do saldo, valor em centavos e datas. As regras do Storage restringem operações autenticadas aos recibos do usuário, aceitam PDF/JPEG/PNG e limitam cada arquivo a 10 MB; foram publicadas no projeto Firebase `postech-financeiro-mobile`. O acesso por links de download tem a limitação descrita abaixo.

A Firebase Emulator Suite está configurada para Auth na porta `9099`, Firestore na `8080` e Storage na `9199`. Os testes usam o projeto descartável `demo-postech-financeiro-mobile`, `undici` como fetch reproduzível no Jest e nenhum `.env.local` ou recurso real. A suíte cobre criação/login/logout/recuperação no Auth e autorização, schema, tipos/direções e limites de arquivo no Firestore/Storage.

## CI

A integração contínua do repositório executa Node.js 24, JDK 25, `npm ci`, lint, typecheck, testes unitários/UI e testes da Firebase Emulator Suite. Os testes não usam credenciais de produção nem o projeto Firebase real.

## Segurança e limitações

- O Firebase Auth gerencia a autenticação. Nas plataformas nativas, a sessão usa [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/): armazenamento criptografado com Android Keystore no Android e Keychain no iOS, sem exigência de biometria. A sessão antiga em AsyncStorage deste aplicativo é removida, sem migração, e é necessário entrar novamente; outros dados e sessões de outros projetos não são removidos. No web, a persistência padrão do Firebase Auth permanece inalterada.
- Se o armazenamento seguro ou a limpeza da sessão antiga falhar, o aplicativo apresenta erro e bloqueia o uso da sessão, em vez de aceitar silenciosamente persistência em memória. Uma falha ao sair pode impedir a exclusão da sessão salva; nesse caso, o logout não deve ser considerado concluído. A capacidade e a disponibilidade do armazenamento dependem do dispositivo e do sistema operacional. A implementação foi exercitada com testes automatizados. No emulador Android 17 (API 37), com Expo Go e Metro na porta 8082, a sessão foi restaurada após reinício; após logout e novo reinício, a tela de login permaneceu aberta. O usuário entrou novamente e a sessão voltou a ser restaurada após reinício. A validação no iOS permanece pendente.
- A configuração `EXPO_PUBLIC_*` é incorporada ao aplicativo e não deve conter segredos de servidor. A chave de configuração Firebase identifica o projeto; a autorização depende das regras e dos controles do Firebase, não do sigilo dessa chave.
- As regras versionadas verificam o usuário nas operações sobre transações e recibos e são exercitadas pela suíte de integração; a revisão de segurança geral continua em andamento.
- Novos recibos salvam apenas o caminho no Storage. Para abrir recibos novos ou antigos, o app usa o SDK Firebase para buscar os dados com a sessão autenticada e as regras do Storage, sem usar a URL de download. O web requer [CORS no bucket](https://firebase.google.com/docs/storage/web/download-files#cors_configuration): foi configurado acesso `GET` para `http://localhost:8081`, e outras origens precisam ser adicionadas antes de usar a aplicação nelas.
- Em um teste de leitura no web em `http://localhost:8081`, um recibo existente foi obtido por requisição autenticada, sem token na URL, e aberto em uma janela com URL local `blob:`. Esse teste não altera os dados e complementa a validação das regras no Emulator Suite.
- Em testes no emulador Android 17 (API 37), com Expo Go 58.0.7, recibos existentes em JPEG e PNG foram abertos no Google Fotos e um PDF no visualizador do Google Drive, por URIs locais do provedor de arquivos do Expo. As transações foram fechadas sem salvar alterações.
- URLs de download já emitidas continuam válidas até serem revogadas ou os arquivos removidos: quem possuir o link pode acessar o arquivo enquanto ele permanecer válido, mesmo sem a sessão do proprietário. A mudança no aplicativo não revoga links nem remove automaticamente URLs antigas dos registros, nem impede que URLs sejam obtidas posteriormente por usuários autorizados. As regras do Storage, sozinhas, não tornam esses links privados.
- No Android, a visualização cria uma cópia no cache local e pode entregá-la a um aplicativo externo. A cópia não é apagada imediatamente, pois o visualizador pode ainda estar usando o arquivo; o sistema pode removê-la posteriormente. Não há garantia de criptografia ou remoção imediata dessas cópias.
- A aplicação usa Firebase/Google Cloud, que documenta proteção dos dados [em trânsito](https://cloud.google.com/docs/security/encryption-in-transit) e [em repouso](https://cloud.google.com/security/encryption/default-encryption). Esses controles são gerenciados pelo provedor e não equivalem a criptografia ponta a ponta nem comprovam criptografia do armazenamento local.

As regras são validadas no Emulator Suite. A interpretação do requisito de criptografia e a segurança geral ainda devem ser avaliadas antes de uma implantação com dados financeiros reais.

Na cópia local de desenvolvimento, incluindo os ajustes da Emulator Suite, `npm audit` reportou 43 pacotes afetados: 16 altos e 27 moderados. Entre as cadeias estão ferramentas Expo (`plist`), `react-native-svg` (`css-what`) e ferramentas de desenvolvimento, incluindo Jest e Firebase CLI. Esse resultado foi registrado, mas não houve triagem completa por caminho de execução e impacto; não se conclui que os alertas sejam inofensivos nem que haja exploração demonstrada no app. A triagem e atualizações de dependências ficam fora do fechamento acadêmico atual e devem ser revistas antes de uso em produção ou com dados financeiros reais. Não aplicar `npm audit fix --force` automaticamente.

## Medição inicial de performance

Em 21/12/2026, foi medida a versão `4c62d4b` no web, em modo de desenvolvimento: Windows, navegador integrado ao VS Code (Electron 43/Chromium 150), Expo 58.1.4, Node 24.22.0 e Metro local na porta 8081. A sessão já estava autenticada no Firebase de desenvolvimento; foram realizadas apenas leituras dos dados existentes. A rede e a carga da máquina não foram controladas.

Após uma execução de aquecimento descartada, foram feitas cinco medições automatizadas com Playwright:

- **Home:** tempo desde a navegação/recarregamento até os dois horários de atualização e os controles de atualização estarem visíveis. Cada recarregamento reinicia o cache em memória do aplicativo; caches do navegador e do Firebase não foram isolados.
- **Extrato:** tempo desde o início do clique em “Ver todas” até “Movimentações”, seu horário de atualização e o controle de atualização estarem visíveis. O filtro padrão e uma página de até 20 transações foram usados. A medição inclui a comunicação com a automação.

| Execução | Home (ms) | Home → extrato (ms) |
|---|---:|---:|
| 1 | 4288 | 764 |
| 2 | 3172 | 620 |
| 3 | 3204 | 762 |
| 4 | 4604 | 626 |
| 5 | 3919 | 679 |
| **Mediana** | **3919** | **679** |

Na versão `4c62d4b`, o teste unitário do cache passou com seis casos (`npx jest src/features/transactions/infrastructure/CachedTransactionRepository.test.ts --runInBand`), usando um repositório simulado; ele verifica reutilização e invalidação, não tempos de rede ou leituras faturadas.

### Carregamento assíncrono de rota no web

Em uma observação no mesmo ambiente web de desenvolvimento, a ferramenta de recursos do navegador não registrou uma requisição para `statistics.bundle` enquanto a Home estava aberta. Ao acessar Estatísticas, registrou uma requisição desse recurso; ao voltar à Home e acessar Estatísticas novamente, o total permaneceu em uma requisição na mesma navegação. O recurso registrado tinha 748.311 bytes codificados e levou 1.339 ms nessa primeira requisição local.

Esta observação confirma o carregamento separado da rota nesse teste de desenvolvimento; não mede a redução do bundle inicial, não demonstra o tamanho em produção e não se aplica automaticamente ao Android. O tempo inclui o comportamento do Metro local e não representa uma mediana.

### Comparação do pré-carregamento

No mesmo ambiente, após a Home carregar, o cursor permaneceu 500 ms sobre “Ver todas” antes de clicar; foram realizadas cinco medições para cada versão. A versão anterior é `4c62d4b`; a posterior inclui o pré-carregamento descrito acima. O tempo vai do início do clique até o extrato e seu horário estarem visíveis, incluindo a comunicação com a automação.

| Execução | Antes (ms) | Com pré-carregamento (ms) |
|---|---:|---:|
| 1 | 627 | 401 |
| 2 | 591 | 418 |
| 3 | 615 | 405 |
| 4 | 630 | 416 |
| 5 | 629 | 392 |
| **Mediana** | **627** | **405** |

Nesse cenário específico, a mediana observada foi 222 ms menor. O tempo de espera antes do clique não integra o tempo medido, e a rede e a carga da máquina não foram controladas; o resultado não garante o mesmo ganho em outras condições ou no toque.

Esses resultados são exploratórios no ambiente web, não uma medição de build de produção ou Android. Não foram medidos o custo de leituras Firestore, cache quente versus frio, latência entre dispositivos ou ganhos de pré-carregamento em outros cenários. Os tempos podem variar conforme rede, dados, caches e carga da máquina.

### Android: comparação do pré-carregamento

Em 22/12/2026, foram feitas cinco medições por cenário no AVD Pixel 9 Pro (Android 15/API 35), com Expo Go 58.0.7, Expo SDK 58.1.4, Node 24.22.0 e Metro em modo de desenvolvimento. O aplicativo usou a conta de desenvolvimento já autenticada e apenas consultou saldo e transações. Antes de cada amostra, a atualização manual da Home invalidou o cache em memória; os filtros e a página do extrato foram mantidos iguais.

O cronômetro começou no `onPressIn` de “Ver todas” e terminou quando a consulta da primeira página resolveu no JavaScript. Portanto, mede o tempo até os dados estarem disponíveis, não até o frame da tela ser desenhado. Não houve aquecimento descartado nem isolamento do cache interno do Firebase, da rede ou da carga do emulador.

| Cenário | Amostras (ms) | Mediana |
|---|---|---:|
| Sem pré-carregamento | 701, 836, 840, 781, 631 | 781 ms |
| Com pré-carregamento | 481, 490, 588, 602, 472 | 490 ms |

Nesse teste, o pré-carregamento reduziu a mediana em 291 ms (37,3%). É um resultado exploratório de um único emulador e sessão de desenvolvimento; não representa build de produção nem permite inferir redução de leituras ou custo Firestore. Validar em build de release e medir leituras antes de generalizar o ganho.

## Dados e limitações conhecidas

As transações ficam em `users/{uid}/transactions`. O saldo consolidado é calculado pela diferença entre os totais de entradas e saídas usando agregações do Firestore, sem depender da página ou dos filtros do extrato. As consultas da lista usam paginação por cursor e filtros por tipo, subtipo, operação, categoria e período. Os gráficos percorrem todas as páginas do período antes de agregar os dados; os extratos de cada visão mantêm paginação por cursor.

O cache de leituras está implementado em memória, com TTL de 30 segundos e atualização manual. A assinatura em tempo real limita-se às transações recentes na Home; alterações externas em registros antigos podem exigir atualização manual. O pré-carregamento é restrito ao acesso ao extrato pela Home. A comparação Android em modo de desenvolvimento está registrada acima. Medições em release e de custo/leitura Firestore ficam como aprofundamentos opcionais, salvo exigência explícita da rubrica; os resultados existentes não devem ser generalizados para produção.

## Requisitos, justificativas e apresentação

Esta síntese segue os requisitos e a checklist registrados nos planos das Fases 3 e 4. A rubrica oficial da disciplina prevalece em caso de divergência.

| Requisito | Evidência no projeto | Justificativa e limite |
|---|---|---|
| Fase 3 — autenticação | Firebase Auth para cadastro, login, recuperação de senha e sessão persistida; testes de Auth no Emulator Suite | Mantém a autenticação no serviço Firebase e evita implementar credenciais próprias. |
| Fase 3 — dashboard e análises | Home com saldo e recentes; Estatísticas e Investimentos com períodos, gráficos e transições animadas | Reaproveita os conceitos do produto Bytebank, reconstruindo a interface em componentes nativos. |
| Fase 3 — transações | CRUD, validação, filtros e paginação por cursor em dados do Firestore do usuário autenticado | O caminho `users/{uid}/transactions` e as regras do Firestore limitam cada usuário aos próprios registros. |
| Fase 3 — recibos | Upload e leitura autenticada no Firebase Storage; regras validam proprietário, tipo e tamanho | O app salva o caminho do arquivo e não depende de novas URLs públicas de download. Links antigos e cópias temporárias externas continuam sujeitos às limitações descritas em Segurança. |
| Fase 4 — arquitetura e estado | Camadas por feature, composição Firebase na raiz do app, cache em memória por usuário e invalidação após alterações | Evita dependência de Firebase na apresentação e mantém uma fonte de verdade para os dados remotos. |
| Fase 4 — reatividade | Listener limitado às cinco transações recentes enquanto a Home está ativa; testes e CI incluem as suítes unitária/UI e Emulator Suite | Limitar a assinatura reduz escopo de leituras; alterações externas em registros antigos podem exigir atualização manual. |
| Fase 4 — performance | Pré-carregamento medido no web e no Android de desenvolvimento, com método e limitações registrados nesta documentação | A evidência é exploratória, não representa build de produção, não estima custo Firestore e não promete ganhos em outros dispositivos. |
| Fase 4 — segurança | Firebase Auth, regras de Firestore/Storage exercitadas nos emuladores e SecureStore para sessão nativa | O Firebase/Google Cloud fornece criptografia gerenciada em trânsito e em repouso. Isso não é criptografia ponta a ponta; o app não implementa criptografia própria de transações. A interpretação final deve ser confirmada se a rubrica exigir criptografia controlada pelo cliente. |

Cartões e Configurações ficam fora do escopo porque as páginas equivalentes do produto web são informativas e não têm fluxos funcionais a migrar. Um modo mock em execução também foi excluído: dados e autorização usam Firebase, enquanto mocks ficam restritos aos testes.

### Roteiro sugerido — demonstração de até cinco minutos

O limite de cinco minutos está registrado para a entrega da Fase 3. Confirmar com a disciplina se a Fase 4 exige vídeo separado; até essa confirmação, este roteiro combinado é uma proposta, não uma afirmação sobre a rubrica da Fase 4.

| Tempo | Demonstração e fala |
|---|---|
| 0:00–0:15 | **Abertura:** “Este é o Bytebank Mobile, feito com Expo, React Native e Firebase. As Fases 3 e 4 evoluem no mesmo app.” |
| 0:15–0:50 | **Autenticação:** mostrar cadastro/login e a recuperação de senha, usando conta e endereço de demonstração. “A sessão é gerenciada pelo Firebase Auth; no Android e iOS, sua persistência usa SecureStore.” |
| 0:50–1:20 | **Home e análises:** mostrar saldo, ocultação do valor, recentes e uma visão gráfica. “O dashboard resume as movimentações e permite analisar períodos.” |
| 1:20–2:30 | **Transação e recibo:** mostrar brevemente uma validação de formulário, criar uma movimentação sintética com recibo e editar o registro. “Os valores são validados e persistidos no Firestore; o recibo é armazenado no Storage.” |
| 2:30–3:05 | **Extrato:** filtrar por período/categoria ou tipo e avançar a paginação. “A consulta é filtrada e paginada por cursor, sempre no escopo do usuário autenticado.” |
| 3:05–3:35 | **Firebase:** mostrar Auth, o documento sintético no Firestore e o recibo no Storage, ocultando e-mails, UIDs, identificadores e qualquer dado real. “As regras de acesso são testadas no Emulator Suite.” |
| 3:35–4:25 | **Evolução da Fase 4:** mostrar rapidamente a estrutura por camadas, o resultado verde da CI e a evidência de pré-carregamento. “A Home observa apenas as cinco transações mais recentes; o cache é invalidado nas alterações. A comparação Android foi exploratória: 781 ms sem pré-carregar e 490 ms com pré-carregamento, em cinco amostras por cenário num emulador de desenvolvimento.” |
| 4:25–4:50 | **Limites e encerramento:** “A medição não é de produção nem mede custo Firestore. A criptografia em trânsito e em repouso é gerenciada pelo Firebase; não afirmamos criptografia ponta a ponta. Obrigado.” |

Ensaiar com dados sintéticos e uma conta descartável; preparar previamente um recibo sem informação pessoal e os estados de cadastro/recuperação. Não exibir credenciais, dados financeiros reais, URLs de recibo, chaves ou tokens. Se a disciplina exigir vídeos separados, dividir a demonstração por fase e confirmar o limite de duração de cada entrega.

### Fechamento antes da entrega

- O vídeo permanece pendente.
- A limpeza do cache no logout é implementada; executar uma verificação final com troca de conta/UID antes de afirmar que essa fronteira foi demonstrada de ponta a ponta.
- A triagem aprofundada dos alertas de dependências não é critério de fechamento acadêmico; o resultado conhecido e seus limites estão registrados em Segurança. Reavaliar antes de produção ou uso com dados financeiros reais.
- Confirmar se a rubrica pede vídeo separado para a Fase 4 ou criptografia ponta a ponta/gerenciada pelo cliente. Não implementar criptografia própria sem requisito explícito, modelo de ameaça e gestão segura de chaves.
