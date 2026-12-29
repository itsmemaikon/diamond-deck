# Arquitetura e pastas

## Componentes

| Pasta | Responsabilidade |
| --- | --- |
| `src/editor/` | Interface web local, estilos, widgets e temas. |
| `src/agent/` | Servidor local, comunicação com o tablet e integrações Windows e Home Assistant. |
| `src/tablet/` | Aplicativo Android, manifesto e código Java. |
| `src/windows/collector/` | Coletor .NET de métricas e controles do Windows. |
| `src/windows/tray/` | Aplicativo da bandeja e atalhos. |
| `src/windows/installer/` | Instalador Windows e verificação do pacote. |
| `scripts/` | Compilação, geração de recursos, assinatura, pareamento e empacotamento. |
| `tests/` | Testes de validação, contraste, integração e interface. |
| `licenses/` | Licenças de terceiros. |
| `build/` e `dist/` | Saídas locais geradas. Não são versionadas. |

## Fluxo de dados

1. O coletor .NET fornece métricas e executa os comandos permitidos pelo agente.
2. O agente serve o editor em `127.0.0.1:18769` e mantém a conexão autenticada com o tablet.
3. O editor salva a configuração no agente ao enviar uma tela.
4. O tablet desenha as telas recebidas e envia comandos ao agente.
5. A integração Home Assistant fica no agente. O token é protegido no Windows e não entra nas telas enviadas ao tablet.

## Caminhos de execução

Na árvore de desenvolvimento, `agent.cjs` na raiz inicia o código de `src/agent/`. O agente serve os arquivos de `src/editor/` diretamente. No pacote instalado, os componentes necessários são reunidos na pasta do aplicativo para execução independente do repositório.

Os scripts de compilação trabalham a partir da raiz do repositório. `build.ps1` e `package.ps1` são atalhos para os scripts correspondentes em `scripts/`.
