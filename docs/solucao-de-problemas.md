# Solução de problemas

## O editor não abre

- Verifique se o ícone Diamond Deck está na bandeja do Windows.
- Abra o menu do ícone e use **Reconectar**.
- Acesse [http://127.0.0.1:18769/](http://127.0.0.1:18769/) no navegador.
- Se os arquivos da interface estiverem desatualizados, pressione **Ctrl + F5**.

## O tablet aparece desconectado

- Confira o cabo USB e a autorização de depuração USB.
- Execute `adb devices` e verifique se o estado é `device`.
- Confira se o aplicativo do tablet está aberto e use **Reconectar** na bandeja.
- Para um novo pareamento, execute `Pair.ps1` na instalação ou `scripts/pair.ps1` no repositório compilado.

## O Home Assistant não conecta

- Confira a URL e se o servidor está acessível pelo Windows.
- Verifique se o token pertence a uma conta com acesso às entidades desejadas.
- Se o armazenamento seguro falhar, confira se o agente está sendo executado pelo mesmo usuário Windows.
- Evite compartilhar tokens ou arquivos da pasta `%LOCALAPPDATA%\DiamondDeck`.

## A compilação falha

- Confira se `node`, `npm.cmd`, `java`, `javac` e `dotnet` estão disponíveis.
- Execute `scripts/bootstrap-tools.ps1` para preparar os utilitários Android.
- Use o mesmo usuário Windows que criou a chave de assinatura do APK.
- Para o instalador, compile primeiro o tablet e os componentes Windows.
