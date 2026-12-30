# Arquitetura e pastas

[README em PT-BR](../README.md) · [README in English](../README.en-US.md)

## Componentes

| Pasta | Responsabilidade |
| --- | --- |
| `src/editor/` | Interface web local, estilos, widgets e temas. |
| `src/agent/` | Servidor HTTP local, conexão com Android, persistência e integrações com Windows e serviços externos. |
| `src/tablet/` | Aplicativo Android, manifesto e código Java. |
| `src/windows/collector/` | Coletor .NET de métricas e controles do Windows. |
| `src/windows/tray/` | Aplicativo da bandeja e atalhos. |
| `src/windows/installer/` | Instalador Windows e verificação do pacote. |
| `scripts/` | Compilação, geração de recursos, assinatura, pareamento e empacotamento. |
| `tests/` | Testes de validação, contraste, integração e interface. |
| `licenses/` | Licenças de terceiros. |
| `docs/imagens/` | Capturas do editor e do aplicativo usadas nos READMEs. |
| `build/` e `dist/` | Saídas locais geradas. Não são versionadas. |

## Fluxo de dados

1. O coletor .NET fornece métricas do PC e executa os controles solicitados pelo agente. O PresentMon e os módulos de integração fornecem dados adicionais.
2. O agente Node.js serve o editor HTTP somente no loopback do Windows, em `127.0.0.1:18769`. O navegador do PC consulta esse agente para carregar a configuração, exibir o status e salvar alterações.
3. O botão **Enviar ao dispositivo** grava as telas. O agente envia as telas e as leituras ao tablet conectado, filtrando tipos de widget que o aplicativo instalado ainda não suporta.
4. O aplicativo Android desenha as telas no Canvas. O layout em retrato reorganiza os cartões em até duas colunas. Os controles do painel enviam comandos ao agente, que verifica a sessão e aplica a ação correspondente.
5. O agente consulta os serviços externos e envia resultados aos widgets. As credenciais de Home Assistant, Spotify, Google Calendar e as chaves opcionais de API ficam protegidas no perfil Windows.

## Conexões

| Caminho | Implementação |
| --- | --- |
| Navegador do PC → agente | HTTP em `127.0.0.1:18769`, para edição, publicação e configuração. |
| Agente → tablet por USB | O ADB encaminha `tcp:18767` no PC para `tcp:18768` no Android. É o caminho inicial de pareamento e a primeira opção de reconexão. |
| Agente → tablet por Wi-Fi | Quando habilitado após o pareamento USB, o agente pode se conectar ao endereço local do tablet na porta `18768`. |

## Estado persistente no Windows

Os arquivos de execução ficam em `%LOCALAPPDATA%\DiamondDeck` para o usuário que iniciou o agente.

| Arquivo | Uso |
| --- | --- |
| `screens.json` | Telas publicadas, posições e opções de widgets. |
| `preferences.json` | Aparência, rotação, horário, clima e fontes locais. |
| `shortcuts.json` | Cadastro de atalhos. |
| `device.txt` e `wifi.txt` | Dispositivo pareado e endereço de rede, quando configurado. |
| `*.dpapi` | Credenciais ou dados protegidos pelo Windows. |
| `sign.p12` e `sign.dpapi` | Chave local de assinatura do APK e senha protegida, no ambiente de compilação. |

Preserve a chave de assinatura para instalar atualizações sobre o APK existente. Ao compartilhar logs e capturas, omita valores de credenciais e dados de pareamento.

## Caminhos de execução

Na árvore de desenvolvimento, `agent.cjs` na raiz inicia o código de `src/agent/`. O agente serve os arquivos de `src/editor/` diretamente. No pacote instalado, os componentes necessários são reunidos na pasta do aplicativo para execução independente do repositório.

Os scripts de compilação trabalham a partir da raiz do repositório. `build.ps1` e `package.ps1` são atalhos para os scripts correspondentes em `scripts/`.

## Renderização e testes

O editor constrói a prévia em HTML e CSS. O Android tem seu próprio renderizador em Java, com alvos acessíveis para os controles desenhados no Canvas. Alterações em widgets devem ser verificadas nos dois ambientes, em paisagem, retrato e com as paletas clara e escura ativas. No histórico de desempenho, CPU, GPU e RAM mantêm cores distintas para facilitar a leitura.

Os testes Node.js cobrem grade, contraste, preferências e integrações. A suíte de interface usa Edge e respostas simuladas em parte dos cenários. Os testes Java de retrato e letras verificam os algoritmos de layout. A verificação em hardware físico complementa esses testes para toque, legibilidade e diferenças entre aparelhos.
