# Documentação Técnica — Módulo Controle de Caixa & Controladoria (INCOMTEC B2B)

Esta documentação descreve a arquitetura, os modelos de dados (Firestore e TypeScript), as Server Actions, o motor de cálculo financeiro, os pipelines de gráficos e os componentes de interface do módulo **Controle de Caixa** na Central de Comando Administrativa (`apps/admin`) da **INCOMTEC**.

> [!IMPORTANT]
> **Separação Estrita da Página Financeira Atual (`/financeiro`):**
> A página [`apps/admin/src/app/financeiro/page.tsx`](../apps/admin/src/app/financeiro/page.tsx) permanece **100% intacta**, dedicada à projeção de recebíveis (Contas a Receber 30/60/90d, boletos e comissões baseadas em pedidos e cotações).
>
> O módulo **Controle de Caixa** (`/controle-de-caixa` e `/controle-de-caixa/movimentacoes`) é totalmente independente e focado no **Regime de Caixa Real**: tudo o que efetivamente **entra** (vendas liquidadas, aportes de sócios, capital de giro, reembolsos) e **sai** (pagamentos de OCs, tributos, folha, fretes e despesas estruturais) do caixa da empresa.

---

## 1. Visão Geral e Mapa de Arquivos

### Arquivos do Módulo

| Arquivo | Responsabilidade |
| :--- | :--- |
| `apps/admin/src/app/controle-de-caixa/page.tsx` | Dashboard principal **Controle de Caixa** (`/controle-de-caixa`): filtro de período, botões **Registrar Entrada** e **Registrar Saída**, 6 KPIs clicáveis, 3 cards Raio-X B2B, painel estratégico (Diagnóstico, Break-Even, ROAS/Giro), 4 gráficos Recharts e modal de memória de cálculo. |
| `apps/admin/src/app/controle-de-caixa/movimentacoes/page.tsx` | Página **Livro-Caixa: Entradas e Saídas** (`/controle-de-caixa/movimentacoes`): tabela auditável com busca, filtros combinados (período, direção, natureza, categoria, centro de custo, status), alternância de status em 1 clique e exclusão segura com modal de confirmação. |
| `apps/admin/src/lib/cash-control/engine.ts` | Motor financeiro puro: dicionários oficiais (`OUTFLOW_CATEGORY_META`, `INFLOW_CATEGORY_META`, `PAYMENT_METHOD_LABELS`, `COST_CENTER_LABELS`), normalização de datas, deduplicação de vendas liquidadas (`extractRealizedSalesInflows`), equações contábeis (`computeCashControlMetrics`) e séries Recharts (`buildCashControlChartSeries`). |
| `apps/admin/src/components/cash-control/AddCashEntryDrawer.tsx` | Gaveta lateral (`SideDrawer`) unificada para lançar **Entradas (+ Caixa)** e **Saídas (- Caixa)**. |
| `apps/admin/src/components/cash-control/PeriodFilterBar.tsx` | Seletor de período (`today`, `yesterday`, `7d`, `this_month`, `30d`, `90d`, `1y`, `custom`). |
| `apps/admin/src/components/cash-control/CalculationAuditModal.tsx` | Modal interativo de auditoria linha a linha para os 6 KPI cards. |
| `apps/admin/src/components/cash-control/CashControlCharts.tsx` | 4 gráficos Recharts adaptáveis ao tema Dark/Light (`ThemeContext`). |
| `apps/admin/src/app/actions/cash-entry-actions.ts` | Server Actions (`firebase-admin` + banco `'default'`) para `createCashEntryAction`, `updateCashEntryStatusAction` e `deleteCashEntryAction`, com validação via `verifyIdToken`, checagem de RBAC e gravação automática em `auditLogs`. |
| `apps/admin/src/lib/firebase-admin.ts` | Singleton server-side do Firebase Admin SDK (`getAdminDb()` no banco `'default'` e `getAdminAuth()`). |
| `types/finance/index.ts` (espelhado em `apps/admin/src/types/` e `apps/client/src/types/`) | Contratos `CashDirection`, `OutflowCategory`, `InflowCategory`, `CashEntryCategory`, `CashPaymentMethod`, `CostCenter`, `CashEntryStatus` e `CashEntry`. |
| `types/catalog/index.ts` & `types/orders/index.ts` | Extensão com `unitCost?: number` em `Product` e `OrderItem` (além de `cmvTotal?: number` opcional). |
| `apps/admin/src/lib/firestore/collections.ts` & `repository.ts` | Registro de `COLLECTIONS.CASH_ENTRIES = 'cashEntries'` e exportação de `cashEntriesRepo`. |
| `apps/admin/src/components/AdminSidebar.tsx` | Exposição da rota `/controle-de-caixa` ("Controle de Caixa") no grupo **Gestão e Sistema**, mantendo `/financeiro` intacta. |

### Arquitetura e Fluxo de Dados

```mermaid
flowchart TD
    subgraph Firestore["Cloud Firestore (Database: 'default')"]
        O["orders (Pedidos pagos à vista)"]
        F["finance (Recebíveis com status == 'paid')"]
        CE["cashEntries (Entradas & Saídas Manuais)"]
        AL["auditLogs (Trilha Imutável de Auditoria)"]
    end

    subgraph ServerActions["Server Actions (Firebase Admin SDK)"]
        SA1["createCashEntryAction()"]
        SA2["updateCashEntryStatusAction()"]
        SA3["deleteCashEntryAction()"]
    end

    subgraph ClientRepos["Client Realtime Sync (repository.ts)"]
        R1["ordersRepo.subscribe()"]
        R2["financeRepo.subscribe()"]
        R3["cashEntriesRepo.subscribe()"]
    end

    subgraph CashControlPage["/controle-de-caixa"]
        PF["PeriodFilterBar (padrão 'today')"]
        M1["extractRealizedSalesInflows()"]
        M2["computeCashControlMetrics()"]
        C1["6 KPI Cards Clicáveis + CalculationAuditModal"]
        C2["3 Cards Raio-X B2B"]
        C3["Diagnóstico + Break-Even + ROAS"]
        G1["4 Gráficos Recharts"]
    end

    subgraph LedgerPage["/controle-de-caixa/movimentacoes"]
        FIL["Filtros: Período, Direção, Natureza, Categoria, Centro Custo, Status, Busca"]
        SUM["4 Mini-Cards de Resumo"]
        TAB["Tabela Auditável (Toggle Status / Excluir)"]
    end

    Drawer["AddCashEntryDrawer"] --> SA1
    SA1 --> CE
    SA1 --> AL
    TAB --> SA2 --> CE
    TAB --> SA3 --> CE
    SA2 --> AL
    SA3 --> AL

    O --> R1 --> PF
    F --> R2 --> PF
    CE --> R3 --> PF
    R3 --> FIL

    PF --> M1 --> M2
    M2 --> C1
    M2 --> C2
    M2 --> C3
    M2 --> G1

    FIL --> SUM
    FIL --> TAB
```

---

## 2. Modelo e Estrutura de Dados

### 2.1 Coleção Raiz `cashEntries/{entryId}`

Centraliza **todas as movimentações manuais** de caixa (tanto **Entradas** quanto **Saídas**), isolada da coleção `finance` (que armazena recebíveis/comissões de `/financeiro` e carteiras PJ de clientes no `apps/client`).

| Campo | Tipo TypeScript | Tipo Firestore | Obrigatório | Descrição |
| :--- | :--- | :--- | :---: | :--- |
| `id` | `string` | `string` | Sim | ID do documento (`docRef.id`). |
| `direction` | `'inflow' \| 'outflow'` | `string` | Sim | `'inflow'` (Entrada + Caixa) ou `'outflow'` (Saída - Caixa). |
| `description` | `string` | `string` | Sim | Título/descrição do lançamento. |
| `amount` | `number` | `number` | Sim | Valor monetário positivo em BRL (`> 0`). |
| `category` | `CashEntryCategory` | `string` | Sim | Categoria contábil (6 opções para `inflow`, 11 opções para `outflow`). |
| `costCenter` | `CostCenter` | `string` | Não | `'compras' \| 'logistica_cd' \| 'comercial' \| 'engenharia' \| 'marketing' \| 'administrativo' \| 'societario'`. |
| `paymentMethod` | `CashPaymentMethod` | `string` | Sim | `'pix' \| 'boleto' \| 'transferencia' \| 'cartao_credito' \| 'cartao_debito' \| 'debito_automatico' \| 'dinheiro' \| 'outro'`. |
| `status` | `'paid' \| 'pending'` | `string` | Sim | `'paid'` (Liquidado no caixa) ou `'pending'` (Pendente / A Pagar / A Confirmar). |
| `entryDate` | `DateField` | `Timestamp` | Sim | Data do lançamento (salva às `12:00:00` local para evitar deslocamento por fuso horário). |
| `paidAt` | `DateField \| null` | `Timestamp \| null` | Não | Preenchido quando `status === 'paid'`. |
| `dueDate` | `DateField \| null` | `Timestamp \| null` | Não | Vencimento opcional (para compromissos `pending`). |
| `counterparty` | `string?` | `string` | Não | Sócio, banco, fornecedor, transportadora ou órgão público. |
| `relatedOrderNumber` | `string?` | `string` | Não | Vínculo opcional com Pedido (`PED-...`) ou OC (`OC-...`). |
| `invoiceOrDocNumber` | `string?` | `string` | Não | NF-e, DACTE, guia DARF/GNRE ou contrato. |
| `notes` | `string?` | `string` | Não | Observações adicionais. |
| `createdByUid` | `string` | `string` | Sim | UID verificado via Firebase ID Token. |
| `createdByName` | `string` | `string` | Sim | Nome do operador autenticado. |
| `createdAt` | `DateField` | `Timestamp` | Auto | `FieldValue.serverTimestamp()`. |
| `updatedAt` | `DateField` | `Timestamp` | Auto | `FieldValue.serverTimestamp()`. |

#### Categorias de Entrada (`InflowCategory`) — 6 Opções

| Chave | Rótulo na UI | Classificação Contábil |
| :--- | :--- | :--- |
| `aporte_socios` | Aporte de Sócios / Capital Próprio | **Não-Operacional** (soma no Caixa, não infla Lucro Líquido) |
| `capital_giro` | Capital de Giro / Empréstimo / Linha de Crédito | **Não-Operacional** (soma no Caixa, não infla Lucro Líquido) |
| `reembolso_fornecedor` | Reembolso / Crédito de Fornecedor | **Operacional Avulsa** |
| `rendimentos_financeiros` | Rendimentos Financeiros & Juros Recebidos | **Operacional / Financeira** |
| `receita_avulsa` | Receita Avulsa / Serviços Técnicos | **Operacional Avulsa** |
| `outros_recebimentos` | Outras Entradas em Caixa | **Operacional Avulsa** |

#### Categorias de Saída (`OutflowCategory`) — 11 Opções

| Chave | Rótulo na UI | Natureza Contábil |
| :--- | :--- | :--- |
| `cmv_fornecedores` | Mercadorias, Reposição CD & OCs Fornecedores | **Investimento** |
| `marketing_aquisicao` | Marketing B2B, Google Ads & Prospecção | **Investimento** |
| `pessoal_folha` | Folha, Engenharia & Encargos | **Despesa (Estrutura)** |
| `comissoes_vendas` | Comissões Comerciais Pagas | **Despesa (Estrutura)** |
| `ocupacao_cd` | Ocupação & Infraestrutura (CD, Energia, Cloud) | **Despesa (Estrutura)** |
| `logistica_fretes` | Transportadoras, Fretes CIF & Embalagens | **Despesa (Estrutura)** |
| `impostos_tributos` | Impostos & Guias (ICMS, ST, IPI, DAS, PIS/COFINS) | **Despesa (Estrutura)** |
| `taxas_financeiras` | Tarifas Bancárias, Boletos, Gateway & Antecipação | **Despesa (Estrutura)** |
| `devolucoes_rma` | Devoluções (RMA), Garantias & Estornos | **Despesa (Estrutura)** |
| `pro_labore_socios` | Pró-Labore & Retiradas Sócios | **Despesa (Estrutura)** |
| `outros_operacionais` | Softwares (ERP/IA), Manutenção & Outros | **Despesa (Estrutura)** |

---

### 2.2 Fontes Automáticas de Entradas Reais (`orders` + `finance`)

A função `extractRealizedSalesInflows(orders, financeDocs)` aplica regime estrito de caixa e deduplicação:
1. **Recebíveis liquidados em `finance`**: documentos de `AccountReceivable` com `status === 'paid'` (ignorando `commission`, `cashflow` e carteiras de clientes), usando `paidDate` e `amountReceived ?? amount`.
2. **Pedidos pagos diretamente em `orders`**: pedidos não cancelados/devolvidos com `paymentStatus === 'paid'` (ou fallback Pix/Cartão legado sem título em `finance`) que ainda não foram cobertos por um título liquidado (deduplicação por `orderId` / `orderNumber`).
3. Pedidos faturados a prazo (`b2b_credit_invoice`) com pagamento ainda em aberto **não** entram como dinheiro em caixa até a liquidação.

---

## 3. Equações Contábeis Oficiais

1. **Entradas Reais em Caixa** (`totalCashInflows`):
   $$\text{Entradas Reais} = \text{Vendas Liquidadas} + \text{Entradas Manuais Recebidas (Aportes + Giro + Operacionais)}$$
2. **Investimentos** (`totalInvestments`):
   $$\text{Investimentos} = \text{OCs / Mercadorias} + \text{Marketing B2B}$$
3. **Despesa Operacional Total** (`totalDespesas`):
   $$\text{Despesa Total} = \max\left(\text{Total Saídas Registradas} - \text{Investimentos},\; 0\right)$$
4. **Lucro Bruto Realizado** (`grossProfit`):
   $$\text{Lucro Bruto} = \max(\text{Vendas Liquidadas} - \text{Tributos NF-e},\; 0) - \text{CMV dos Pedidos Recebidos}$$
5. **Lucro Líquido Real (DRE)** (`netProfit`):
   $$\text{Lucro Líquido Real} = \text{Lucro Bruto} + \text{Entradas Operacionais Avulsas} - \text{Investimentos} - \text{Despesa Total}$$
   > *Aportes de sócios (`aporte_socios`) e empréstimos/capital de giro (`capital_giro`) entram no **Saldo Fluxo de Caixa Real**, mas não inflam artificialmente o **Lucro Líquido Real**.*
6. **Saldo Fluxo de Caixa Real** (`cashFlowBalance`):
   $$\text{Saldo Fluxo de Caixa Real} = \text{Entradas Reais em Caixa} - \text{Saídas Pagas (status = paid)}$$

---

## 4. Segurança, RBAC e Pontos de Atenção

- **Autorização nas Server Actions**: `cash-entry-actions.ts` valida o `idToken` via Firebase Admin Auth e exige que `users/{uid}.role` seja `'super_admin'`, `'sub_admin'` ou `'financial_analyst'` com `isActive !== false`.
- **Auditoria Imutável**: toda criação, alteração de status ou exclusão em `cashEntries` executa um `WriteBatch` atômico que também grava um documento em `auditLogs`.
- **Regras de Segurança (`firestore.rules`)**: recomenda-se versionar regras restringindo leitura de `cashEntries` ao staff financeiro/comercial autorizado e bloqueando escrita direta do cliente (escrita exclusiva via Admin SDK).
- **Fuso Horário**: `entryDate` e `dueDate` são sempre convertidas para `12:00:00` local antes de gravar no Firestore.
