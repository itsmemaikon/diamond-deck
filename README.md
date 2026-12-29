# Diamond Deck

Painel personalizável para um tablet Android conectado ao Windows. O editor organiza telas e widgets. O agente Windows coleta dados e envia as telas ao tablet por USB ou pela rede local após o pareamento.

## Compatibilidade

- Android 4.0.3 e 4.0.4 são compatíveis com o requisito mínimo do APK.
- Em versões posteriores, a compatibilidade ainda precisa ser validada em cada aparelho. Android 14 ou superior pode bloquear a instalação por causa do SDK antigo.
- O aplicativo Windows é distribuído para Windows x64.

## Começar pelo instalador

1. Na seção **Releases** do GitHub, baixe o arquivo terminado em `Setup.exe` e abra-o no Windows.
2. Baixe o [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) para Windows. Extraia a pasta e adicione a pasta que contém `adb.exe` ao PATH do Windows. O ADB permite que o computador converse com o tablet.
3. No tablet, ative **Opções do desenvolvedor → Depuração USB**. Conecte-o por um cabo USB de dados e aceite a autorização exibida no tablet.
4. Na pasta instalada do Diamond Deck, clique na barra de endereço do Explorador de Arquivos, digite `powershell` e pressione Enter. Execute `powershell -ExecutionPolicy Bypass -File .\Pair.ps1` e confirme o dispositivo indicado. O script instala o aplicativo no tablet.
5. Abra **Diamond Deck** pelo menu Iniciar. Clique duas vezes no ícone da bandeja para abrir o editor.
6. No editor, crie uma tela, escolha widgets e clique em **Enviar ao tablet**.

O editor fica disponível em [http://127.0.0.1:18769/](http://127.0.0.1:18769/) enquanto o agente estiver ativo.

## Organizar as telas

- Em **Telas e widgets**, crie, renomeie ou exclua telas.
- Clique em **Adicionar widget** em uma célula livre. Escolha o tipo na lista agrupada e confirme a inclusão.
- Em **Atalhos**, escolha uma opção **Individual** para colocar um único atalho na tela. O widget **Atalhos** continua disponível para reunir vários botões.
- A coleção também oferece indicadores individuais de CPU, GPU e RAM, controles de áudio e brilho, data, hora e próximo evento.
- Arraste pela alça para mover um widget. Selecione-o para ajustar tamanho e posição.
- Cada tela comporta três colunas e até 12 linhas. Role verticalmente para acessar as linhas inferiores.
- Em **Aplicativo**, ajuste tema, aparência e rotação. As alterações salvas no editor são enviadas ao tablet conectado.
- Clique em **Enviar ao tablet** para salvar o layout no Windows e disponibilizá-lo ao tablet.

## Configurar cidade, horário e atalhos

1. Abra **Aplicativo → Dados e atalhos**.
2. Informe o fuso horário principal. Para o clima, digite sua cidade e clique em **Buscar cidade**.
3. Escolha o resultado com a região correta. A busca preenche latitude, longitude e fuso da previsão. Você também pode preencher esses campos manualmente.
4. Para receber alertas do INMET, informe o código IBGE de sete dígitos do município brasileiro. Sem o código, a previsão continua disponível.
5. Ajuste as cidades dos relógios mundiais, os intervalos e os links de Site e Mapas. Clique em **Salvar configurações**.
6. Se necessário, informe os caminhos completos dos arquivos de agenda, umidade e jogos. Deixe-os vazios para usar a pasta padrão.

A cidade do clima começa vazia quando não existe uma configuração anterior. A busca envia o nome informado ao Open-Meteo. Os links de Site e Mapas aceitam HTTP e HTTPS.

WhatsApp, Spotify, e-mail, calendário, Teams, Excel, Word, PowerPoint e câmera do Windows abrem aplicativos registrados no menu Iniciar. Instale o aplicativo desejado no Windows para usar o atalho. E-mail e calendário procuram os aplicativos do Windows e podem usar o Outlook quando necessário. O Terminal abre o Prompt de Comando. A câmera do tablet ou celular abre a câmera do próprio dispositivo Android e funciona sem conexão com o PC.

Os widgets individuais exibem um ícone ampliado e respondem ao toque em toda a área do cartão. Teams, Excel, Word e PowerPoint têm ícones próprios. Os ícones também aparecem no grupo de atalhos.

Os temas, a aparência e a rotação salvos no editor são enviados ao tablet conectado. Ao alterar a ordem das cidades dos relógios mundiais, confira as cidades selecionadas nos widgets.

Os controles de energia do PC ficam desativados por padrão. Se você os habilitar, o tablet ainda pedirá confirmação antes de suspender, reiniciar ou desligar o computador.

## Home Assistant

1. No Home Assistant, crie um token de acesso de longa duração no seu perfil.
2. No editor, abra **Conexões → Home Assistant**. Informe a URL do servidor e o token e clique em **Conectar**.
3. Selecione as entidades desejadas e salve a seleção. Adicione um widget **Dispositivo Home Assistant** e escolha a entidade.
4. Envie a tela ao tablet. Os controles disponíveis dependem do tipo de entidade.

O token é protegido pelo DPAPI do usuário Windows e não é enviado ao tablet. Prefira HTTPS. Use HTTP apenas em uma rede local confiável. Revogue o token no Home Assistant se necessário.

## Desenvolver a partir do código

No Windows, instale Node.js com npm, JDK 11, .NET SDK 10 e Android Platform Tools. Para compilar o APK, os utilitários Android são preparados pelo script de ferramentas.

Antes de recompilar os componentes Windows, encerre o aplicativo pelo menu da bandeja para liberar os executáveis.

No PowerShell, na raiz do repositório

```powershell
npm.cmd ci
.\scripts\bootstrap-tools.ps1
.\build.ps1
.\scripts\build-windows.ps1
.\scripts\start.ps1
```

O APK é gerado em `build/tablet/`. O coletor e a bandeja ficam em `build/host/` e `build/desktop/`. Para parear pelo código-fonte, execute `scripts/pair.ps1`. Para gerar o instalador, execute `package.ps1` após compilar os componentes. Os arquivos finais ficam em `dist/`.

O APK usa uma chave de assinatura local em `%LOCALAPPDATA%\DiamondDeck`. Preserve essa chave para instalar atualizações sobre o aplicativo existente. Não publique chaves, tokens ou dados dessa pasta.

## Testes

```powershell
npm.cmd test
```

Os testes de navegador usam o Microsoft Edge instalado e o editor local ativo. Para executá-los, use `npm.cmd run test:ui`. Eles usam layouts simulados e não enviam comandos a dispositivos.

## Mais informações

- [Arquitetura e pastas](docs/arquitetura.md)
- [Solução de problemas](docs/solucao-de-problemas.md)

O projeto usa ícones Lucide. A licença está em `licenses/LICENSE-Lucide`.
