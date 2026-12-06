# Tela de cadastro + retorno ao checkout

> Data: 06/12/2026. Branch: `feat/tela-de-cadastro`. Base: `main` (08eed1c).
> Implementa a tela de cadastro aprovada pelo Bruno (mockup
> `pagina-de-cadastro-orceifacil`, sem a seção "O que acontece depois do
> clique") e a sugestão C2 da auditoria da página principal
> (`docs/auditoria-pagina-principal.md` no repo do blog).

## O que mudou

### 1. Nova página `/auth/cadastro`
- `app/pages/auth/cadastro.vue` + `app/composables/pages/useSignupPage.ts`.
- Título "Crie sua conta grátis", subtítulo "Seu primeiro orçamento grátis,
  sem cartão de crédito.", chips "1º orçamento grátis" / "Sem cartão de
  crédito", botão grande **"Criar conta com Google" sempre liberado** — o
  aceite dos termos acontece no clique ("Ao continuar, você aceita os Termos
  de Uso e a Política de Privacidade"), sem checkbox travando o botão.
- Benefícios visíveis também no celular (lista compacta abaixo do botão; o
  painel lateral continua só no desktop, como no login).
- Logo no topo clicável para `https://orceifacil.com.br`, link "← Voltar
  para a página inicial" e "Já tem conta? Entrar" no rodapé (preserva o
  `?redirect=`).
- Login com Google é o mesmo popup de `useGoogleLogin` — o perfil é criado
  na primeira vez em `server/api/auth/google.get.ts`. Nada muda no OAuth.
- A página de login (`/auth/login`) continua como está, com o checkbox de
  termos — só passou a respeitar `?redirect=` também.

### 2. Destino pós-login: nunca painel vazio
- `app/composables/usePostAuthRedirect.ts` (novo): `resolvePostAuthRedirect()`
  aceita só caminhos internos da lista (`/dashboard`, `/onboarding`,
  `/orcamentos`, `/planos`, `/clientes`, `/catalogo`, `/agenda`,
  `/relatorios`, `/configuracoes`) e só as query keys `pack`, `checkout`,
  `new` e `utm_*`. Qualquer URL externa, `//` ou caminho fora da lista vira
  `null` (proteção contra open redirect).
- Depois do Google, conta nova vai para o `?redirect=` quando houver, ou
  para o onboarding. `useOnboardingPage.handleWizardFinish()` agora leva
  para o destino guardado ou para `/orcamentos?new=true` — que abre o
  assistente de IA para criar o primeiro orçamento (antes ia para
  `/dashboard`).
- `app/middleware/auth.global.ts`: (a) usuário logado que cai em `/auth/*`
  com `?redirect=` válido segue para o destino em vez do dashboard;
  (b) quando o middleware empurra um usuário com wizard incompleto para o
  onboarding, o destino original é guardado em `?next=` — sem isso, o
  retorno ao checkout se perdia aqui.

### 3. Retorno ao checkout (C2)
- Os botões "Comprar N Créditos" da landing (`LandingPricing.vue`) agora
  apontam para `/auth/cadastro?redirect=/planos?pack=<id>&checkout=1`
  (antes: `/auth/login`, sem retorno). O `pack.id` é o mesmo que `/planos`
  já envia ao checkout — nenhum preço ou catálogo mudou.
- `usePlanosPage.ts`: com `?pack=<id>&checkout=1`, mostra o banner "Você
  vai comprar: <nome> — <preço> · <créditos>" e inicia o checkout Stripe
  daquele pacote via o mesmo `handleAction()` de sempre. Se o pacote não
  existir ou o checkout falhar, o banner fica visível com "Continuar para o
  pagamento" (tentar de novo) e "Escolher outro pacote".
- `useAppUrl.getAppUrl()` ganhou um 2º parâmetro opcional de query params
  (o `redirect` vai codificado junto com o UTM, que continua sendo
  repassado da landing para o app).

### 4. Header e rodapé da landing
- `app/layouts/landing.vue`: "Entrar" virou secundário/discreto (usuário
  existente); o primário "Criar conta grátis" (no celular: "Começar grátis")
  leva para `/auth/cadastro` e aparece também no mobile — antes o header
  mobile não tinha CTA nenhum. O menu mobile tem os dois botões.
- Rodapé ganhou um bloco de conversão ("Seu próximo orçamento pronto em 2
  minutos." + "Criar conta grátis" + "Ver preços").
- Hero (`LandingHero.vue`) e CTA final (`LandingCTA.vue`) agora apontam
  para `/auth/cadastro` (antes: `/auth/login`) — o CTA mais visível da
  página não pode cair no beco sem saída do login.

## Fluxos

```
Novo visitante, botão de preço (Starter R$ 29):
  landing → /auth/cadastro?redirect=/planos?pack=<id>&checkout=1
  → Google → /planos?pack=<id>&checkout=1 → middleware → /onboarding?next=...
  → wizard → /planos?pack=<id>&checkout=1 → banner + Stripe

Novo visitante, CTA "Criar conta grátis":
  landing → /auth/cadastro → Google → /onboarding
  → wizard → /orcamentos?new=true (assistente de IA)

Visitante que já tem conta:
  landing → /auth/cadastro → "Entrar" → /auth/login?redirect=...
  → Google → destino (ou /dashboard)
```

## Como testar (preview Vercel da PR)

1. Abrir `https://<preview>/` (landing): header tem "Criar conta grátis"
   (azul) + "Entrar" discreto; no mobile o CTA aparece na barra.
2. Clicar "Comprar 10 Créditos" em Preços → abre
   `/auth/cadastro?redirect=/planos?pack=<id>&checkout=1`: título "Crie sua
   conta grátis", botão do Google liberado, benefícios visíveis no celular,
   logo leva para `https://orceifacil.com.br`.
3. Fazer login com Google (conta de teste) → cai no onboarding; concluir o
   wizard → cai em `/planos` com o banner "Você vai comprar: Pacote
   Starter — R$ 29,00 · 10 créditos" e é levado ao Stripe.
4. Repetir com conta já existente e wizard concluído: vai direto de
   `/auth/cadastro` para `/planos?pack=...&checkout=1` sem onboarding.
5. Testar URL maliciosa: `/auth/cadastro?redirect=https://evil.com` deve
   ignorar o destino e ir para o onboarding/dashboard.
6. Login antigo continua igual: `/auth/login` com checkbox e "Bem-vindo de
   volta!".

## Não validado

- Build (`npm run build`) e testes não foram rodados localmente — o clone
  local foi sinalizado pelo controle de segurança da VM, como nas PRs
  anteriores. A validação é o deploy de preview desta PR no Vercel.
- Fluxo OAuth do Google e checkout Stripe de ponta a ponta não foram
  testados (nenhum login ou compra real foi feito).
- Limitação conhecida, pré-existente: com os pacotes de fallback (sem dados
  do Stripe), `pro_pack` e `agency_pack` não têm preço mapeado em
  `server/api/stripe/checkout.post.ts` — o auto-checkout desses dois falha
  com "Pacote desconhecido" e o banner fica para tentar de novo. Com os
  dados reais do Stripe (produção), os 4 pacotes resolvem para `price_*` e
  passam pela verificação dinâmica. Nenhum preço ou catálogo foi alterado.
