# Auditoria da interface

Este documento registra uma rodada de auditoria e o estado observado naquela ocasião. Para instalação e recursos atuais, consulte o [README](../README.md).

## Correções implementadas

O editor passou a oferecer seleção de atalho individual, indicação de alterações pendentes, tokens de tema nos controles, limites de tamanho e prévia em retrato. Leituras disponíveis alimentam parte da prévia e os cartões ilustrativos recebem identificação. A interface informa incompatibilidades detectadas no tablet.

O Android ganhou controles acessíveis sobre o Canvas e usa o horário do agente com o deslocamento atualizado de São Paulo. A agenda semanal usa o índice do widget para preservar a seleção ao movê-lo.

A validação em tablet físico, incluindo TalkBack e a comparação visual das duas orientações, permanece pendente.

## Escopo e validação

Varredura do editor, das 15 áreas de configuração, dos widgets e dos caminhos de renderização Android em paisagem e retrato. A navegação foi exercitada no Edge com respostas simuladas. Foram examinados os tipos de widget de 0 a 72, incluindo tipos legados, e os seis temas nos modos claro e escuro. `npm test` e `npm run test:portrait` passaram.

O tablet físico não foi validado. A tentativa de consultar o ADB não terminou. A correspondência com o Android foi examinada no código Java e nos testes de layout, sem inspeção visual no aparelho. O agente local também não respondeu à consulta inicial. A auditoria não alterou o aplicativo.

## Prioridade alta

| Área | Evidência | Correção recomendada |
| --- | --- | --- |
| Atalho individual | Ao adicionar o tipo 16, o editor não oferece seleção de ação. A prévia mostra Calculadora por padrão. O tablet interpreta a opção como ID de atalho e usa o catálogo de atalhos. [Editor](../src/editor/deck.js#L793) · [Tablet](../src/tablet/java/Deck.java#L858) | Adicionar seletor de atalho com nome e ícone do cadastro, incluindo personalizados. Usar o mesmo ícone e a mesma apresentação na prévia. |
| Temas do editor | A prévia muda de paleta, mas a barra lateral e vários campos de configuração mantêm fundos e bordas fixos. A cor de fundo da navegação permaneceu idêntica nos 12 ensaios. [CSS](../src/editor/index.html#L129) | Aplicar os tokens da paleta aos controles, estados de foco, seleção e mensagens do editor. Verificar contraste dos elementos fora da prévia nos 12 cenários. |
| Edição de telas | As alterações de layout ficam na memória até o envio. Não há aviso de saída com alterações pendentes. [Publicação](../src/editor/deck.js#L972) | Indicar alterações pendentes e avisar antes de sair ou recarregar. Mostrar claramente o resultado do salvamento e o estado de entrega ao tablet. |
| Acessibilidade do tablet | O painel desenha controles em Canvas e registra áreas de toque por `Hit`. Não há implementação de nós de acessibilidade no painel. [Canvas](../src/tablet/java/Deck.java#L253) | Expor controles, nomes, estados e ações ao TalkBack por nós virtuais ou componentes acessíveis. Validar navegação e alvos de toque no aparelho. |

## Prioridade média

| Área | Evidência | Correção recomendada |
| --- | --- | --- |
| Correspondência de widgets | Muitos cartões do editor usam números e textos ilustrativos, enquanto o tablet consulta leituras reais e estados de indisponibilidade. CPU, GPU, RAM, IA, clima e mídia são exemplos. [Prévia](../src/editor/deck.js#L49) | Oferecer prévia com dados reais quando disponíveis e alternância para exemplos identificados. Compartilhar casos de teste de conteúdo e estado com o Android. |
| Tamanho e posição | O editor permite escolher qualquer tamanho livre de até 3 × 2 células, independentemente do tipo. Diversos desenhos Android usam coordenadas e alturas próprias. [Seletor](../src/editor/deck.js#L770) · [Desenho](../src/tablet/java/Deck.java#L858) | Definir tamanhos mínimos por widget ou layouts compactos explícitos. Testar cada tamanho permitido em ambos os renderizadores, com textos longos. |
| Conexão e compatibilidade | O agente pode filtrar tipos que uma versão antiga do tablet não suporta. O editor não apresenta essa lista de exclusões nesse fluxo. [Agente](../src/agent/agent.cjs#L105) | Informar quais widgets não serão entregues e qual atualização é necessária. Mostrar última entrega confirmada. |
| Clima e alertas | O alerta meteorológico de exemplo mostra tempestade e prazo fixo. A chuva por hora usa amostras repetidas e uma área com rolagem. [Prévia](../src/editor/deck.js#L422) | Identificar exemplos no próprio cartão e cobrir ausência de cidade, alertas reais e falha de consulta. Verificar indicação de rolagem e paginação no tablet. |
| Agenda | A seleção da semana usa índice do widget na prévia e posição no tablet. Alterações de posição podem mudar a seleção associada. [Editor](../src/editor/deck.js#L85) · [Tablet](../src/tablet/java/Deck.java#L1756) | Definir identidade estável ou reiniciar a seleção ao mover widgets. Testar eventos de dia inteiro, fuso e virada de dia. |
| Retrato | O tablet reorganiza widgets em até duas colunas e usa navegação própria. A prévia do editor permanece em 800 × 480. [Retrato](../src/tablet/java/Deck.java#L716) | Adicionar prévia de retrato e validar rolagem, navegação e ordem dos cartões com o mesmo algoritmo de reorganização. |

## Revisão por área

| Área | Pontos a tratar ou validar |
| --- | --- |
| Telas e widgets | Seleção do atalho individual, alterações pendentes, limites de tamanho, arrastar e navegação por teclado. |
| Cadastro de atalhos | Aplicar tokens aos campos, seletor de arquivo e estados de seleção. Validar nomes longos e ícones personalizados no tablet. |
| Home Assistant | Mostrar estados desconectado, entidade removida, erro de leitura e confirmação de controles com o tema ativo. |
| Spotify | Testar autorização expirada, ausência de capa e nomes longos em listas e detalhes. |
| Google Calendar | Validar autorização, sincronização, eventos longos e de dia inteiro, contagem e troca de dia. |
| Horário e relógios mundiais | Validar fuso inválido e preservação das cidades selecionadas após reordenação ou remoção. O formulário já alerta sobre a ordem. |
| Clima | Identificar dados de exemplo e testar busca sem resultados, coordenadas e alertas INMET. |
| Arquivos locais | Verificar mensagens de captura PresentMon sem permissão, ausente e usando CSV. |
| Limites de uso e de IA | Verificar fontes indisponíveis e leituras antigas em todos os provedores. Evitar que exemplos sejam confundidos com cotas reais. |
| Tema e aparência | Propagar a paleta aos controles externos à prévia e conferir claro, escuro e sistema. Preservar cores distintas para CPU, GPU e RAM no histórico. |
| Rotação de páginas | Testar pausa, intervalo e navegação com foco de teclado e durante a edição. |
| Controles e energia do computador | Conferir mensagens de execução, indisponibilidade USB e confirmação de ações de energia. |
| Sistema e hardware | Testar histórico, sensores, discos, processos e valores ausentes em tamanhos compactos. A lista de processos tem rolagem interna. |
| Mídia e áudio | Conferir controles, saída, volume, letras e visualizador com reprodução ausente ou interrompida. |
| Jogos | Validar captura FPS, frametime e 1% low quando não há sessão ou captura disponível. |
| Atalhos e ações | Conferir ícones e rótulos entre prévia e tablet, inclusive atalhos removidos e ações de energia desabilitadas. |

Os itens de validação desta última tabela são cenários recomendados para testes adicionais. A auditoria automatizada com dados simulados não comprova funcionamento das integrações reais.
