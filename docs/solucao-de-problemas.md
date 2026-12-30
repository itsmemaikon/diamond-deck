# Solução de problemas

[README em PT-BR](../README.md) · [README in English](../README.en-US.md)

## O editor não abre

- Verifique se o ícone Diamond Deck está na bandeja do Windows.
- Abra o menu do ícone e use **Reconectar**.
- Acesse [http://127.0.0.1:18769/](http://127.0.0.1:18769/) no navegador.
- Se os arquivos da interface estiverem desatualizados, pressione **Ctrl + F5**.
- No ambiente de desenvolvimento, use `.\scripts\start.ps1 -NoTablet` após compilar o Windows. Se a porta local estiver em uso, verifique se já há uma instância da bandeja ou do agente antes de iniciar outra.

## O dispositivo aparece desconectado

- Confira o cabo USB e a autorização de depuração USB.
- Execute `adb devices` e verifique se o estado é `device`.
- Confira se o aplicativo Android está aberto e use **Reconectar** na bandeja.
- Para um novo pareamento, execute `Pair.ps1` na instalação ou `scripts/pair.ps1` no repositório compilado.

| Resultado de `adb devices` | O que verificar |
| --- | --- |
| Sem dispositivo | Cabo com suporte a dados, porta USB, driver do aparelho no Windows e depuração USB habilitada. |
| `unauthorized` | Desbloqueie a tela do Android e aceite a autorização de depuração, se o aparelho apresentar a confirmação. |
| `offline` | Reconecte o cabo, abra o app e verifique novamente o estado do ADB. |
| Mais de um dispositivo | Durante o pareamento, deixe conectado somente o aparelho que será usado no Diamond Deck. |
| `device`, mas o painel está desconectado | Abra o Diamond Deck no Android e use **Reconectar** na bandeja. Confira se o dispositivo registrado é o aparelho conectado. |

## O Wi-Fi do painel não conecta

1. Confirme primeiro que o painel recebe dados por USB.
2. Com o cabo conectado, ative **Configurações → Ajustes do dispositivo → Aceitar Wi-Fi após parear por USB** no tablet.
3. Confira se os aparelhos estão na mesma rede e se ela permite comunicação entre clientes. A implementação atual usa um endereço do tablet na faixa `192.168.x.x`. Remova o cabo depois de ativar a opção para testar a conexão sem fio.
4. Se o IP do tablet mudar, retorne ao USB e atualize a configuração. O app precisa estar aberto para receber dados.

## O layout foi salvo, mas o tablet não mostra todos os widgets

- Confirme se você publicou a tela com **Enviar ao dispositivo**, se o tablet está online e se o painel aberto corresponde à tela editada.
- A prévia pode mostrar valores de demonstração. Verifique o modo de dados no editor e se a fonte do widget está configurada.
- Leia o aviso de incompatibilidade no editor e confira a versão em **Configurações → Sobre** no tablet. Um APK antigo pode receber só os tipos de widget que suporta.
- Compare a mesma orientação. Em retrato, os widgets são reorganizados e os cartões inferiores podem exigir rolagem.

## O APK não instala ou não atualiza

- **Falha no Android recente.** O APK mira a API 15 para manter o suporte a Android 4.0.3. Versões modernas do Android podem bloquear aplicativos com esse SDK-alvo.
- **Falha de assinatura na atualização.** Confira se o APK novo foi assinado com a mesma chave da versão instalada. Em builds locais, a chave e a senha protegida ficam em `%LOCALAPPDATA%\DiamondDeck`.
- **Falha no script de pareamento.** Confirme que existe um único dispositivo autorizado, que o APK está na pasta esperada e que o PowerShell localiza o `adb.exe`.

## O navegador do tablet não abre o GitHub

O painel roda nativamente e continua utilizável em dispositivos cujo navegador não carrega sites modernos. Abra o repositório ou a página **Sobre o Diamond Deck** no PC para consultar créditos e licenças. [Repositório no GitHub](https://github.com/itsmemaikon/diamond-deck)

## Métricas e mídia estão vazias

- **Temperatura ou GPU.** A leitura depende do sensor, do driver e do hardware. Confira se o coletor Windows está ativo e se outras métricas, como CPU e RAM, estão chegando.
- **Jogo sem FPS.** Abra **Dados → Arquivos locais** e confira o modo de captura. No automático, confirme que o PresentMon foi instalado e que o usuário pode acessar as sessões de rastreamento. No modo CSV, confira se o arquivo existe e se está sendo atualizado.
- **Controles de mídia indisponíveis.** Confirme que existe uma sessão de mídia ativa no Windows. Abra um aplicativo que exponha controles de reprodução ao sistema e inicie uma faixa.
- **Sem letras sincronizadas.** Confira se há faixa e artista identificados. O catálogo de letras pode não ter uma versão sincronizada para a gravação.

## O clima ou os alertas não aparecem

- Configure uma cidade, suas coordenadas e o fuso em **Dados → Clima**.
- Para alertas brasileiros, confira se o código IBGE contém os sete dígitos do município correto. Um município configurado pode passar períodos sem alertas.
- Para umidade interna, confira o arquivo indicado em **Dados → Arquivos locais** e se a fonte que o alimenta está atualizando o valor.

## O Home Assistant não conecta

- Confira a URL e se o servidor está acessível pelo Windows.
- Verifique se o token pertence a uma conta com acesso às entidades desejadas.
- Se o armazenamento seguro falhar, confira se o agente está sendo executado pelo mesmo usuário Windows.
- Evite compartilhar tokens ou arquivos da pasta `%LOCALAPPDATA%\DiamondDeck`.
- Após conectar, selecione as entidades, salve a seleção e associe cada widget à entidade correspondente.

## Spotify ou Google Calendar pede nova autorização

- Faça a autorização no navegador do Windows, com o agente aberto.
- No Spotify, confira o Client ID, o acesso da conta ao aplicativo e a URI exata `http://127.0.0.1:18769/spotify/callback`.
- No Google Calendar, confirme que a API está habilitada, que a conta é autorizada pelo projeto OAuth e que o JSON pertence à credencial correta. Se a credencial for Web, confira a URI `http://127.0.0.1:18769/`.
- Refazer a conexão pode resolver uma autorização expirada ou revogada. Retorne ao widget e aguarde o próximo ciclo de consulta.

## A compilação falha

- Confira se `node`, `npm.cmd`, `java`, `javac` e `dotnet` estão disponíveis.
- Execute `scripts/bootstrap-tools.ps1` para preparar os utilitários Android.
- Use o mesmo usuário Windows que criou a chave de assinatura do APK.
- Para o instalador, compile primeiro o aplicativo Android e os componentes Windows.

## Abrir um chamado

Informe as versões do Windows, do Android e do Diamond Deck, o modelo do aparelho, o tipo de conexão, os passos e o resultado esperado. Se houver mensagem de erro, copie apenas o trecho relevante e oculte identificadores, nomes de eventos e credenciais. [Issues do Diamond Deck](https://github.com/itsmemaikon/diamond-deck/issues)
