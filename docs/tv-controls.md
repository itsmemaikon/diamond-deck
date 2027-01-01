# Controles de TV no Home Assistant

O widget de um media player pode exibir um menu de controles de TV. No Windows, crie `%LOCALAPPDATA%\DiamondDeck\tv-control.json` com os dados do seu equipamento. O arquivo é local e deve ficar fora do Git.

```json
{
  "entity": "media_player.tv",
  "mac": "02:00:00:00:00:01",
  "ip": "192.0.2.10"
}
```

Substitua os valores pelos da sua TV. Reinicie o Diamond Deck após alterar o arquivo. O computador Windows precisa estar na rede local da TV para enviar Wake-on-LAN. Habilite a opção de ligar pela rede na TV.

Os demais controles chamam scripts do Home Assistant com os seguintes IDs. Crie os scripts com as ações adequadas ao seu aparelho.

- `script.diamond_tv_desligar`
- `script.diamond_tv_volume_mais` e `script.diamond_tv_volume_menos`
- `script.diamond_tv_tv` e `script.diamond_tv_hdmi`
- `script.diamond_tv_netflix`, `script.diamond_tv_youtube`, `script.diamond_tv_prime`, `script.diamond_tv_disney` e `script.diamond_tv_hbo`

Selecione a entidade da TV em um widget Dispositivo Home Assistant e publique o layout. O menu aparece no cartão existente.