# Web App Client (`apps/client`) – Portal do Comprador Final (PF & PJ)

Aplicação focada na jornada completa do **comprador final** — seja **Pessoa Física (PF)** ou **Pessoa Jurídica (PJ)** — unindo a vitrine pública à área autenticada do comprador: cadastro cadastral/fiscal, solicitações de cotação (RFQ), recebimento e aprovação de orçamentos, lista de favoritos, carrinho de compras, carteira digital (saldo, cashback e limite de crédito/faturado) e acompanhamento de pedidos.

> [!IMPORTANT]
> **Relação entre os Apps do Ecossistema INCOMTEC:**
> - **`apps/client` (Vitrine + Portal do Comprador):** Descoberta de produtos, busca técnica por Part Number/SKU, e toda a área operacional do cliente final (PF/PJ) — cadastro completo, gestão de cotações e orçamentos, favoritos, carrinho, carteira/crédito, checkout e pós-venda.
> - **`apps/admin` (Central de Comando):** Backoffice interno para precificação de cotações, aprovação de crédito PJ, gestão de estoque, faturamento e logística.

**Stack:** Next.js 16+ (App Router, Turbopack) · React · TypeScript · Tailwind CSS v4 · `lucide-react` · `react-hook-form` + `zod` · `@tanstack/react-table` · `sonner` · Firebase (Auth, Firestore, Storage).

---

## 1. Inteligência de Mercado & Comportamento do Comprador (Brasil 2025/2026)

O desenho de produto, UX e meios de pagamento do `apps/consumer` baseia-se no comportamento real do comprador brasileiro nos cenários **B2C** e **B2B**:

### 1.1. Perfil Híbrido (PF e PJ no mesmo fluxo)
- **Comprador PF (Técnico, Maker, Profissional Autônomo):** Busca **fricção zero**, aprovação instantânea, checkout rápido no celular e entrega expressa.
- **Comprador PJ (Engenheiro, Comprador Corporativo, Manutenção/MRO):** Cerca de **70% da jornada** é feita em autoatendimento antes de falar com um vendedor. Exige agilidade na cotação online, emissão de Nota Fiscal (NF-e) com dados fiscais corretos (CNPJ, IE, endereço de entrega vs. faturamento) e rastreabilidade para o departamento financeiro.

### 1.2. Preferências de Pagamento e Crédito
- **Pix (Instantâneo, Automático e Parcelado):** Meio preferido no B2C pela velocidade e descontos à vista. No B2B, ganha força para liberar pedidos urgentes (peças de reposição/máquina parada).
- **Boleto Faturado (D+30 / D+60) e Boleto Híbrido (com QR Code Pix):** O ecossistema B2B brasileiro ainda opera majoritariamente (60%–80%) via boleto por questões de **compliance bancário, conciliação contábil e integração com ERPs**. O **Boleto Híbrido** une o melhor dos dois mundos: mantém a estrutura contábil do boleto com a liquidação rápida do Pix.
- **Cartão de Crédito (Parcelamento):** Essencial para ticket médio alto no PF e compras emergenciais no PJ.
- **Carteira Digital & Limite de Crédito (Embedded Finance):** Compradores recorrentes valorizam ter **saldo em carteira** (reembolsos rápidos, cashback, pré-pago) e **limite de crédito pré-aprovado** (faturado PJ) visível em tempo real no checkout.

---

## 2. Arquitetura de Páginas (`apps/consumer`)

### 2.1. Dashboard do Comprador (`/`)
**Acesso:** Autenticado (redireciona para `/entrar` se não logado)
- **Visão Geral:** Saudação personalizada (Nome / Razão Social), badge de status cadastral (PF Verificado ou PJ Aprovado para Faturamento).
- **Cards de Resumo Rápido:**
  - Cotações em aberto / Orçamentos aguardando aprovação (com alerta de validade).
  - Pedidos em andamento (status logístico).
  - Saldo disponível na Carteira + Limite de Crédito PJ disponível.
  - Atalhos rápidos: "Nova Cotação (RFQ)", "Meus Favoritos", "Ir para o Carrinho".
- **Feed de Atividades Recentes:** Notificações de orçamentos respondidos pelo admin, alterações de status de pedido e créditos liberados.

### 2.2. Autenticação e Onboarding (`/entrar`, `/cadastro`, `/recuperar-senha`)
**Acesso:** Público
- **Login:** E-mail/senha, Login Social (Google/Microsoft) e Link Mágico.
- **Cadastro Guiado PF ou PJ:**
  - Seletor claro: **"Para mim (Pessoa Física)"** vs **"Para minha empresa (Pessoa Jurídica)"**.
  - **PF:** Nome completo, CPF (validado via Zod), telefone/WhatsApp, CEP com preenchimento automático.
  - **PJ:** CNPJ (com consulta automática de Razão Social, Nome Fantasia e Endereço), Inscrição Estadual (ou Isento), nome do responsável/comprador, cargo/setor.
- **Aceite LGPD:** Termos de uso e preferências de comunicação.

### 2.3. Perfil, Empresa & Endereços (`/perfil`)
**Acesso:** Autenticado
- **Dados Cadastrais & Fiscais:** Edição de dados pessoais/empresariais, upload de documentos (Cartão CNPJ, Contrato Social) para aumento de limite de crédito.
- **Gestão de Endereços:** Múltiplos endereços (Sede/Faturamento, Almoxarifado, Obra/Entrega) com definição de endereço padrão.
- **Segurança:** Alteração de senha, sessões ativas e autenticação em duas etapas (2FA).

### 2.4. Cotações & Orçamentos (`/cotacoes`, `/cotacoes/nova`, `/cotacoes/[id]`)
**Acesso:** Autenticado
- **Listagem de Cotações (`/cotacoes`):** Abas por status (`Rascunho`, `Enviadas / Em Análise`, `Orçamento Recebido`, `Aprovadas`, `Expiradas`).
- **Nova Cotação / RFQ (`/cotacoes/nova`):**
  - Adição de itens por busca de SKU/Part Number ou inclusão manual de item especial (não catalogado).
  - Upload de lista de materiais (**BOM** em CSV/Excel) ou anexo de projeto/PDF.
  - Definição de quantidade desejada, prazo alvo de entrega e observações técnicas.
- **Detalhe do Orçamento Recebido (`/cotacoes/[id]`):**
  - Comparativo: Preço unitário ofertado, descontos por volume, frete, prazo de entrega e **data de validade da proposta**.
  - **Ações do Comprador:**
    - **Aprovar e Converter em Pedido:** Envia os itens direto para o Checkout com os preços travados da cotação.
    - **Solicitar Revisão / Contraproposta:** Campo de mensagem direta com o vendedor/admin.
    - **Baixar PDF da Proposta:** Documento formal para aprovação interna da diretoria/financeiro.

### 2.5. Lista de Favoritos (`/favoritos`)
**Acesso:** Autenticado
- **Grade/Lista de Produtos Salvos:** Exibe foto, Part Number (MPN), preço atual, disponibilidade em estoque.
- **Listas Customizadas (Pastas/Projetos):** Ex.: *"Painel Elétrico Linha 2"*, *"Manutenção Preventiva"*.
- **Ações em Massa:** Selecionar múltiplos favoritos e clicar em **"Adicionar ao Carrinho"** ou **"Solicitar Cotação em Lote"**.

### 2.6. Carrinho de Compras (`/carrinho`)
**Acesso:** Autenticado (com mescla automática de itens anônimos vindos do `apps/client`)
- **Tabela de Itens:** Part Number, quantidade com validação de MOQ/múltiplos, preço unitário dinâmico (recalcula automaticamente ao atingir faixas de volume).
- **Simulador de Frete:** Cálculo por CEP com opções (Expresso, Transportadora, Retirada).
- **Cupom / Crédito:** Campo para cupom promocional e pré-visualização de uso de saldo da Carteira.
- **Conversão Híbrida:** Botão **"Finalizar Compra"** e botão secundário **"Converter Carrinho em Cotação (RFQ)"** (ideal quando o comprador precisa de aprovação financeira antes de pagar).

### 2.7. Checkout & Pagamento (`/checkout`)
**Acesso:** Autenticado
- **Passo 1 – Entrega & Faturamento:** Seleção de endereço de entrega e confirmação dos dados para emissão da NF-e.
- **Passo 2 – Forma de Pagamento (Pagamento Seguro):**
  - **Pix Instantâneo:** QR Code + Copia e Cola com confirmação em tempo real e desconto à vista.
  - **Boleto Bancário / Boleto Híbrido:** Pagamento à vista com registro bancário.
  - **Cartão de Crédito:** Parcelamento transparente.
  - **Saldo da Carteira Digital:** Pode ser usado integralmente ou combinado (ex.: pagar parte com saldo + restante no Pix/Cartão).
  - *(Nota: funcionalidades de faturamento a prazo permanecem reservadas para ativação futura no backoffice e não devem ser prometidas na comunicação pública inicial.)*
- **Passo 3 – Confirmação:** Resumo do pedido, número de protocolo e link para acompanhamento.

### 2.8. Carteira Digital & Crédito (`/carteira`)
**Acesso:** Autenticado
- **Saldo Disponível:** Valor em reais (proveniente de estornos, cashback ou depósitos pré-pagos).
- **Limite de Crédito PJ (Faturado):** Barra de progresso mostrando `Limite Total`, `Utilizado em Faturas Abertas` e `Disponível para Novas Compras`.
- **Extrato Financeiro:** Histórico detalhado de entradas, saídas, faturas a vencer e boletos disponíveis para 2ª via.
- **Solicitar Análise/Aumento de Crédito:** Formulário rápido para envio de balanço/documentos ao Admin.

### 2.9. Meus Pedidos (`/pedidos`, `/pedidos/[id]`)
**Acesso:** Autenticado
- **Histórico de Pedidos:** Filtros por período, status e número do pedido.
- **Rastreamento:** Linha do tempo visual (`Pedido Recebido` → `Pagamento Confirmado` → `Em Separação` → `Faturado / NF-e Emitida` → `Em Transporte` → `Entregue`).
- **Documentos Fiscais:** Download direto de **DANFE (PDF)** e **XML da NF-e**, além de 2ª via de boleto.
- **Recompra Rápida:** Botão **"Comprar Novamente"** que joga todos os itens do pedido de volta para o carrinho.

---

## 3. Módulos Compartilhados & Arquitetura Técnica

Para manter consistência com `apps/client` e `apps/admin`, o `apps/consumer` reutiliza os tipos canônicos de `types/`:
- `types/auth`: Sessão, perfil PF/PJ, roles.
- `types/customers`: Dados fiscais, endereços, limites de crédito.
- `types/quotes`: Estrutura de RFQ, itens cotados, contrapropostas, validade.
- `types/cart`: Carrinho, itens, cálculo de faixas de preço.
- `types/finance`: Carteira, transações, faturas, boletos híbridos/Pix.
- `types/orders`: Pedidos, rastreamento, NF-e.

### Módulos Internos Recomendados em `apps/consumer/src/`
1. `lib/firebase.ts`: Singleton Firebase (Auth, Firestore, Storage).
2. `contexts/AuthContext.tsx`: Gerenciamento de sessão, perfil PF/PJ e proteção de rotas.
3. `services/quoteService.ts`: CRUD de RFQs, upload de BOM e aprovação de orçamentos.
4. `services/walletService.ts`: Consulta de saldo, extrato e limite de crédito PJ.
5. `services/checkoutService.ts`: Orquestração de pagamento (Pix, Boleto Híbrido, Faturado, Cartão) e criação de pedido.
6. `components/layout/ConsumerSidebar.tsx`: Navegação lateral limpa e responsiva (Dashboard, Cotações, Favoritos, Carrinho, Carteira, Pedidos, Perfil).
