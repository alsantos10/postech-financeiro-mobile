# Android local

Ambiente Android verificado no Windows em 17/12/2026:

- SDK: `%LOCALAPPDATA%\Android\Sdk`
- ADB: `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`
- Android Emulator: `%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe`
- AVDs instalados: `Pixel_9_Pro` e `Medium_Phone_API_37.0`
- AVD preferencial para testes: `Pixel_9_Pro`
- `.env.local` existe na raiz do app; os valores não são documentados aqui.

## Iniciar e verificar o emulador

No PowerShell:

```powershell
$emulator = Join-Path $env:LOCALAPPDATA 'Android\Sdk\emulator\emulator.exe'
& $emulator -avd Pixel_9_Pro -no-snapshot-load
```

Em outro terminal, verifique a conexão:

```powershell
$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
& $adb devices -l
```

Para consultar os AVDs instalados novamente:

```powershell
$emulator = Join-Path $env:LOCALAPPDATA 'Android\Sdk\emulator\emulator.exe'
& $emulator -list-avds
```

## Abrir o app

Com o emulador iniciado e o Android totalmente carregado:

```powershell
Set-Location 'C:\PROJETOS\FIAP\FRONT\postech-financeiro-mobile'
npm run android
```

O comando inicia o Expo e abre o app no dispositivo Android conectado. O app usa as variáveis Firebase de `.env.local`; criar, editar ou excluir transações pode gravar dados no projeto Firebase configurado. Não use dados financeiros reais nos testes.
