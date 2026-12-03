# Web App Cliente – Catálogo Digital Híbrido B2B (E-commerce + Cotações)

Loja online de componentes, peças e acessórios industriais (automação, máquinas, robótica, elétrica, pneumática, hidráulica), inspirada em **Mouser**, **DigiKey** e **EquipNet**.

> [!IMPORTANT]
> **Regra de acesso:** a vitrine (home, catálogo, busca, detalhe de produto, fabricantes, conteúdo) é **100% pública**. Login/cadastro é exigido **somente** ao adicionar ao carrinho, favoritar, solicitar cotação, comprar ou acessar a área do cliente. Ao acionar essas ações sem sessão, abre-se um modal de login que, após autenticação, conclui automaticamente a ação pretendida.

**Stack:** Next.js (App Router, SSR/ISR para SEO) · React · Firebase (Auth, Firestore, Storage, Cloud Functions) · busca indexada (Algolia/Typesense).

---

## 1. Home / Vitrine
**Rota:** `/` · **Acesso:** público

**UI visual:** Layout limpo e técnico, com header fixo contendo logo, barra de busca larga central (estilo DigiKey), seletor de moeda/idioma, ícones de favoritos, carrinho e conta. Abaixo, um mega-menu horizontal de categorias. O hero apresenta um carrossel de banners em largura total com tons de azul industrial e cinza grafite, seguido de grade de categorias em cards com ícones lineares, faixa de logos de fabricantes, carrosséis de produtos (novidades, mais vendidos, ofertas) e um bloco de destaque "Solicite uma cotação para grandes volumes". Rodapé denso com links institucionais, certificações e meios de pagamento.

- **Busca global com autocomplete:** sugestões em tempo real por nome, SKU, part number do fabricante e categoria, com miniatura e preço.
- **Mega-menu de categorias:** árvore hierárquica (ex.: Automação › CLPs › Módulos de E/S) com até 3 níveis visíveis.
- **Carrossel de banners:** gerenciado pelo admin (Firestore/Remote Config), com agendamento e links para campanhas.
- **Grade de categorias em destaque:** cards com ícone, nome e contagem de produtos.
- **Vitrine de produtos:** seções "Novidades", "Mais vendidos", "Ofertas" e "Pronta entrega".
- **Faixa de fabricantes parceiros:** logos clicáveis levando à página do fabricante.
- **CTA de cotação em volume:** atalho para o formulário de RFQ / upload de BOM.
- **Recomendações personalizadas:** "Vistos recentemente" (localStorage para anônimos, Firestore para logados).
- **Newsletter:** captura de e-mail com segmentação por área de interesse (robótica, elétrica etc.).
- **SEO e performance:** renderização ISR, dados estruturados (Schema.org Organization/WebSite), Core Web Vitals otimizados.

---

## 2. Catálogo / Listagem por Categoria
**Rota:** `/categorias` e `/categorias/[...slug]` · **Acesso:** público

**UI visual:** Página em duas colunas: sidebar esquerda com filtros facetados colapsáveis (checkboxes, sliders de faixa, contadores por opção) e área principal com breadcrumb, título da categoria, descrição curta e barra de ferramentas (ordenação, contagem de resultados, alternância lista/grade/tabela). A visualização em **tabela paramétrica** (estilo Mouser) exibe colunas técnicas configuráveis por categoria. Chips dos filtros ativos aparecem acima dos resultados com opção "Limpar tudo".

- **Navegação hierárquica:** página-índice com todas as categorias e subcategorias em árvore.
- **Filtros paramétricos dinâmicos:** atributos técnicos por categoria (tensão, corrente, protocolo, IP, rosca, diâmetro).
- **Filtros comerciais:** fabricante, faixa de preço, disponibilidade em estoque, prazo de entrega, condição (novo/recondicionado).
- **Três modos de visualização:** grade (cards), lista (detalhada) e tabela paramétrica comparável.
- **Ordenação:** relevância, menor/maior preço, estoque, mais vendidos, lançamentos.
- **Paginação e "carregar mais":** com estado preservado na URL (filtros compartilháveis).
- **Ações rápidas por item:** adicionar ao carrinho, favoritar, cotar, comparar (ações autenticadas abrem modal de login).
- **Comparador de produtos:** seleção de até 4 itens para comparação lado a lado.
- **Preço escalonado visível:** indicação "a partir de R$ X em 100 un."
- **SEO de categoria:** URLs amigáveis, meta tags, breadcrumb estruturado e conteúdo descritivo.

---

## 3. Resultados de Busca
**Rota:** `/busca?q=...` · **Acesso:** público

**UI visual:** Similar à listagem de categoria, mas com cabeçalho "Resultados para 'termo'", sugestões de correção ("Você quis dizer...") e chips de categorias relacionadas no topo. Resultados exibem destaque (highlight) do termo pesquisado. Quando não há resultados, mostra ilustração amigável, dicas de busca e CTA "Não encontrou? Solicite uma cotação de item especial".

- **Busca por part number:** correspondência exata e parcial com o código do fabricante e SKU interno.
- **Tolerância a erros de digitação:** busca fuzzy e sinônimos (ex.: "inversor" ↔ "drive VFD").
- **Busca por especificação:** termos técnicos como "sensor indutivo M12 PNP".
- **Facetas automáticas:** filtros gerados a partir dos resultados.
- **Agrupamento por categoria:** contagem de resultados por categoria clicável.
- **Destaque do termo:** highlight nos títulos e descrições.
- **Busca de equivalentes/cross-reference:** sugere produtos substitutos de outros fabricantes.
- **Histórico de buscas:** salvo localmente e, para logados, sincronizado.
- **Sem resultados → RFQ:** atalho para solicitar item não catalogado com o termo pré-preenchido.
- **Analytics de busca:** registro de termos sem resultado para o admin enriquecer o catálogo.

---

## 4. Detalhe do Produto
**Rota:** `/produto/[slug]-[sku]` · **Acesso:** público

**UI visual:** Layout em três zonas: galeria à esquerda (imagem principal com zoom, miniaturas, visualização 360° e vídeo), bloco central com título, fabricante (logo), part number, SKU, badges (estoque, RoHS, novo) e resumo técnico; bloco direito tipo "buy box" fixo ao rolar, com tabela de preços escalonados, campo de quantidade, prazo de entrega e botões primários **Adicionar ao carrinho** e **Solicitar cotação**, além de favoritar. Abaixo, abas: Especificações, Documentos, Compatíveis/Acessórios, Avaliações e Perguntas.

- **Galeria de mídia:** fotos em alta resolução, zoom, 360°, vídeos e modelos CAD 3D (STEP) para download.
- **Tabela de especificações técnicas:** atributos estruturados, copiáveis e exportáveis.
- **Preço por faixa de quantidade:** tabela escalonada (1, 10, 100, 1000+) com preço unitário e total calculado.
- **Disponibilidade e prazo:** estoque em tempo real, estoque de fábrica, lead time e data estimada de entrega.
- **Quantidade mínima e múltiplos (MOQ):** validação automática no campo de quantidade.
- **Documentos técnicos:** datasheets, manuais, certificados, desenhos e notas de aplicação (Firebase Storage).
- **Ações autenticadas:** carrinho, favoritos, cotação e "avise-me quando chegar" (exigem login via modal).
- **Produtos relacionados:** acessórios, compatíveis, substitutos e "quem comprou também comprou".
- **Calculadora de frete:** estimativa por CEP sem necessidade de login.
- **SEO de produto:** Schema.org Product/Offer, Open Graph, URL canônica e compartilhamento.

---

## 5. Página do Fabricante / Marca
**Rota:** `/fabricantes` e `/fabricantes/[slug]` · **Acesso:** público

**UI visual:** O índice exibe grade alfabética de logos com filtro por letra e busca. A página individual tem banner com logo e descrição do fabricante, linhas de produtos em cards, categorias atendidas e lista de produtos com os mesmos filtros do catálogo. Selo "Distribuidor autorizado" em destaque.

- **Índice A–Z de fabricantes:** com busca e filtro por segmento.
- **Perfil do fabricante:** descrição, país, site oficial e certificações.
- **Selo de distribuidor autorizado:** garantia de procedência.
- **Categorias do fabricante:** atalhos para subcategorias filtradas.
- **Listagem filtrada:** produtos da marca com filtros paramétricos.
- **Lançamentos da marca:** carrossel de novidades.
- **Materiais da marca:** catálogos PDF e vídeos institucionais.
- **Ofertas exclusivas:** promoções vinculadas ao fabricante.
- **Seguir fabricante:** notificações de novidades (requer login).
- **SEO:** páginas indexáveis por marca.

---

## 6. Login / Cadastro / Recuperação
**Rota:** `/entrar`, `/cadastro`, `/recuperar-senha` (também disponível como modal) · **Acesso:** público

**UI visual:** Tela dividida: à esquerda, painel com imagem industrial e benefícios da conta ("Cotações rápidas", "Preços por volume", "Histórico de pedidos"); à direita, formulário minimalista com abas Entrar/Criar conta. Botões de login social em destaque. O modo modal é compacto, centralizado, mantendo a página de fundo esmaecida e retornando o usuário ao ponto de origem.

- **Login por e-mail/senha:** Firebase Auth com validação e mensagens claras.
- **Login social/SSO:** Google e Microsoft (contas corporativas).
- **Link mágico por e-mail:** login sem senha (opcional).
- **Cadastro PF/PJ:** tipo de conta; para PJ, CNPJ com consulta automática da razão social e endereço.
- **Dados profissionais:** cargo, setor de atuação, área de interesse.
- **Verificação de e-mail:** obrigatória antes de comprar.
- **Recuperação de senha:** fluxo por e-mail com token.
- **Ação pendente preservada:** após login, executa a ação que disparou o modal (ex.: adicionar ao carrinho).
- **Mescla de carrinho anônimo:** itens do localStorage migram para a conta.
- **Consentimentos LGPD:** aceite de termos e preferências de comunicação.

---

## 7. Carrinho
**Rota:** `/carrinho` · **Acesso:** autenticado

**UI visual:** Lista de itens em formato de tabela responsiva (imagem, descrição, part number, disponibilidade, quantidade editável, preço unitário escalonado, subtotal) à esquerda; à direita, card de resumo fixo com subtotal, frete estimado, impostos, cupom e botões **Finalizar compra** e **Converter em cotação**. Avisos de estoque e MOQ aparecem como alertas inline em amarelo.

- **Edição de quantidade:** com recálculo automático da faixa de preço.
- **Adição rápida por part number:** campo "Quick Order" para inserir SKUs e quantidades.
- **Importação de BOM:** upload CSV/XLSX com mapeamento de colunas.
- **Referência do cliente por item:** campo para código interno ou centro de custo.
- **Alertas de estoque/MOQ:** sugere quantidade válida ou alternativas.
- **Cálculo de frete:** por CEP com múltiplas transportadoras.
- **Cupons e descontos:** aplicação e validação via Cloud Function.
- **Salvar para depois / mover para favoritos.**
- **Converter carrinho em cotação:** gera RFQ com todos os itens.
- **Exportar/compartilhar carrinho:** PDF, CSV ou link para aprovação interna.

---

## 8. Checkout
**Rota:** `/checkout` (etapas: `/checkout/entrega`, `/checkout/pagamento`, `/checkout/revisao`) · **Acesso:** autenticado

**UI visual:** Fluxo em etapas com stepper horizontal no topo (Entrega › Pagamento › Revisão). Layout sem distrações (header simplificado), formulário à esquerda e resumo do pedido fixo à direita. Selos de segurança e meios de pagamento visíveis. Tela final de confirmação com número do pedido, animação de sucesso e próximos passos.

- **Seleção de endereço:** endereços salvos, novo endereço com autocompletar por CEP.
- **Dados fiscais:** CNPJ, inscrição estadual e e-mail para NF-e.
- **Opções de frete:** transportadoras, prazo e custo; retirada no local.
- **Pagamento online:** cartão, Pix e boleto via gateway.
- **Pagamento B2B faturado:** boleto a prazo (28/56 dias) para clientes com crédito aprovado.
- **Número de ordem de compra (PO):** campo e upload do documento da PO.
- **Entrega parcial ou total:** escolha de envio fracionado conforme disponibilidade.
- **Revisão final:** itens, impostos, frete e condições com aceite dos termos.
- **Confirmação:** número do pedido, e-mail automático e link de acompanhamento.
- **Prevenção a fraudes e idempotência:** criação do pedido via Cloud Function transacional.

---

## 9. Solicitação de Cotação (RFQ)
**Rota:** `/cotacao/nova` · **Acesso:** autenticado

**UI visual:** Formulário em cards empilhados: itens (tabela editável com busca de produto inline e linhas para itens não catalogados), condições comerciais (prazo, local de entrega, pagamento desejado), anexos (drag-and-drop) e observações. Painel lateral mostra resumo e prazo estimado de resposta. Visual sóbrio, com destaque em laranja para o CTA **Enviar cotação**.

- **Itens catalogados:** busca e inclusão de produtos com quantidade desejada.
- **Itens não catalogados:** descrição livre, fabricante, part number e foto.
- **Importação de BOM/planilha:** com validação e correspondência automática de SKUs.
- **Múltiplas quantidades por item:** cotar faixas (ex.: 50/200/1000).
- **Preço-alvo opcional:** campo de target price por item.
- **Condições comerciais:** prazo desejado, incoterm, frete, forma de pagamento.
- **Anexos:** desenhos, especificações e PDFs (Firebase Storage).
- **Projeto/referência:** nome do projeto e número interno.
- **Rascunho automático:** salva progresso para envio posterior.
- **Confirmação e SLA:** número da RFQ e prazo de resposta comunicados por e-mail.

---

## 10. Minhas Cotações (Lista e Detalhe)
**Rota:** `/conta/cotacoes` e `/conta/cotacoes/[id]` · **Acesso:** autenticado

**UI visual:** Lista com cards ou tabela com status coloridos (Enviada, Em análise, Respondida, Aprovada, Expirada). O detalhe exibe uma linha do tempo vertical do histórico, a proposta do vendedor lado a lado com o solicitado, contador de validade e thread de mensagens estilo chat. Botões **Aceitar e comprar**, **Negociar** e **Recusar** em destaque.

- **Listagem com filtros:** status, data, projeto e valor.
- **Status em tempo real:** atualização via Firestore listeners.
- **Comparativo solicitado × proposto:** quantidades, preços e prazos.
- **Validade da proposta:** contador e alerta de expiração.
- **Chat com o vendedor:** mensagens e anexos vinculados à cotação.
- **Contraproposta:** ajuste de quantidades ou preço-alvo.
- **Aceite parcial:** selecionar apenas alguns itens.
- **Converter em pedido:** leva itens com preço negociado ao checkout.
- **Download da proposta:** PDF oficial com dados da empresa.
- **Duplicar cotação:** reaproveitar uma RFQ anterior.

---

## 11. Favoritos e Listas de Projeto
**Rota:** `/conta/favoritos` e `/conta/listas/[id]` · **Acesso:** autenticado

**UI visual:** Grade de cards de produtos com preço atual, variação de preço (seta verde/vermelha) e estoque. Sidebar com listas nomeadas criadas pelo usuário (ex.: "Projeto Linha 3"). Ações em massa via barra flutuante ao selecionar itens.

- **Favoritar com um clique:** coração em qualquer card ou página de produto.
- **Múltiplas listas nomeadas:** organização por projeto, máquina ou cliente.
- **Quantidade e nota por item:** para planejar compras.
- **Alertas de preço:** notificação quando o preço cair.
- **Alertas de estoque:** aviso quando item voltar a ficar disponível.
- **Ações em massa:** adicionar ao carrinho, cotar ou remover.
- **Compartilhar lista:** link com colegas da mesma empresa.
- **Exportar lista:** CSV/PDF.
- **Sincronização multi-dispositivo:** via Firestore.
- **Converter lista em cotação:** RFQ com todos os itens.

---

## 12. Área do Cliente – Dashboard e Pedidos
**Rota:** `/conta`, `/conta/pedidos`, `/conta/pedidos/[id]` · **Acesso:** autenticado

**UI visual:** Layout com menu lateral (Visão geral, Pedidos, Cotações, Favoritos, Endereços, Empresa, Financeiro, Configurações). A visão geral apresenta cards-resumo (pedidos em andamento, cotações abertas, limite de crédito) e lista dos últimos pedidos. O detalhe do pedido mostra stepper de rastreamento (Confirmado › Separação › Faturado › Enviado › Entregue), itens e documentos.

- **Visão geral:** KPIs de pedidos, cotações e gastos do período.
- **Histórico de pedidos:** filtros por status, data, PO e valor.
- **Rastreamento:** status detalhado e código da transportadora.
- **Documentos fiscais:** download de NF-e (XML/PDF) e boletos.
- **Recompra rápida:** repetir pedido inteiro ou itens.
- **Solicitação de devolução/RMA:** abertura com motivo e fotos.
- **Gestão de endereços:** entrega e cobrança múltiplos.
- **Conta empresarial multiusuário:** convidar colegas com papéis (comprador, aprovador, visualizador).
- **Fluxo de aprovação interna:** pedidos acima de um valor exigem aprovação do gestor.
- **Financeiro:** limite de crédito, títulos em aberto e extrato.

---

## 13. Perfil e Configurações
**Rota:** `/conta/configuracoes` · **Acesso:** autenticado

**UI visual:** Página em seções com cards (Dados pessoais, Segurança, Notificações, Preferências, Privacidade), formulários inline com salvamento por seção e toasts de confirmação.

- **Dados pessoais:** nome, telefone, cargo e foto.
- **Dados da empresa:** CNPJ, IE, segmento (editáveis pelo admin da conta).
- **Alterar senha e e-mail.**
- **Autenticação em dois fatores (2FA).**
- **Sessões ativas:** encerrar sessões em outros dispositivos.
- **Preferências de notificação:** e-mail, WhatsApp e push por tipo de evento.
- **Idioma e moeda.**
- **Integrações:** chave de API para consultar preços/estoque (clientes avançados).
- **Privacidade LGPD:** exportar dados e solicitar exclusão.
- **Excluir conta.**

---

## 14. Suporte, Conteúdo e Institucional
**Rota:** `/suporte`, `/contato`, `/blog`, `/sobre`, `/termos`, `/privacidade` · **Acesso:** público (tickets exigem login)

**UI visual:** Central de ajuda com barra de busca em destaque, cards de categorias de FAQ e widget de chat flutuante no canto inferior direito. O blog/conteúdo técnico usa layout editorial com imagem de capa e produtos relacionados ao final dos artigos. Páginas institucionais em tipografia legível com índice lateral.

- **FAQ pesquisável:** pedidos, pagamentos, frete, devoluções e cotações.
- **Chat ao vivo / WhatsApp:** atendimento comercial e técnico.
- **Formulário de contato:** roteado por assunto ao setor responsável.
- **Abertura de tickets:** vinculados a pedidos (requer login).
- **Suporte técnico de aplicação:** pedido de ajuda de engenharia para seleção de componentes.
- **Blog e notas de aplicação:** artigos técnicos com produtos vinculados.
- **Sobre a empresa:** história, certificações, parceiros.
- **Políticas:** termos de uso, privacidade, trocas e devoluções, frete.
- **Banner de cookies LGPD:** gestão de consentimento.
- **SEO de conteúdo:** artigos indexáveis gerando tráfego orgânico.
