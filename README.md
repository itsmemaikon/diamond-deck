<p align="center"><img src="logo.png" width="104" alt="Diamond Deck"></p>

# Diamond Deck 0.3.0

## Personalização e navegação

- O menu lateral mostra somente as telas criadas no editor. A engrenagem no canto direito do cabeçalho abre as configurações.
- Há seis temas disponíveis em Configurações · Tema do aplicativo. A escolha fica salva no tablet.
- Em **Aparência**, escolha Sistema, Claro ou Escuro. Sistema é o padrão e acompanha a configuração de aparência do Android. Quando o Android antigo não informa essa preferência, o aplicativo usa o modo escuro.
- A rotação automática vem ativa com intervalo de 15 segundos. Em Configurações · Rotação, é possível pausar ou ajustar o intervalo entre 3 e 3600 segundos. Tocar na tela reinicia a contagem. A rotação fica pausada enquanto as configurações estão abertas.
- A prévia do editor permite experimentar os temas e a rotação. Essas preferências ficam no navegador. Para personalizar o tablet, use a engrenagem no próprio aplicativo.

[Baixar Diamond Deck 0.3.0](https://github.com/itsmemaikon/diamond-deck/releases/tag/v0.3.0)

Painel de controle nativo para tablets Android antigos. O Windows coleta as métricas e processa as imagens. O tablet desenha os widgets e envia os toques. Esta versão funciona sem o PhoneBox.


![Prévia ilustrativa do editor](inicio.png)

## Instalação

1. No Windows x64 (Windows 10 2004 ou posterior), instale [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) pelo WinGet com `winget install Google.PlatformTools`. Use apenas um tablet de confiança com a depuração USB habilitada.
2. Execute DiamondDeck-0.3.0-Setup.exe. O instalador por usuário inclui o agente, o APK, Node e o runtime do coletor. O executável Windows é local e não tem assinatura Authenticode. Confira SHA256-0.3.0.txt.
3. Feche a versão anterior pelo menu da bandeja antes de instalar. Na pasta instalada, abra o PowerShell 7, conecte o tablet por USB e execute `./Pair.ps1`. Confirme o identificador. Para atualizar a partir da versão 0.1, repita o procedimento para instalar o novo APK e manter o perfil. O APK precisa da mesma chave de assinatura.
4. Abra DiamondDeck.exe. Dê dois cliques no ícone da bandeja para acessar o [editor local](http://127.0.0.1:18769/). Crie uma tela, escolha o nome e o ícone, adicione os widgets e clique em **Enviar ao Diamond**. Os widgets da prévia usam dados ilustrativos. Os controles de tela e volume do tablet são reais.

## Botões físicos com defeito

- **Ctrl + Alt + D** ou **Acender tela do tablet (USB)** na bandeja. O atalho Acender Diamond do menu Iniciar chama DiamondDeck.exe --wake. Exige o agente aberto, Android ligado e APK 0.2.0 instalado, cabo e ADB autorizado. Não apaga uma tela já ligada, não desbloqueia e não liga um aparelho totalmente desligado.
- **Tablet • aumentar volume** e **Tablet • diminuir volume** alteram a mídia do Android em um nível. O slider na página de mídia altera o volume do PC.
- **Apagar tela do tablet (USB)**, na bandeja ou no editor, coloca a tela do Diamond em repouso. O Android continua ligado e a tela pode ser reativada pelo atalho. O agente verifica se a tela já está apagada antes de enviar o comando.
- **Acender tela do notebook** solicita a ativação das telas do Windows em execução. Não tira o PC da suspensão ou hibernação.
- A conexão Wi-Fi recebe o painel após o vínculo USB. Para ativá-la, ainda com o cabo, abra Configurações no tablet. Se o IP mudar, reconecte o USB e reative a opção. O IP é lido via wlan0 em redes 192.168.x.x. Para acordar o Android mantenha o USB conectado.

## Recursos e limites

- Até 12 telas personalizáveis com nome e ícone. Arraste os widgets na prévia para mover ou trocar posições e escolha o tamanho de cada um. O Multilaser Diamond de referência usa Android 4.0.3 (API 15) e 800 × 480. A barra do sistema continua visível. Uma medição durante o desenvolvimento registrou cerca de 7 MiB de PSS no aparelho.
- CPU por amostragem do Windows, processos por tempo de CPU, sensores por LibreHardwareMonitor e temperatura da GPU via driver WDDM quando disponível. Sem leitura, o app mostra um traço. Nenhum driver adicional deve ser instalado para testar.
- A página padrão **Hardware** mostra o percentual de RAM em uso e a memória em uso e total em GiB. Você pode adicionar **Memória RAM** a qualquer tela cadastrada.
- Windows Media Session fornece a capa e os controles de mídia conforme a sessão ativa. Core Audio e NAudio controlam volume e microfone. A seleção de saída depende da interface Windows PolicyConfig. Brilho depende de WMI. RGB não está implementado.
- Clima de Joinville via [Open-Meteo](https://open-meteo.com/). Os cartões de agenda leem um arquivo `agenda.ics` de até 4 MB em `%LOCALAPPDATA%\DiamondDeck`. **Agenda** mostra dois eventos futuros. **Agenda do dia** mostra até quatro compromissos restantes de hoje. Sem sincronização Google ou expansão de recorrências.
- Cotas do Codex via app-server e account/rateLimits/read quando o Codex local está instalado e autenticado. DD_CODEX pode indicar o caminho do executável. Não há leitura separada dos limites do ChatGPT.
- Bloqueio e energia solicitam confirmação no aparelho. Suspender, reiniciar e desligar ficam desabilitados por padrão. Só habilite em ambiente confiável, criando um arquivo vazio enable-power.txt no perfil local.
- Configuração e chaves ficam em %LOCALAPPDATA%\DiamondDeck. Não publique essa pasta. Pareie apenas dispositivos confiáveis, pois é possível controlar o computador. As mensagens após o pareamento usam SecretBox. Não exponha portas à internet.
- O programa inicia na bandeja se a opção for selecionada na instalação. Para encerrar, use Sair. Para remover, exclua os atalhos Diamond Deck e Acender Diamond do menu Iniciar e de shell:startup e remova a pasta da versão em %LOCALAPPDATA%\Programs\Diamond Deck. Preserve o perfil se desejar manter vínculo e chave de assinatura.

## Adicionar ícones e atalhos manualmente

Edite os arquivos numa cópia do código-fonte. Os ícones e as ações são registrados no editor e no APK, e o agente executa os atalhos no Windows. **Acrescente os itens no final das listas e mantenha os índices existentes.** As telas salvas usam esses índices.

### 1. Adicionar um ícone de tela

Este exemplo usa o ícone `folder-open.svg` do Lucide.

1. Em [deck.js](deck.js), acrescente `'Pastas'` ao final de `iconNames` e `'folder-open'` ao final de `symbols`. O nome e a chave precisam ter o mesmo índice.
2. Em [icons.cjs](icons.cjs), inclua `folder-open` na lista de SVGs do editor. Em [assets.cjs](assets.cjs), inclua a mesma chave na lista de ícones do Android. Os dois scripts leem os arquivos em `node_modules/lucide-static/icons/`. Para usar um SVG próprio, guarde o arquivo no projeto e ajuste os dois scripts para ler desse caminho.
3. Em [src/Deck.java](src/Deck.java), acrescente `"folder_open"` ao final de `nav`, na mesma ordem de `symbols`. O gerador troca hífens por sublinhados nos nomes dos recursos Android.
4. Em [agent.cjs](agent.cjs), atualize o maior índice permitido para `screen.icon` em `validScreens()`. Ao passar de 24 para 25 ícones, o maior índice passa de `23` para `24`.
5. Gere o catálogo do editor e o APK seguindo [Aplicar as alterações](#3-aplicar-as-alterações).

### 2. Adicionar um atalho do Windows

Este exemplo adiciona **Abrir Wikipedia** no final da lista com o ícone `globe`, que já existe no projeto.

1. Em [deck.js](deck.js), acrescente `'Abrir Wikipedia'` a `shortcutNames` e `'globe'` a `shortcutIcons`, no mesmo índice. Isso inclui a ação na lista do bloco **Atalhos** e na configuração do **Botão de ação individual**.
2. Em [src/Deck.java](src/Deck.java), acrescente `"Abrir Wikipedia"`, `"globe"` e `"wikipedia"` ao final de `shortcutNames`, `shortcutIcons` e `shortcutCommands`, respectivamente.
3. Em [agent.cjs](agent.cjs), acrescente `wikipedia: 'https://pt.wikipedia.org/'` ao objeto `shortcutUrls`. Para abrir um programa ou pasta, implemente a ação explícita em `control()`, como já é feito em `notepad` e `folder`.
4. Em `validScreens()`, ajuste os limites dos tipos `9` (bloco Atalhos) e `16` (botão individual). Ao passar de 16 para 17 ações, troque `option<=65535` por `option<=131071` no tipo `9` e `option<16` por `option<17` no tipo `16`. Se a coleção ultrapassar 31 ações, migre a seleção por máscara de bits para uma lista de identificadores estáveis.
5. Aplique a atualização seguindo o próximo passo. No tablet, teste primeiro um atalho simples de abrir um site ou aplicativo.

### 3. Aplicar as alterações

1. Abra o **PowerShell 7** na pasta do projeto, onde estão `build.ps1` e `Pair.ps1`. Na primeira compilação, com Node.js 22 e JDK 11 instalados, prepare as dependências.

   ```powershell
   npm.cmd ci
   ./Tools.ps1
   ```

2. Se alterou os SVGs ou a lista de ícones, regenere `icons.js` com `node icons.cjs`. Em seguida, compile e assine o APK.

   ```powershell
   ./build.ps1
   ```

   O arquivo `DiamondDeck.apk` fica na raiz do projeto. O script gera os PNGs do Android e usa a chave de assinatura local. O Android só atualiza o app existente se a assinatura corresponder à da instalação anterior.

3. Conecte o Diamond pelo cabo de dados e habilite a depuração USB. Execute o comando abaixo e digite **SIM** depois de conferir o identificador exibido. O script instala o APK, registra o tablet no perfil e abre o app.

   ```powershell
   ./Pair.ps1
   ```

4. No Windows, confirme que o `DiamondDeck.exe` da bandeja está rodando na pasta em que você editou `agent.cjs`. Se estiver usando outra cópia instalada, selecione **Sair** na bandeja e abra o executável da pasta atualizada. Para recarregar o mesmo agente após editar o código, clique com o botão direito no ícone da bandeja e escolha **Reconectar**. Essa opção encerra e inicia o agente. `tray.ps1` serve para recompilar a bandeja quando o código de `Tray.cs` mudar.
5. Atualize o [editor local](http://127.0.0.1:18769/) com **Ctrl + F5**. Selecione o novo ícone ou atalho, clique em **Enviar ao Diamond** e confira o resultado no tablet.

## Compilação completa no Windows x64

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

## Widgets de jogos

Adicione **FPS atual**, **Gráfico de frametime**, **FPS médio da sessão**, **1% low** ou **Jogo em execução** pela categoria **Jogos** no editor. Todos usam uma captura do PresentMon no Windows.

1. Baixe a edição de console x64 do [PresentMon](https://github.com/GameTechDev/PresentMon/releases).
2. Abra o jogo. No Gerenciador de Tarefas, confira o nome do executável na aba **Detalhes**.
3. No PowerShell, na pasta que contém o PresentMon, use o comando abaixo. Substitua os nomes do executável da ferramenta e do jogo pelos seus.

   ```powershell
   ./PresentMon-2.3.1-x64.exe --process_name jogo.exe --v1_metrics --output_file "$env:LOCALAPPDATA\DiamondDeck\presentmon.csv"
   ```

   A opção `--v1_metrics` mantém a coluna `MsBetweenPresents`, que registra o intervalo em milissegundos entre as chamadas de apresentação do jogo. Se a ferramenta informar falta de permissão, siga as orientações de permissão do [PresentMon Console](https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md).

4. Mantenha a captura ativa durante a sessão. Para zerar a média e o 1% low, encerre a captura com **Ctrl + C**, renomeie o CSV se quiser guardá-lo e inicie uma captura nova no mesmo caminho.

O FPS atual usa os últimos 15 quadros. O gráfico usa até 90 quadros. O FPS médio usa os quadros lidos da captura atual, e o 1% low estima o FPS a partir do tempo médio do 1% de quadros mais lentos, após pelo menos 100 amostras. A identificação usa o título da janela do processo capturado quando ela está em primeiro plano, ou o nome do executável quando há apenas um processo com amostras recentes. Após cinco segundos sem novos dados de captura, o painel indica que está aguardando.

## Clima e ambiente

Na coleção **Clima e ambiente**, você pode adicionar temperatura com sensação térmica, nascer e pôr do sol, UV atual e pico previsto, qualidade do ar, vento com rajadas, umidade e avisos meteorológicos. A cidade padrão é Joinville.

Para usar outra cidade, crie `%LOCALAPPDATA%\DiamondDeck\weather.json` com os campos abaixo e ajuste os valores. Na bandeja, use **Reconectar** para atualizar a localização imediatamente.

```json
{
  "city": "Joinville",
  "latitude": -26.3044,
  "longitude": -48.8487,
  "timeZone": "America/Sao_Paulo",
  "ibge": "4209102"
}
```

- A previsão e a qualidade do ar vêm do [Open-Meteo](https://open-meteo.com/en/docs). O AQI usa a escala dos EUA e as concentrações são estimativas do [CAMS](https://open-meteo.com/en/docs/air-quality-api). O painel exibe os valores quando a fonte fornece cobertura.
- O cartão de avisos consulta o [INMET](https://alertas2.inmet.gov.br/) e filtra pelo código de município do IBGE. Se não houver um código brasileiro configurado ou a consulta falhar, o cartão informa que a fonte está indisponível. Quando há vários avisos ativos, destaca o mais severo e indica quantos outros existem.
- No widget **Umidade**, a fonte padrão é **Externa · Open-Meteo**. Para **Sensor interno**, configure seu sensor ou automação para gravar apenas o percentual, de 0 a 100, em `%LOCALAPPDATA%\DiamondDeck\indoor-humidity.txt`. Leituras com mais de dez minutos aparecem como indisponíveis.

## Créditos

[Lucide](https://lucide.dev/) fornece os ícones ([licença](LICENSE-Lucide)). O projeto usa Sharp, TweetNaCl.js, TweetNaCl Java, Node.js, .NET, NAudio, Ical.Net e [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor). Consulte os metadados e avisos das dependências no pacote Windows.

