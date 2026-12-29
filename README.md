<p align="center"><img src="logo.png" width="104" alt="Logo Diamond Deck"></p>

# Diamond Deck

Transforme um tablet Android antigo em um painel de controle para o Windows. O projeto nasceu para um Multilaser Diamond de 800 × 480 com Android 4.0.3. O PC coleta os dados e processa as capas. O aplicativo desenha os widgets no tablet e envia os toques ao computador.

**[Baixar a versão 0.1.0](https://github.com/itsmemaikon/diamond-deck/releases/tag/v0.1.0)** · [Instalação](#instalação) · [Compilação](#compilação)

![Prévia ilustrativa com gráficos de CPU e GPU, relógio, player e cotas de IA](inicio.png)

*A imagem mostra o editor com dados de demonstração. Os indicadores no tablet dependem das fontes disponíveis no PC.*

## O que funciona

- Nove páginas com navegação lateral e por gestos. Editor de blocos para Início e Meu painel.
- Uso de CPU e GPU, histórico, processos e temperaturas quando os sensores fornecem dados.
- Mídia do Windows com capa, reprodução, volume e posição quando a sessão permite.
- Atalhos predefinidos, microfone, saída de áudio, calendário, previsão de Joinville e cotas disponíveis no PhoneBox.
- USB e Wi-Fi após o pareamento inicial. O app ocupa a área disponível acima da barra do Android.

No Diamond de teste, a tela inicial usou aproximadamente 6 a 7 MiB de PSS, medidos com dumpsys meminfo. O APK assinado tem cerca de 98 KB. A versão 0.1.0 aparece como 0.1 no Android.

## Instalação

Requisitos do ambiente de referência

- Windows x64 com [Node.js](https://nodejs.org/) 22 instalado no caminho padrão, npm e PowerShell 7.
- [PhoneBox](https://github.com/ersinkoc/phonebox) no PC, testado com o agente 0.13.8 na porta local 8765. O APK original do PhoneBox não é necessário.
- [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) no PATH ou instalado pelo WinGet. Um único tablet com depuração USB e cabo de dados.

1. Baixe o arquivo Windows ZIP e o APK na [release](https://github.com/itsmemaikon/diamond-deck/releases/tag/v0.1.0). Compare os hashes com SHA256SUMS.txt usando `Get-FileHash`. O executável do Windows não tem assinatura Authenticode.
2. Extraia o ZIP para uma pasta permanente. Coloque `DiamondDeck.apk` ao lado de `DiamondDeck.exe`.
3. Inicie o PhoneBox. No PowerShell, abra a pasta extraída e execute os comandos abaixo. Confirme o identificador do tablet que você reconhece.

```powershell
npm.cmd ci --omit=dev
./Pair.ps1
./DiamondDeck.exe
```

4. Dê dois cliques no diamante da bandeja para abrir o [editor local](http://127.0.0.1:18769/). Escolha os blocos e clique em **Enviar ao Diamond**. O editor mostra dados fictícios. Só o layout é enviado.
5. Para iniciar com o Windows, crie um atalho do executável em `shell:startup`. A abertura automática no tablet pode ser desativada em Configurações.

## Conexão e privacidade

Faça o primeiro pareamento em um PC e tablet de confiança. O dispositivo pareado pode controlar o computador. O agente Windows usa o servidor local do PhoneBox. O tablet recebe mensagens autenticadas com SecretBox após o vínculo USB. Não compartilhe a pasta de perfil `%LOCALAPPDATA%\DiamondDeck`, que contém o segredo de pareamento.

O Wi-Fi é opcional. Com o cabo conectado, ative **Aceitar Wi-Fi após parear por USB** nas configurações do tablet. Use apenas uma rede local confiável. A versão inicial lê o IP da interface wlan0 em redes 192.168.x.x e aceita um tablet por perfil. Se o endereço mudar, reconecte o cabo e desative e reative a opção. Não exponha as portas à internet.

## Limitações da primeira versão

- O projeto usa as interfaces locais do PhoneBox. Mudanças no agente podem afetar os comandos e os indicadores.
- O clima vem do [Open-Meteo](https://open-meteo.com/) e está configurado para Joinville. A agenda usa eventos do PhoneBox. Não há login próprio do Google.
- A integração RGB não foi implementada. Brilho, temperatura e cotas dependem do hardware e dos serviços. Um traço indica ausência de leitura.
- As ações de energia dependem de permissão no PhoneBox e confirmação no tablet. Não foram testadas em hardware real.
- O APK é voltado ao Android 4.0.3, API 15. Outros modelos e versões não foram validados.

## Compilação

No Windows x64 com JDK 11, PowerShell 7, Node 22, .NET Framework 4.x e o compilador C# do Windows, execute na raiz do repositório

```powershell
npm.cmd ci
./Tools.ps1
node icons.cjs
./tray.ps1
./build.ps1
```

O script Tools baixa as ferramentas de compilação e valida SHA-256. O build gera uma chave de assinatura local na primeira execução. Guarde-a para atualizações do mesmo APK. Uma instalação assinada por outra chave não pode atualizar o APK desta release diretamente.

## Créditos

[Lucide](https://lucide.dev/) fornece os ícones de interface, com [licença incluída](LICENSE-Lucide). O projeto usa [Sharp](https://sharp.pixelplumbing.com/), [TweetNaCl.js](https://github.com/dchest/tweetnacl-js) e [TweetNaCl Java](https://github.com/InstantWebP2P/tweetnacl-java). O PhoneBox é um projeto independente.
