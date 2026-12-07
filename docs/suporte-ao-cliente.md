# Suporte ao Cliente — chat + agente de triagem 24h + tickets

## O que é

- **Widget de chat** dentro do app (`app/components/support/SupportChatWidget.vue`,
  montado em `app/app.vue`): balãozinho no canto inferior direito, visível só
  para usuários logados dentro do app. O chat já nasce com o contexto do
  usuário (nome, e-mail e plano) — o cliente nunca precisa se identificar.
- **Agente de triagem 24h** (`server/services/SupportTriageService.ts`): tenta
  resolver dúvidas comuns na hora. Quando não resolve, ou o cliente pede um
  humano, cria o ticket e avisa o Bruno por e-mail.
- **Tickets** (`server/models/SupportTicket.ts`, MongoDB — o mesmo banco do app):
  resumo gerado pelo agente, categoria, prioridade, status
  (`aberto` / `em_andamento` / `resolvido`), usuário e conversa completa.
- **Fila de suporte** (`app/pages/admin/suporte.vue`, só para `role === 'admin'`):
  contadores por status, busca, detalhe da conversa, resposta ao cliente e
  mudança de status. A resposta é enviada por e-mail ao cliente (Resend) e
  aparece no chat dele dentro do app.

## Endpoints (todos serverless, stateless, sem streaming)

| Rota | Método | O que faz |
| --- | --- | --- |
| `/api/support/chat` | GET | Carrega a conversa aberta do usuário (1x ao abrir o widget) |
| `/api/support/chat` | POST | 1 mensagem → triagem → resposta (no máx. 1 chamada de LLM) |
| `/api/admin/support/tickets` | GET | Lista paginada da fila (filtro de status + busca) |
| `/api/admin/support/tickets/[id]` | GET | Detalhe do ticket |
| `/api/admin/support/tickets/[id]` | PATCH | Muda status / prioridade / categoria |
| `/api/admin/support/tickets/[id]/reply` | POST | Resposta do admin + e-mail ao cliente |

## Base de conhecimento

`server/utils/support-kb.ts` — respostas oficiais sobre: criar orçamento, aprovação
do cliente **por link (não PDF — o PDF é só um item extra após o aceite)**,
assinatura via e-mail, créditos e pacotes (Avulso R$ 5,99 = 1, Starter R$ 29 = 10,
Profissional R$ 69 = 30, Agência R$ 149 = 100), login com Google e cadastro em
`/auth/cadastro`. **Ao mudar o produto, atualize este arquivo junto** — o agente
só pode afirmar o que está escrito nele.

## O agente de IA é plugável (nada para configurar agora)

A triagem usa o `AIService` que o app já tem (cadeia DeepSeek → Gemini →
Cloudflare → OpenRouter). Se **nenhum** provedor estiver configurado, a chamada
falha rápido e o agente cai para a triagem por regras + FAQ — o chat continua
funcionando e resolvendo dúvidas comuns **sem custo nenhum**.

Para ligar o LLM depois, basta configurar no Vercel **uma** destas chaves
(produção) — sem mudar código:

- `GEMINI_API_KEY` (recomendado para começar: barato e já usado pelo app), ou
- `DEEPSEEK_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_KEY`

Flags `USE_GEMINI` / `USE_DEEPSEEK` / `USE_OPENROUTER` / `USE_CLOUDFLARE`
ligam/desligam cada provedor (padrão: ligados). O suporte **não consome
créditos do usuário** — o uso é só registrado no `AiUsageLog` (ação
`support-triage`).

## Por que não estoura a cota do Vercel Hobby

Limites do Hobby (sem pay-as-you-go — ao bater o teto, o recurso para):

- 100 GB de transferência/mês · 1M de invocações/mês · 4h de CPU ativa/mês ·
  360 GB-horas de memória provisionada/mês · máx. 300s por função.

O design respeita todos eles:

- **Sem polling, sem websocket, sem cron, sem job em background, sem
  streaming.** O widget busca o histórico 1x ao abrir e chama 1 endpoint por
  mensagem enviada. A fila do admin é carregada 1x por visita.
- **Funções curtas e stateless:** 1 invocação por mensagem; no máximo 1
  chamada de LLM por mensagem (limite de 1024 tokens de saída); rate limit de
  10 msg/min por IP no chat. Nada fica esperando — e é o tempo de espera que
  consome a memória provisionada (o recurso que esgota primeiro).
- **E-mails transacionais via Resend** (infra que o app já usa): 1 e-mail por
  ticket escalado (com trava `escalationEmailSentAt`) e 1 por resposta do
  admin. Sem chave do Resend, viram no-op e nada quebra.
- **Sem banco novo, sem dependência paga:** tickets no MongoDB existente.

Ordem de grandeza: com o volume atual, o suporte adiciona dezenas de
invocações por dia — fração desprezível de 1M/mês.

## Como testar (preview da Vercel)

1. Abra o preview, faça login com Google e entre no Dashboard: o balão de
   chat aparece no canto inferior direito.
2. Pergunte “como criar um orçamento?” → o agente responde com o fluxo certo.
3. Pergunte algo fora da base (“quero cancelar minha conta”) → o agente diz
   que encaminhou; confira o e-mail em `contato@orceifacil.com.br` e o ticket
   em `/admin/suporte`.
4. Em `/admin/suporte`, responda o ticket → o cliente recebe o e-mail e vê a
   resposta no chat; marque como resolvido.
5. Teste o botão “Falar com um atendente” no widget → deve abrir ticket e
   escalar direto, sem tentar resolver.
6. Como não-admin, abrir `/admin/suporte` deve negar acesso (403 / redirect).

## Ficou para depois

- WhatsApp como canal de suporte (o cliente já vive lá, mas sem o contexto do
  app o ticket nasce incompleto — fase 2).
- Lista “Meus tickets” para o usuário dentro do app (hoje ele acompanha tudo
  pelo próprio chat).
- Notificação em tempo real para o admin (hoje é e-mail; push/websocket
  custaria cota do Hobby).
- Anexos de imagem no chat.
