# Diamond Deck

[Português (Brasil)](README.md) · [English (US)](README.en-US.md) · [Versões e downloads](https://github.com/itsmemaikon/diamond-deck/releases)

Transforme um tablet ou celular Android em um painel personalizável para o Windows. Monte telas no editor do PC e use o dispositivo como monitor de desempenho, controle de mídia, agenda, central de atalhos ou painel do Home Assistant. O aplicativo desenha o painel no Android e recebe os dados do agente Windows por USB ou, após a configuração, pela rede local.

![Editor do Diamond Deck em paisagem com dados de exemplo](docs/imagens/editor-paisagem.png)

[Galeria completa do editor e do aplicativo Android](docs/capturas.md)

## Índice

- [Compatibilidade](#compatibilidade)
- [Instalação e primeiro painel](#instalação-e-primeiro-painel)
- [Editor e aplicativo Android](#editor-e-aplicativo-android)
- [Widgets e fontes de dados](#widgets-e-fontes-de-dados)
- [Configurar integrações](#configurar-integrações)
- [Desenvolvimento e testes](#desenvolvimento-e-testes)
- [Documentação e suporte](#documentação-e-suporte)
- [Créditos](#créditos)

## Compatibilidade

| Componente | Requisito |
| --- | --- |
| PC | Windows x64. A distribuição inclui o agente, a bandeja e o coletor de métricas. |
| Tablet ou celular | Android 4.0.3 ou 4.0.4 (API 15) atende ao mínimo do APK. A compatibilidade com versões posteriores depende do aparelho. Versões recentes podem bloquear a instalação devido ao SDK-alvo antigo. |
| Primeiro pareamento | Cabo USB de dados, depuração USB e Android Platform Tools no Windows. |
| Editor | Navegador no PC com acesso a `http://127.0.0.1:18769/`. |
| Serviços externos | Acesso à Internet pelo Windows e credenciais quando exigidas pela integração. |

O painel Android funciona sem navegador. Serviços externos são consultados pelo agente no PC. O navegador de um tablet antigo pode não conseguir abrir sites modernos, como o GitHub.

## Instalação e primeiro painel

1. Baixe o instalador `DiamondDeck-<versão>-Setup.exe` e execute-o no Windows. [Releases do Diamond Deck](https://github.com/itsmemaikon/diamond-deck/releases)
2. Extraia o Android Platform Tools e inclua a pasta que contém `adb.exe` no PATH. Abra um novo PowerShell para testar o comando `adb version`. [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools)
3. Ative **Depuração USB** em **Opções do desenvolvedor** no Android. Conecte um único aparelho por cabo de dados e confirme a autorização de depuração se ela aparecer. Execute `adb devices` e confira se o estado é `device`.
4. Abra um PowerShell na pasta de instalação e execute o comando abaixo. Confira o dispositivo e digite `SIM` para instalar o APK e registrar o aparelho neste perfil Windows.

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\Pair.ps1
   ```

5. Abra **Diamond Deck** pelo menu Iniciar. Clique duas vezes no ícone da bandeja ou abra [o editor local](http://127.0.0.1:18769/). Se a bandeja já estava aberta durante o pareamento, use **Reconectar**.
6. Em **Disposição → Telas e widgets**, crie uma tela e adicione seus primeiros widgets. Clique em **Enviar ao dispositivo** para salvar o layout no Windows e disponibilizá-lo no Android.

Para passar ao Wi-Fi, mantenha primeiro uma conexão USB funcional. No tablet, abra **Configurações → Ajustes do dispositivo**, marque **Aceitar Wi-Fi após parear por USB** e mantenha o PC e o aparelho na mesma rede local. A implementação atual aceita endereços do tablet na faixa `192.168.x.x` e tenta o USB antes do Wi-Fi. Se a conexão sem fio falhar, volte ao USB. [Solução de problemas](docs/solucao-de-problemas.md)

## Editor e aplicativo Android

- **Telas e widgets.** Crie, nomeie, reordene ou exclua telas. Em uma célula livre, use **Adicionar widget** e escolha a categoria. Arraste pela alça para mover e selecione o cartão para ajustar tamanho e opções. Cada tela tem três colunas e até 12 linhas no editor. Os tamanhos disponíveis dependem do widget e do espaço livre.
- **Prévia.** Use **Paisagem** ou **Retrato** e alterne **Reais quando disponíveis** e **Exemplo**. Widgets que dependem de integrações podem continuar exibindo o estado de conexão. Os cartões identificados como **Exemplo** exibem dados ilustrativos. Controles do computador podem executar ações reais.
- **Publicação.** O editor indica mudanças pendentes. Use **Enviar ao dispositivo** para gravar o layout. Um tablet com APK antigo pode receber somente os tipos compatíveis. Confira as mensagens do editor e compare o resultado no aparelho.
- **Tablet.** Alterne telas pela navegação do painel ou pela rotação automática. Em **Configurações → Orientação**, escolha automática, paisagem ou retrato. Em retrato, os cartões se reorganizam em até duas colunas e a tela pode ser rolada.
- **Tema e aparência.** Selecione Ametista, Oceano, Esmeralda, Âmbar, Carmim ou Grafite. A aparência pode seguir o sistema ou ficar fixa no modo claro ou escuro. Configure também a rotação e o intervalo em **Aplicativo**. As preferências salvas pelo editor seguem para o dispositivo conectado.
- **Sobre.** A seção **Aplicativo → Sobre o Diamond Deck** reúne versão, autoria, repositório e licenças. O Android tem uma seção **Sobre** em suas configurações. No Windows, o menu da bandeja também oferece acesso à página.

![Editor do Windows com as seis opções de tema](docs/imagens/editor-temas.png)

![Configurações e temas no aplicativo Diamond Deck para Android](docs/imagens/tablet-configuracoes.png)

As capturas foram feitas no editor atual e em um tablet físico com Android 4.0.3 e Diamond Deck 0.4.8. As prévias de layout usam dados de demonstração. [Prévia em retrato](docs/imagens/editor-retrato.png)

## Widgets e fontes de dados

| Categoria | Exemplos e origem |
| --- | --- |
| Sistema e hardware | Uso, temperatura quando disponível e histórico de CPU, GPU e RAM, discos, tempo ligado e processos. Leituras dependem do coletor Windows, dos sensores e do hardware. O histórico usa séries distintas para CPU, GPU e RAM. |
| Mídia e áudio | Faixa atual, capa, aplicativo de reprodução, controles de faixa e volume, microfone, saída de áudio, visualizador e letras sincronizadas. A disponibilidade depende da sessão de mídia, do dispositivo de áudio e dos metadados reportados pelo Windows. |
| Jogos | Jogo em execução, FPS, frametime e 1% low quando há dados suficientes. Captura via PresentMon ou CSV configurado. |
| Clima e ambiente | Condições atuais, previsão, chuva por hora, alertas do INMET para municípios configurados e umidade de um arquivo local. |
| Relógio e produtividade | Relógio, data, relógios mundiais, agenda do dia e calendário semanal. Os eventos dependem da conexão com o Google Calendar. |
| Casa inteligente | Cartões de entidades Home Assistant, incluindo controle de brilho e cor para luzes compatíveis e volume para reprodutores compatíveis. |
| Spotify | Faixa em reprodução, histórico recente, faixas e artistas em destaque, álbuns e músicas salvos e perfil conectado. |
| IA e limites | Janelas de uso e contadores de fontes compatíveis, além de relatórios opcionais de custos de API. [Guia de limites de IA](docs/limites-de-ia.md) |
| Atalhos | Botões individuais ou agrupados para aplicativos, URLs e ações do sistema. Use **Cadastro de atalhos** para gerenciar as opções oferecidas pelo editor. |

![Painel de sistema no tablet Android com CPU, GPU, memória, discos e tempo ligado](docs/imagens/tablet-sistema.png)

Títulos, capas e controles de mídia do Windows são independentes dos widgets da conta Spotify. Quando há busca de letras sincronizadas, o agente consulta o LRCLIB para a faixa identificada. A letra pode ficar indisponível quando não existe uma correspondência sincronizada. [LRCLIB](https://lrclib.net/)

## Configurar integrações

### Horário, clima e arquivos locais

1. Em **Dados → Horário**, defina o fuso principal, por exemplo `America/Sao_Paulo`.
2. Em **Dados → Clima**, busque a cidade ou informe latitude, longitude e fuso. A busca envia o nome informado ao Open-Meteo. Para alertas do INMET, informe o código IBGE de sete dígitos do município brasileiro.
3. Em **Dados → Relógios mundiais**, configure nomes e fusos das cidades. Se reordenar a lista, revise a cidade selecionada em cada widget.
4. Em **Dados → Arquivos locais**, informe os caminhos para uma fonte de umidade ou um CSV de jogos, se usar arquivos próprios. Em branco, a umidade usa `%LOCALAPPDATA%\DiamondDeck\indoor-humidity.txt` e a captura de jogos usa o modo automático.

### PresentMon

O agente inicia a captura automaticamente se o console PresentMon estiver disponível e encerra a captura ao sair. O instalador inclui essa ferramenta. Em desenvolvimento, execute `.\scripts\prepare-presentmon.ps1` para obter a versão verificada pelo empacotamento. Deixe o campo de CSV de jogos vazio para captura automática ou selecione um arquivo externo. Se o jogo aparece sem FPS, confira o estado em **Dados → Arquivos locais**, as permissões de rastreamento do Windows e eventuais capturas concorrentes.

### Google Calendar

1. No Google Cloud, habilite a Google Calendar API e configure a tela de consentimento. Crie uma credencial OAuth para **Aplicativo para computador** ou **Aplicativo da Web**. Para o tipo Web, registre `http://127.0.0.1:18769/` como URI de redirecionamento. [Google Cloud Console](https://console.cloud.google.com/)
2. No editor, abra **Conexões → Google Calendar**, selecione o JSON da credencial e autorize a conta no navegador do PC. Em um projeto externo no modo de teste, inclua sua conta na lista de usuários de teste.
3. Adicione **Agenda** ou **Agenda do dia** e publique a tela. A integração consulta a agenda principal em modo somente leitura, inclui ocorrências recorrentes e atualiza os eventos aproximadamente a cada minuto enquanto o agente está ativo. Se a autorização expirar, refaça a conexão no editor.

### Home Assistant

1. Crie um token de acesso de longa duração no perfil do Home Assistant e confirme que o Windows consegue acessar a URL do servidor.
2. Abra **Conexões → Home Assistant**, informe a URL e o token, conecte e salve a seleção de entidades.
3. Adicione um widget **Dispositivo Home Assistant**, selecione a entidade e publique. Uma entidade `light` pode oferecer brilho e seletor RGB. Uma entidade `media_player` compatível pode oferecer controle de volume. Os controles variam conforme os atributos da entidade.

### Spotify

1. Crie um aplicativo no painel de desenvolvedores do Spotify. Confira os requisitos de conta e o acesso de usuários nas configurações do aplicativo. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
2. Registre exatamente `http://127.0.0.1:18769/spotify/callback` como URI de redirecionamento.
3. Em **Conexões → Spotify**, informe o Client ID, use **Autorizar no Spotify** e conclua o fluxo no PC.
4. Adicione os widgets da categoria **Spotify** e publique. Os rankings usam os períodos e os dados de afinidade fornecidos pelo Spotify. Autorize novamente se a conexão deixar de atualizar.

### Atalhos e ações do Windows

Use **Atalhos → Cadastro de atalhos** para cadastrar ações e **Telas e widgets → Atalhos** para colocá-las no painel. Os atalhos de aplicativos Windows dependem do que está instalado e registrado no menu Iniciar. Site e Mapas aceitam HTTP e HTTPS. A câmera Android abre no próprio dispositivo. Os controles de suspender, reiniciar e desligar ficam desativados por padrão. Ao habilitá-los em **Computador → Energia do computador**, o tablet ainda pede confirmação para essas ações.

### Dados locais e credenciais

Layouts, preferências e dados de pareamento ficam no perfil Windows, em `%LOCALAPPDATA%\DiamondDeck`. Tokens de integrações e chaves opcionais de API são protegidos pelo Windows para o usuário atual. Use os comandos de autorização e revogação dos respectivos serviços para gerenciar o acesso. Em capturas de tela e relatórios públicos, omita tokens, dados de conta e conteúdo privado dos widgets.

## Desenvolvimento e testes

Use Node.js com npm, JDK 11, SDK .NET 10 e Android Platform Tools no Windows. Os scripts de compilação do Android preparam os utilitários necessários na pasta local `tools/`. Encerre a bandeja antes de substituir os executáveis Windows.

```powershell
npm.cmd ci
.\scripts\bootstrap-tools.ps1
.\build.ps1
.\scripts\build-windows.ps1
.\scripts\pair.ps1
.\scripts\start.ps1
```

| Comando ou saída | Finalidade |
| --- | --- |
| `build/tablet/DiamondDeck.apk` | APK compilado e assinado para Android. |
| `build/host/` e `build/desktop/` | Coletor e bandeja Windows. |
| `.\scripts\start.ps1` / `.\scripts\stop.ps1` | Inicia ou encerra o ambiente do repositório. Use `-NoTablet` para atuar somente no Windows. |
| `.\package.ps1` | Empacota os componentes compilados e gera o instalador em `dist/`. |
| `npm.cmd test` | Valida grade, temas, preferências, atalhos e integrações com testes automatizados. |
| `npm.cmd run test:portrait` / `npm.cmd run test:lyrics` | Valida reorganização em retrato e layout de letras no Android. |
| `npm.cmd run test:ui` | Exercita o editor com Microsoft Edge. Parte da suíte precisa do agente local ativo. |

Preserve a chave de assinatura do APK e seus dados protegidos em `%LOCALAPPDATA%\DiamondDeck` para poder atualizar a instalação Android com a mesma assinatura.

## Documentação e suporte

- [Arquitetura, fluxo de dados e pastas](docs/arquitetura.md)
- [Solução de problemas](docs/solucao-de-problemas.md)
- [Fontes de limites de IA e custos de API](docs/limites-de-ia.md)
- [Notas de versão](docs/versoes)
- [Relatar um problema no GitHub](https://github.com/itsmemaikon/diamond-deck/issues)

Ao relatar uma falha, inclua a versão do Diamond Deck, modelo e versão do Android, versão do Windows, conexão usada, passos para reproduzir e uma captura sem dados privados.

## Créditos

Criado por [@itsmemaikon](https://github.com/itsmemaikon). [Contribuidores do projeto](https://github.com/itsmemaikon/diamond-deck/graphs/contributors)

- Lucide e Bootstrap Icons fornecem ícones da interface. [Licença Lucide](licenses/LICENSE-Lucide) · [Licença Bootstrap Icons](licenses/LICENSE-Bootstrap-Icons)
- PresentMon coleta métricas de quadros no Windows. [Licença PresentMon](licenses/LICENSE-PresentMon)

As licenças acima acompanham a instalação Windows em `licenses/`. A distribuição também inclui os avisos de licença do Node.js e do .NET.
