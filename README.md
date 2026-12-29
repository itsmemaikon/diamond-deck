<p align="center"><img src="logo.png" width="104" alt="Diamond Deck"></p>

# Diamond Deck 0.2.0

Painel de controle nativo para tablets Android antigos. O Windows coleta as métricas e processa as imagens. O tablet desenha os widgets e envia os toques. Esta versão funciona sem o PhoneBox.

![Prévia ilustrativa do editor](inicio.png)

## Instalação

1. No Windows x64 (Windows 10 2004 ou posterior), instale [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) pelo WinGet com `winget install Google.PlatformTools`. Use apenas um tablet de confiança com a depuração USB habilitada.
2. Execute DiamondDeck-0.2.0-Setup.exe. O instalador por usuário inclui o agente, o APK, Node e o runtime do coletor. O executável Windows é local e não tem assinatura Authenticode. Confira SHA256-0.2.0.txt.
3. Feche a versão anterior pelo menu da bandeja antes de instalar. Na pasta instalada, abra o PowerShell 7, conecte o tablet por USB e execute `./Pair.ps1`. Confirme o identificador. Para atualizar a partir da versão 0.1, repita o procedimento para instalar o novo APK e manter o perfil. O APK precisa da mesma chave de assinatura.
4. Abra DiamondDeck.exe. Dê dois cliques no ícone da bandeja para acessar o [editor local](http://127.0.0.1:18769/). Escolha os blocos do Início ou de Meu painel e clique em **Enviar ao Diamond**. Os widgets do editor são ilustrativos. Os controles de tela e volume do tablet são reais.

## Botões físicos com defeito

- **Ctrl + Alt + D** ou **Acender tela do tablet (USB)** na bandeja. O atalho Acender Diamond do menu Iniciar chama DiamondDeck.exe --wake. Exige o agente aberto, Android ligado e APK 0.2.0 instalado, cabo e ADB autorizado. Não apaga uma tela já ligada, não desbloqueia e não liga um aparelho totalmente desligado.
- **Tablet • aumentar volume** e **Tablet • diminuir volume** alteram a mídia do Android em um nível. O slider na página de mídia altera o volume do PC.
- **Acender tela do notebook** solicita a ativação das telas do Windows em execução. Não tira o PC da suspensão ou hibernação.
- A conexão Wi-Fi recebe o painel após o vínculo USB. Para ativá-la, ainda com o cabo, abra Configurações no tablet. Se o IP mudar, reconecte o USB e reative a opção. O IP é lido via wlan0 em redes 192.168.x.x. Para acordar o Android mantenha o USB conectado.

## Recursos e limites

- Nove páginas com navegação lateral e por gestos. O Multilaser Diamond de referência usa Android 4.0.3 (API 15) e 800 × 480. A barra do sistema continua visível. A versão 0.2.0 utilizou cerca de 7 MiB de PSS em uma medição no aparelho.
- CPU por amostragem do Windows, processos por tempo de CPU, sensores por LibreHardwareMonitor e temperatura da GPU via driver WDDM quando disponível. Sem leitura, o app mostra um traço. Nenhum driver adicional deve ser instalado para testar.
- Windows Media Session fornece a capa e os controles de mídia conforme a sessão ativa. Core Audio e NAudio controlam volume e microfone. A seleção de saída depende da interface Windows PolicyConfig. Brilho depende de WMI. RGB não está implementado.
- Clima de Joinville via [Open-Meteo](https://open-meteo.com/). A agenda lê dois eventos futuros de um arquivo agenda.ics local de até 4 MB no perfil. Sem sincronização Google ou expansão de recorrências.
- Cotas do Codex via app-server e account/rateLimits/read quando o Codex local está instalado e autenticado. DD_CODEX pode indicar o caminho do executável. Não há leitura separada dos limites do ChatGPT.
- Bloqueio e energia solicitam confirmação no aparelho. Suspender, reiniciar e desligar ficam desabilitados por padrão. Só habilite em ambiente confiável, criando um arquivo vazio enable-power.txt no perfil local.
- Configuração e chaves ficam em %LOCALAPPDATA%\DiamondDeck. Não publique essa pasta. Pareie apenas dispositivos confiáveis, pois é possível controlar o computador. As mensagens após o pareamento usam SecretBox. Não exponha portas à internet.
- O programa inicia na bandeja se a opção for selecionada na instalação. Para encerrar, use Sair. Para remover, exclua os atalhos Diamond Deck e Acender Diamond do menu Iniciar e de shell:startup e remova a pasta da versão em %LOCALAPPDATA%\Programs\Diamond Deck. Preserve o perfil se desejar manter vínculo e chave de assinatura.

## Compilação no Windows x64

Use PowerShell 7, Node.js 22, JDK 11, .NET Framework 4.x com compilador C# e SDK .NET 10. Os scripts leem as ferramentas Java pelo PATH. Defina DOTNET_ROOT para a pasta onde estão dotnet.exe e os avisos do SDK.

```powershell
npm.cmd ci
./Tools.ps1
node icons.cjs
dotnet restore Windows --locked-mode
dotnet publish Windows -c Release --no-restore -o build/host
Copy-Item build/host/DeckHost.exe .
./tray.ps1
./build.ps1
./package.ps1
```

Tools verifica os hashes das ferramentas Android. A primeira compilação cria chave de assinatura local. Faça backup particular dessa chave para assinar atualizações futuras. A distribuição em dist inclui APK separado, instalador e hashes. O instalador aceita --verify para validar a extração sem alterar a instalação.

## Créditos

[Lucide](https://lucide.dev/) fornece os ícones ([licença](LICENSE-Lucide)). O projeto usa Sharp, TweetNaCl.js, TweetNaCl Java, Node.js, .NET, NAudio, Ical.Net e [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor). Consulte os metadados e avisos das dependências no pacote Windows.

