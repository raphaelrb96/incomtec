# Checklist & Guia de Implementação Frontend – Central de Comando (Admin Web App)

Este documento detalha o plano de desenvolvimento **página por página** do frontend da **Central de Comando Administrativa** (`apps/admin`). Ele serve para acompanhar o progresso em tempo real, garantindo que cada tela seja construída com a máxima fidelidade visual, densidade de informações B2B e interatividade.

---

## 🎨 Padrões de Design e UI/UX da Central de Comando

- **Tema e Paleta:** Fundo principal `slate-900` / `slate-950`, cartões com bordas sutis `border-slate-800`, textos em `slate-100` e acentos funcionais:
  - **Azul Primário (`blue-600`):** Ações primárias, links, seleção.
  - **Âmbar Industrial (`amber-500`):** Cotações (RFQ), alertas de atenção, avisos de estoque médio.
  - **Esmeralda (`emerald-500`):** Vendas faturadas, cotações aprovadas, estoque em dia.
  - **Rosa/Vermelho (`rose-500`):** Rupturas de estoque, cotações perdidas, SLA vencendo, erros.
- **Tipografia & Densidade:** Alta densidade de dados com fontes limpas (`Inter` ou `Geist`), badges para estados, campos numéricos monoespaçados (`font-mono`) para SKUs, CNPJs, Part Numbers e valores monetários.
- **Micro-interações:** Tooltips informativos, modais de confirmação, gavetas laterais (Drawers/Sheets) para edições rápidas sem perder a visualização da listagem principal, filtros facetados e busca instantânea.

---

## 📋 Status Geral do Desenvolvimento (Front-end)

| # | Página / Módulo | Rota | Status |
|---|----------------|------|--------|
| 1 | **Login & 2FA Administrativo** | `/login` | ✅ Concluída |
| 2 | **Dashboard Principal & KPIs** | `/` | ✅ Concluída (Upgrade + Mock JSON Opcional) |
| 3 | **Cotações (RFQ) – Kanban & Lista** | `/cotacoes` | ✅ Concluída |
| 4 | **Detalhe & Editor de Proposta RFQ** | `/cotacoes/[id]` | ✅ Concluída |
| 5 | **Catálogo de Produtos (Data-Grid)** | `/produtos` | ✅ Concluída |
| 6 | **Editor de Produto (Abas & Mídia)** | `/produtos/novo` e `/produtos/[id]` | ✅ Concluída |
| 7 | **Categorias & Atributos Paramétricos** | `/catalogo/categorias` | ✅ Concluída |
| 8 | **Estoque & Controle Multidepósito** | `/estoque` | ✅ Concluída |
| 9 | **Pedidos de Venda & Picking** | `/pedidos` e `/pedidos/[id]` | ✅ Concluída (Operação Híbrida + OC Fornecedor) |
| 10 | **Clientes PJ (Visão 360° & Crédito)** | `/clientes` e `/clientes/[id]` | ✅ Concluída |
| 11 | **Financeiro & Contas a Receber** | `/financeiro` | ✅ Concluída |
| 12 | **Atendimento & Tickets de Suporte** | `/suporte` e `/suporte/[id]` | ✅ Concluída |
| 13 | **CMS & Gestão de Vitrine/Banners** | `/conteudo` | ✅ Concluída |
| 14 | **Relatórios & Gráficos BI** | `/relatorios` | ✅ Concluída |
| 15 | **Auditoria, Logs & Configurações** | `/auditoria` e `/configuracoes` | ✅ Concluída |

---

## 🛠️ Detalhamento Página por Página: Tarefas de Interface

---

### Página 1: Login & 2FA Administrativo
**Rota:** `/login`  
**Objetivo:** Autenticação restrita com suporte a credenciais corporativas e etapa de verificação em duas etapas.

- [x] Criar layout em tela cheia com fundo escuro, grafismos técnicos e painel centralizado.
- [x] Formulário de e-mail e senha com validação inline (`react-hook-form` + `zod`).
- [x] Botão de SSO corporativo ("Entrar com conta Microsoft / Google Workspace").
- [x] Transição animada para a tela de código 2FA (6 dígitos) com suporte a paste automático.
- [x] Alerta de segurança contra tentativas indevidas e registro de IP da sessão.
- [x] Feedback visual de carregamento nos botões com spinners e toasts (`sonner`).

---

### Página 2: Dashboard Principal & KPIs
**Rota:** `/`  
**Objetivo:** Central de inteligência em tempo real com métricas financeiras, operacionais e alertas críticos.

- [x] Layout com `AdminSidebar` persistente (recolhível) e barra superior (`AdminShell`) com busca global e central de notificações.
- [x] Sistema de Dados Mock 100% desacoplado em `src/data/mockData.json` com botão toggle no rodapé da sidebar (`Dados Mock: Ativo / Desativado`).
- [x] Cards superiores de KPIs com seletor de período (Hoje, 7D, 30D, 90D) e barra de meta de faturamento.
- [x] Integrar gráficos interativos com `recharts`:
  - Gráfico de linha/área: Comparativo de vendas faturadas vs. volume cotado com toggle de série.
  - Gráfico de barras: Distribuição de cotações por segmento (Automotivo, Robótica, Alimentos, Farmacêutico, Papel & Celulose).
- [x] Funil Comercial de Cotações (RFQ Pipeline) + Ranking de Top Contas B2B (PJ).
- [x] Tabela rápida de cotações com busca instantânea, filtro de SLA crítico e contadores coloridos.
- [x] Painel de avisos de estoque crítico com atalho de reposição em 1 clique + radar de buscas sem resultado na loja.
- [x] Feed de auditoria em tempo real das últimas ações da equipe.

---

### Página 3: Cotações (RFQ) – Kanban & Lista
**Rota:** `/cotacoes`  
**Objetivo:** Gerenciar o fluxo de cotações B2B recebidas, permitindo transição de fases ágil.

- [x] Alternador de visualização: Modo **Kanban** (colunas) e Modo **Tabela/Data-Grid**.
- [x] Colunas do Kanban: *Nova*, *Em Análise*, *Aguardando Fornecedor*, *Enviada*, *Em Negociação*, *Aprovada*, *Perdida*.
- [x] Cards de cotação com: Número RFQ, Razão Social/CNPJ, Departamento, Quantidade de SKUs, Valor Estimado, Responsável e Tag de SLA.
- [x] Barra de busca global por número de RFQ, CNPJ, Part Number ou nome da empresa.
- [x] Filtros rápidos: "Minhas Cotações", "SLA Crítico (< 2h)", "Acima de R$ 50k" e filtro por Departamento.
- [x] Modal de atribuição rápida de vendedor/cotador responsável.

---

### Página 4: Detalhe & Editor de Proposta RFQ
**Rota:** `/cotacoes/[id]`  
**Objetivo:** Construção da proposta comercial, cálculo dinâmico de margem e negociação com o cliente.

- [x] Cabeçalho com status da cotação, botão de "Espelho PDF", "Enviar Proposta", "Converter em Pedido" e "Perdida" (com modal de motivo).
- [x] Tabela comparativa interativa:
  - Linhas com produtos solicitados pelo cliente (Part Number, Descrição, Qtd, Preço-Alvo).
  - Campos editáveis para a oferta: SKU substituto/equivalente, Custo Unitário, Preço Unitário Ofertado, Prazo (dias).
- [x] Calculadora automática de margem de lucro bruta (R$ e %) com alerta visual se ficar abaixo do piso permitido (18%) e atalho de margem alvo (25%).
- [x] Bloco de condições comerciais: Frete (CIF/FOB), forma de pagamento (Boleto 28/56 dias) e validade da proposta.
- [x] Painel lateral com histórico de mensagens / chat direto com o comprador e toggle de notas internas.
- [x] Pré-visualização do espelho da proposta comercial formatada antes do disparo/impressão PDF.

---

### Página 5: Catálogo de Produtos (Data-Grid)
**Rota:** `/produtos`  
**Objetivo:** Gerenciamento em massa do catálogo de componentes e peças com visualização de alta densidade.

- [x] Tabela de alta densidade: colunas com Checkbox, SKU, Part Number (MPN com cópia 1-clique), Fabricante, Departamento › Categoria, Preço Base/Faixas, Estoque e Status.
- [x] Filtros em cascata: Departamento → Categoria, Fabricante, Condição (Novo/Recondicionado/Surplus), Status.
- [x] Campo de busca instantânea por SKU, Part Number, Nome, Fabricante ou NCM.
- [x] Barra flutuante de ações em lote ao selecionar linhas: *Reajustar Preço (%)*, *Publicar*, *Somente Cotação*, *Exportar CSV*.
- [x] Botão de importação de catálogo via planilha Excel/CSV com modal de validação e download de modelo.
- [x] Botão "+ Novo Produto" com direcionamento para o editor completo.

---

### Página 6: Editor de Produto Completo
**Rota:** `/produtos/novo` e `/produtos/[id]`  
**Objetivo:** Cadastro detalhado com dados fiscais, preços por faixa de volume e anexos técnicos (Datasheets/CAD 3D).

- [x] Navegação interna por abas: *Geral & Fiscais*, *Preços Escalonados*, *Especificações*, *Mídia & 3D*, *Estoque & Logística*, *Substitutos*.
- [x] Aba Geral: Nome técnico, SKU interno, Part Number do Fabricante, Departamento → Categoria em cascata, NCM, EAN, País de origem e descrições.
- [x] Aba Preços: Tabela dinâmica para adicionar faixas de quantidade (1, 10, 50, 100+ un.), MOQ, múltiplo, toggle "Somente Cotação" e cálculo de desconto %.
- [x] Aba Especificações: Carregamento automático de atributos-template da categoria + adição livre de atributos filtráveis.
- [x] Aba Mídia: Área de drag-and-drop para imagens/360° e vinculação de Datasheets PDF, Manuais, Certificados e modelos CAD 3D (.STEP).
- [x] Painel lateral fixo com botões "Salvar Rascunho", "Publicar no Site" e pré-visualização ao vivo do card na loja pública.

---

### Página 7: Categorias & Atributos Paramétricos
**Rota:** `/catalogo/categorias`  
**Objetivo:** Estruturação da árvore de departamentos/categorias da loja e definição dos atributos técnicos que viram filtros.

- [x] Layout de duas colunas:
  - Coluna da esquerda: Árvore hierárquica expansível **Departamentos → Categorias** com contagem de SKUs em tempo real e criação rápida.
  - Coluna da direita: Painel de edição do Departamento ou Categoria selecionada.
- [x] Formulário de edição: Nome, Código Interno, Slug, Departamento Pai e visibilidade no mega-menu.
- [x] Gerenciador de Atributos da Categoria: Adicionar/remover campos técnicos (ex: "Tensão de Operação", "Grau de Proteção IP", "Distância Sensora") com unidade.
- [x] Toggle para definir quais atributos aparecem como filtros facetados na vitrine pública.
- [x] Configuração das colunas visíveis na tabela paramétrica do cliente (estilo Mouser).

---

### Página 8: Estoque & Controle Multidepósito
**Rota:** `/estoque`  
**Objetivo:** Controle de inventário físico, saldo disponível para venda e registro de movimentações.

- [x] Visão consolidada: Total Físico, Reservado para Pedidos em Aberto, Saldo Disponível e Atenção/Ruptura.
- [x] Seletor de Depósitos (CD Joinville, CD Guarulhos, Almoxarifado Curitiba) e filtros por Curva ABC (A/B/C) e saúde.
- [x] Tabela com indicação visual de saúde do estoque: Normal, Ressuprimento (Atenção) e Ruptura (Crítico) + saldo de fábrica e lead time.
- [x] Modal de movimentação rápida de estoque: Entrada por compra, Saída manual e Ajuste de inventário com justificativa e atualização imediata.
- [x] Drawer lateral com linha do tempo de movimentações (Kardex digital) por SKU.
- [x] Exportação de relatório da Curva ABC de giro de estoque em CSV.

---

### Página 9: Pedidos de Venda & Faturamento
**Rota:** `/pedidos` e `/pedidos/[id]`  
**Objetivo:** Acompanhamento do ciclo de vida híbrido dos pedidos (local + cross-docking fornecedor), integração fiscal (NF-e) e expedição logística.

- [x] Listagem de pedidos com abas de filtro rápido por status (*Aguard. OC Fornecedor*, *Trânsito Fornecedor*, *Em Separação*, *Enviados*, *Entregues*) e filtro de origem híbrida.
- [x] Detalhe do pedido com linha do tempo de status híbrida (stepper de 6 etapas).
- [x] Bloco de dados do cliente B2B, endereço de entrega, PO do cliente e tipo de frete contratado (CIF/FOB).
- [x] Lista de itens com badge de sourcing (`CD Local` vs `Cross-Dock Fornecedor` vs `Dropship`) e botão **"+ Emitir OC ao Fornecedor"** para itens vendidos sem saldo local.
- [x] Bloco fiscal: Botão para emissão de NF-e, visualização da chave de acesso de 44 dígitos e download do XML/DANFE.
- [x] Bloco de expedição: Seleção de transportadora, código de rastreamento e disparo de envio.

---

### Página 10: Clientes PJ (Visão 360° & Limite de Crédito)
**Rota:** `/clientes` e `/clientes/[id]`  
**Objetivo:** Gestão das contas empresariais, análise de risco de crédito B2B e compradores vinculados.

- [x] Tabela de clientes com Razão Social, CNPJ, Cidade/UF, Segmento, Tabela de Preço, Limite de Crédito e Status de Aprovação.
- [x] Perfil 360° do cliente:
  - Cabeçalho com dados cadastrais, botão de consulta rápida Receita/Sintegra e bloqueio/reativação de crédito.
  - Painel de Crédito: Limite total, utilizado, disponível, prazos liberados e formulário rápido de revisão de limite/tabela.
  - Abas com histórico de pedidos e cotações vinculadas à empresa.
  - Gestão de usuários/compradores autorizados vinculados à conta PJ.
- [x] Aba de anotações internas (CRM) com registro imediato de follow-ups.

---

### Página 11: Financeiro & Contas a Receber
**Rota:** `/financeiro`  
**Objetivo:** Controle de títulos emitidos, conciliação de boletos/Pix e controle de inadimplência.

- [x] Cards de métricas: Total a Receber, Recebido/Liquidado, Títulos Vencidos e Taxa de Inadimplência.
- [x] Tabela de boletos e títulos a faturar com status colorido (*Pendente*, *Liquidado*, *Vencido*) e ação de baixa manual.
- [x] Ação rápida para envio de segunda via de boleto por e-mail/WhatsApp corporativo.
- [x] Gráfico de fluxo de caixa previsto × realizado (30/60/90 dias) com `recharts`.
- [x] Relatório de comissões de vendedores calculadas sobre margem/faturamento com controle de pagamento.

---

### Página 12: Atendimento & Tickets de Suporte
**Rota:** `/suporte`  
**Objetivo:** Help desk integrado para dúvidas técnicas de engenharia, RMA (devoluções) e logística.

- [x] Caixa de entrada de chamados em 3 colunas com filtro por categoria (*Engenharia*, *RMA*, *Financeiro*).
- [x] Indicador de prioridade (Baixa, Média, Alta, Urgente) e tempo restante de SLA.
- [x] Interface de chat do ticket: mensagens do cliente, respostas da equipe, **macros rápidas** e **notas internas** privadas.
- [x] Painel lateral com atalhos diretos para o Perfil 360° do cliente e pedido associado.
- [x] Botão de encerramento com disparo de pesquisa de satisfação (CSAT).

---

### Página 13: CMS & Gestão de Vitrine
**Rota:** `/conteudo`  
**Objetivo:** Administração visual dos banners, carrosséis e vitrines em destaque na loja pública do cliente.

- [x] Gerenciador de Banners da Home com prévia visual, link de destino, ordem, status e modal de criação.
- [x] Construtor de Vitrines Curadas com controle de visibilidade.
- [x] Gestão de Artigos Técnicos e Notas de Aplicação (Blog) com vínculo de SKUs relacionados.

---

### Página 14: Relatórios & Gráficos BI
**Rota:** `/relatorios`  
**Objetivo:** Geração de relatórios gerenciais e exportação de dados para tomada de decisão estratégica.

- [x] Painel com gráficos interativos (`recharts`): Cotado × Convertido por Departamento e Faturamento por Fabricante.
- [x] Matriz de rentabilidade por fabricante (Receita, Margem Bruta Média e Volume de RFQs).
- [x] Seletor de período (30d, 90d, YTD) e exportação para CSV/Excel e impressão PDF.

---

### Página 15: Auditoria, Logs & Configurações
**Rota:** `/auditoria` e `/configuracoes`  
**Objetivo:** Rastreabilidade completa de ações administrativas e parâmetros operacionais do sistema.

- [x] **Auditoria (`/auditoria`):** Tabela cronológica com busca, filtros por Entidade e **Modal Visualizador de Diff** (Estado Anterior vs. Novo Estado).
- [x] **Configurações (`/configuracoes`):**
  - Gestão de Usuários da Equipe com convite e papéis RBAC.
  - Dados Fiscais da Empresa (Razão Social, CNPJ, IE) para cabeçalho de propostas PDF.
  - Painel de Integrações (Firebase, Algolia/Typesense, Gateway B2B, NF-e SEFAZ/ERP) e Políticas de Segurança (2FA, Whitelist IP, Timeout).
