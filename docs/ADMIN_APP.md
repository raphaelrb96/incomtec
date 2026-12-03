# Central de Comando – Web App Administrativo

Painel interno para gestão completa do catálogo digital híbrido B2B: produtos, preços, estoque, pedidos, cotações, clientes, conteúdo e operação.

> [!IMPORTANT]
> **Acesso 100% restrito.** Todas as rotas exigem autenticação e controle por papéis (RBAC via Firebase Custom Claims): **Super Admin**, **Gerente Comercial**, **Vendedor/Cotador**, **Catálogo**, **Logística**, **Financeiro** e **Suporte**. Toda ação relevante é registrada em auditoria.

**Stack:** Next.js (App Router) · React · Firebase (Auth, Firestore, Storage, Cloud Functions, Security Rules) · hospedado em subdomínio próprio (ex.: `admin.empresa.com.br`).

**Layout global:** sidebar esquerda recolhível com ícones e seções agrupadas, topbar com busca global (pedidos, clientes, SKUs), central de notificações, alternância de tema claro/escuro e menu do usuário. Paleta escura em grafite com acentos azuis, tipografia compacta e alta densidade de informação.

---

## 1. Login Administrativo
**Rota:** `/login` · **Acesso:** público (apenas a tela)

**UI visual:** Tela centralizada e minimalista sobre fundo escuro com padrão geométrico sutil; card com logo, campos de e-mail e senha, botão "Entrar com Microsoft/Google corporativo" e etapa seguinte para código 2FA. Sem links de cadastro — contas são criadas apenas por administradores.

- **Login por e-mail/senha:** Firebase Auth restrito a domínios corporativos.
- **SSO corporativo:** Google Workspace ou Microsoft Entra ID.
- **2FA obrigatório:** TOTP ou SMS.
- **Bloqueio por tentativas:** após N falhas, bloqueio temporário.
- **Restrição por IP (opcional):** whitelist de redes da empresa.
- **Validação de papel:** usuário sem claim administrativo é rejeitado.
- **Primeiro acesso:** troca de senha forçada a partir de convite.
- **Recuperação de senha:** apenas via e-mail corporativo.
- **Expiração de sessão:** logout por inatividade configurável.
- **Log de acesso:** IP, dispositivo, data e resultado registrados.

---

## 2. Dashboard Principal
**Rota:** `/` · **Acesso:** todos os papéis (widgets variam por papel)

**UI visual:** Grade de widgets reorganizáveis: linha superior de KPI cards (faturamento do dia, pedidos, cotações abertas, ticket médio, taxa de conversão) com sparklines e variação percentual; abaixo, gráfico de vendas por período, funil de cotações, lista de alertas críticos (estoque baixo, cotações vencendo SLA) e feed de atividades recentes.

- **KPIs em tempo real:** faturamento, pedidos, ticket médio e conversão.
- **Funil de cotações:** recebidas › em análise › respondidas › convertidas.
- **Gráficos de vendas:** por dia, categoria, fabricante e vendedor.
- **Alertas operacionais:** estoque crítico, SLA de cotação, pagamentos pendentes.
- **Fila pessoal:** cotações e tickets atribuídos ao usuário logado.
- **Top produtos e top clientes:** ranking do período.
- **Buscas sem resultado:** termos procurados no site sem produto correspondente.
- **Seletor de período:** hoje, 7, 30, 90 dias ou personalizado.
- **Widgets personalizáveis:** adicionar, remover e reordenar por arrastar.
- **Feed de atividades:** últimos pedidos, cadastros e ações da equipe.

---

## 3. Produtos (Lista e Editor)
**Rota:** `/produtos`, `/produtos/novo`, `/produtos/[id]` · **Acesso:** Super Admin, Catálogo

**UI visual:** Lista em data-grid denso com miniatura, SKU, part number, fabricante, categoria, preço, estoque e status (badge Publicado/Rascunho/Inativo), com filtros salvos e edição inline. O editor usa abas (Geral, Especificações, Mídia, Preços, Estoque, SEO, Relacionados) e uma prévia lateral de como o produto aparecerá na loja.

- **CRUD completo:** criar, editar, duplicar, arquivar e excluir.
- **Dados básicos:** nome, SKU, part number do fabricante, EAN, NCM, descrição rica.
- **Especificações paramétricas:** atributos herdados do template da categoria.
- **Mídia:** upload múltiplo de imagens, 360°, vídeos e arquivos CAD (Firebase Storage).
- **Documentos:** datasheets, manuais e certificados com versionamento.
- **Preço escalonado:** faixas por quantidade, MOQ e múltiplo de venda.
- **Status e visibilidade:** rascunho, publicado, agendado, "somente cotação" (sem preço público).
- **Produtos relacionados:** acessórios, substitutos e cross-reference.
- **SEO:** slug, meta título, meta descrição e preview no Google.
- **Edição em massa e importação:** CSV/XLSX com validação e relatório de erros.

---

## 4. Categorias e Atributos
**Rota:** `/catalogo/categorias`, `/catalogo/atributos` · **Acesso:** Super Admin, Catálogo

**UI visual:** Tela dividida: à esquerda, árvore de categorias com drag-and-drop e contagem de produtos; à direita, painel de edição da categoria selecionada com abas (Dados, Atributos/Filtros, Visual, SEO). A biblioteca de atributos é uma tabela com tipo, unidade e categorias vinculadas.

- **Árvore hierárquica ilimitada:** criar, mover e mesclar categorias.
- **Reordenação por arrastar:** define a ordem no mega-menu.
- **Templates de atributos:** campos técnicos por categoria (tipo, unidade, valores permitidos).
- **Configuração de filtros:** quais atributos viram facetas na loja e em que ordem.
- **Colunas da tabela paramétrica:** definição das colunas exibidas no catálogo.
- **Ícone e banner:** mídia da categoria para a vitrine.
- **Descrição e SEO:** texto da página de categoria e meta tags.
- **Visibilidade:** ativar/ocultar categoria e agendamento.
- **Normalização de valores:** unificar variações ("24V", "24 VDC").
- **Fabricantes:** cadastro de marcas com logo, descrição e selo de distribuidor autorizado.

---

## 5. Preços e Promoções
**Rota:** `/precos`, `/promocoes` · **Acesso:** Super Admin, Gerente Comercial

**UI visual:** Painel com abas (Tabelas de preço, Regras, Promoções, Cupons). Tabelas exibidas em grid editável estilo planilha; promoções em cards com período, status (ativa/agendada/encerrada) e métricas de uso.

- **Tabelas de preço múltiplas:** padrão, revenda, OEM, contrato.
- **Atribuição por cliente/grupo:** cada empresa vê sua tabela.
- **Reajuste em massa:** percentual por fabricante, categoria ou filtro.
- **Regras de margem:** custo + markup com margem mínima protegida.
- **Preço por câmbio:** atualização automática para itens importados (USD/EUR).
- **Promoções:** desconto por produto, categoria ou marca com período definido.
- **Cupons:** código, limite de uso, valor mínimo e validade.
- **Frete grátis condicional:** regras por valor ou região.
- **Histórico de preços:** log de alterações por item.
- **Simulador:** visualizar preço final para um cliente e quantidade específicos.

---

## 6. Estoque e Inventário
**Rota:** `/estoque` · **Acesso:** Super Admin, Logística

**UI visual:** Data-grid com SKU, depósito, quantidade disponível, reservada, em trânsito e ponto de reposição, com linhas destacadas em vermelho/amarelo para níveis críticos. Painel lateral mostra o histórico de movimentações do item selecionado em linha do tempo.

- **Saldo multidepósito:** disponível, reservado e em trânsito por local.
- **Movimentações:** entradas, saídas, transferências e ajustes com justificativa.
- **Reserva automática:** ao confirmar pedido, via Cloud Function transacional.
- **Ponto de reposição:** alertas de estoque mínimo.
- **Estoque de fornecedor:** disponibilidade e lead time de fábrica.
- **Inventário/contagem:** lançamento de contagens e divergências.
- **Importação/exportação:** CSV/XLSX.
- **Integração ERP:** sincronização periódica de saldos.
- **Avise-me:** lista de clientes aguardando reposição por item.
- **Relatórios de giro:** curva ABC, itens parados e cobertura.

---

## 7. Pedidos
**Rota:** `/pedidos`, `/pedidos/[id]` · **Acesso:** Super Admin, Gerente Comercial, Logística, Financeiro

**UI visual:** Lista em tabela com abas de status rápidas (Novos, Aguardando pagamento, Em separação, Faturados, Enviados, Concluídos, Cancelados) e contadores. O detalhe apresenta cabeçalho com número, cliente e status; stepper de progresso; blocos de itens, pagamento, entrega, documentos e uma timeline de eventos com comentários internos.

- **Listagem com filtros avançados:** status, data, cliente, vendedor, valor, forma de pagamento.
- **Fluxo de status:** avanço manual ou automático com notificação ao cliente.
- **Validação de PO e crédito:** análise de pedidos faturados B2B.
- **Separação e embalagem:** lista de picking e etiquetas.
- **Faturamento:** emissão de NF-e via integração e anexo do XML/PDF.
- **Envio:** cotação de frete, geração de etiqueta e código de rastreio.
- **Entregas parciais:** desmembrar pedido em remessas.
- **Edição e cancelamento:** com estorno e devolução de estoque.
- **Notas internas e timeline:** histórico completo de ações.
- **Devoluções (RMA):** aprovação, recebimento e reembolso/troca.

---

## 8. Cotações (RFQ)
**Rota:** `/cotacoes`, `/cotacoes/[id]` · **Acesso:** Super Admin, Gerente Comercial, Vendedor/Cotador

**UI visual:** Visão em **kanban** (Nova, Em análise, Aguardando fornecedor, Enviada, Em negociação, Ganha, Perdida) com cards mostrando cliente, valor estimado e contador de SLA colorido; alternativa em lista. O detalhe tem um editor de proposta em grid (solicitado × ofertado), painel de margem em tempo real e chat com o cliente à direita.

- **Fila e atribuição:** distribuição manual ou automática (round-robin, por segmento).
- **SLA de resposta:** contador e alertas de atraso.
- **Editor de proposta:** preço, quantidade, prazo e item alternativo por linha.
- **Cálculo de margem:** custo, preço e margem por item e total, com alerta de margem mínima.
- **Itens não catalogados:** pesquisa e cadastro rápido de produto a partir da RFQ.
- **Cotação com fornecedores:** solicitar preço/prazo a fornecedores e registrar respostas.
- **Aprovação de desconto:** propostas abaixo da margem exigem aprovação do gerente.
- **Envio da proposta:** PDF com identidade da empresa e validade, enviado por e-mail e na conta do cliente.
- **Negociação:** chat, contrapropostas e versões da proposta.
- **Conversão e motivo de perda:** gerar pedido ao aceitar; registrar motivo quando perdida.

---

## 9. Clientes e Contas B2B
**Rota:** `/clientes`, `/clientes/[id]` · **Acesso:** Super Admin, Gerente Comercial, Vendedor, Financeiro

**UI visual:** Lista com razão social, CNPJ, segmento, vendedor responsável, total comprado e status. O perfil 360° do cliente apresenta cabeçalho com dados-chave e badges (VIP, crédito aprovado), abas (Visão geral, Usuários, Pedidos, Cotações, Financeiro, Endereços, Notas) e gráfico de compras ao longo do tempo.

- **Cadastro de empresas:** CNPJ com consulta automática, IE, segmento e porte.
- **Usuários vinculados:** contatos da empresa com papéis (comprador, aprovador).
- **Aprovação de cadastro:** validação de contas PJ antes de liberar faturamento.
- **Limite de crédito e condições:** prazo de pagamento e bloqueio por inadimplência.
- **Tabela de preço atribuída:** vínculo com preços especiais.
- **Vendedor responsável:** carteira de clientes por vendedor.
- **Histórico 360°:** pedidos, cotações, tickets e interações.
- **Notas e tarefas (mini-CRM):** follow-ups e lembretes.
- **Segmentação:** tags e grupos para campanhas.
- **Impersonar (modo suporte):** visualizar a loja como o cliente, com auditoria.

---

## 10. Financeiro
**Rota:** `/financeiro` · **Acesso:** Super Admin, Financeiro

**UI visual:** Painel com cards de resumo (a receber, recebido no mês, vencido, inadimplência), gráfico de fluxo de caixa e tabela de títulos com status coloridos. Abas para Recebíveis, Conciliação, Comissões e Relatórios fiscais.

- **Contas a receber:** títulos por cliente, vencimento e status.
- **Conciliação de pagamentos:** cartão, Pix e boleto via webhooks do gateway.
- **Análise de crédito:** aprovação e revisão de limites.
- **Cobrança:** lembretes automáticos de vencimento e atraso.
- **Estornos e reembolsos.**
- **Comissões de vendedores:** cálculo por pedido/margem.
- **Relatórios fiscais:** faturamento por período, impostos e NF-e emitidas.
- **Exportação contábil:** integração com ERP/contabilidade.
- **Fluxo de caixa projetado.**
- **Bloqueio automático:** clientes inadimplentes ficam sem faturamento a prazo.

---

## 11. Suporte e Tickets
**Rota:** `/suporte`, `/suporte/[id]` · **Acesso:** Super Admin, Suporte, Vendedor

**UI visual:** Caixa de entrada estilo help desk: lista de tickets à esquerda com prioridade (cores), canal e tempo de espera; conversa ao centro em formato de chat; painel direito com dados do cliente, pedidos relacionados e macros de resposta.

- **Caixa unificada:** e-mail, chat do site, WhatsApp e formulários.
- **Prioridade e categorias:** técnico, comercial, logística, financeiro.
- **Atribuição e transferência:** entre agentes e setores.
- **SLA de atendimento:** alertas de primeira resposta e resolução.
- **Respostas prontas (macros).**
- **Contexto do cliente:** pedidos, cotações e histórico ao lado.
- **Notas internas:** comentários invisíveis ao cliente.
- **Base de conhecimento:** gestão das FAQs exibidas no site.
- **Pesquisa de satisfação (CSAT)** ao encerrar.
- **Relatórios de atendimento:** volume, tempo médio e satisfação.

---

## 12. Conteúdo e Vitrine (CMS)
**Rota:** `/conteudo` (banners, home, blog, páginas) · **Acesso:** Super Admin, Catálogo, Marketing

**UI visual:** Editor visual por blocos com prévia ao vivo da loja ao lado (desktop/mobile). Lista de banners em cards com período e status; editor de artigos com rich text, imagens e vínculo de produtos.

- **Banners da home:** upload, link, ordem e agendamento.
- **Montagem da home:** escolher e ordenar seções e vitrines.
- **Vitrines curadas:** seleção manual ou por regra (mais vendidos, categoria).
- **Blog e notas de aplicação:** criação, revisão e publicação.
- **Páginas institucionais:** sobre, termos, políticas.
- **Menus e rodapé:** edição de links.
- **Avisos globais:** barra de anúncio no topo do site.
- **Newsletter:** listas de inscritos e exportação.
- **Moderação:** avaliações e perguntas de produtos.
- **SEO global:** redirecionamentos 301, sitemap e robots.

---

## 13. Relatórios e Analytics
**Rota:** `/relatorios` · **Acesso:** Super Admin, Gerente Comercial, Financeiro

**UI visual:** Biblioteca de relatórios em cards por tema (Vendas, Cotações, Catálogo, Clientes, Estoque) e um construtor visual com seleção de métricas, dimensões e filtros, exibindo gráficos e tabela abaixo. Botões de exportar e agendar no topo.

- **Vendas:** por período, categoria, fabricante, região e vendedor.
- **Cotações:** taxa de conversão, tempo de resposta e motivos de perda.
- **Margem e rentabilidade:** por produto, cliente e pedido.
- **Comportamento na loja:** buscas, produtos mais vistos, abandono de carrinho.
- **Clientes:** novos, recorrentes, LTV e churn.
- **Estoque:** giro, ruptura e itens sem venda.
- **Construtor personalizado:** métricas e filtros livres.
- **Exportação:** CSV, XLSX e PDF.
- **Agendamento:** envio periódico por e-mail.
- **Integração BI:** exportação para BigQuery/Looker Studio.

---

## 14. Usuários, Configurações e Auditoria
**Rota:** `/configuracoes`, `/configuracoes/usuarios`, `/configuracoes/integracoes`, `/auditoria` · **Acesso:** Super Admin

**UI visual:** Página de configurações com menu secundário vertical (Empresa, Usuários e papéis, Pagamentos, Frete, Fiscal, E-mails, Integrações, Segurança). A tela de auditoria é uma tabela cronológica pesquisável com filtros por usuário, ação e entidade, exibindo o diff (antes/depois) ao expandir uma linha.

- **Usuários internos:** convidar, editar, desativar.
- **Papéis e permissões (RBAC):** matriz de permissões por módulo.
- **Dados da empresa:** razão social, CNPJ, endereço, logo para documentos.
- **Pagamentos:** configuração do gateway, Pix, boleto e condições a prazo.
- **Frete:** transportadoras, tabelas e regras.
- **Fiscal:** integração de NF-e, regras de tributação.
- **Templates de e-mail:** pedidos, cotações, notificações.
- **Integrações:** ERP, busca (Algolia), WhatsApp, webhooks e chaves de API.
- **Segurança:** política de senha, 2FA, sessões e whitelist de IP.
- **Auditoria:** log imutável de ações com usuário, data, IP e diff das alterações.
