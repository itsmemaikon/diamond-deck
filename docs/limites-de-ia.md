# Limites de IA

Abra **Dados → Limites de IA** no editor para conectar as fontes. Em **Telas e widgets**, use **Adicionar widget → Inteligência artificial** para montar o painel e envie a tela ao dispositivo. As consultas são automáticas após a configuração.

## Fontes

- **ChatGPT / Codex** lê as janelas da conta Codex conectada. A cobertura depende do plano e dos dados retornados pelo Codex.
- **Claude** usa a barra de status do Claude Code. Ative a leitura no editor e faça uma interação no Claude Code. A leitura é atualizada quando o CLI fornece `rate_limits`. A configuração anterior é copiada antes da alteração. Uma barra personalizada existente é preservada.
- **GitHub Copilot** consulta o GitHub Billing pelo GitHub CLI autenticado, com permissão de leitura de plano. Ative a consulta no editor. Contas de organizações podem exigir relatórios administrativos próprios.
- **Gemini** consulta o Cloud Monitoring quando a opção Google Cloud está ativa e há um projeto e login gcloud configurados. A API informa requisições do projeto. Como alternativa, lê os contadores de tokens das sessões locais do Gemini CLI no mês UTC. Nenhuma dessas métricas representa a cota da assinatura Gemini.
- **Microsoft Copilot e Perplexity** não fornecem uma API pública de consulta das cotas pessoais usada por esta integração. Os widgets mostram indisponibilidade enquanto não houver uma fonte suportada. Não são solicitados cookies de sessão.

## Custos de API

OpenAI e Anthropic oferecem relatórios de custos de organização com chaves administrativas. Configure as chaves opcionais em Limites de IA. O Windows protege as chaves com DPAPI para o usuário atual. Os custos são exibidos com a identificação da API e do mês UTC. Esses valores são separados dos limites de assinaturas pessoais.

## Referências

- Claude Code: https://code.claude.com/docs/en/statusline
- GitHub Billing: https://docs.github.com/en/rest/billing/usage
- OpenAI: https://platform.openai.com/docs/api-reference/usage
- Anthropic: https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- Gemini CLI: https://github.com/google-gemini/gemini-cli
- Microsoft: https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/admin-settings/cost-management/usage-reports-overview
- Perplexity: https://docs.perplexity.ai/docs/getting-started/projects
