# Roadmap de Implementação – Portal do Comprador (`apps/client`)

Plano de execução dividido em **3 etapas** para transformar o `apps/client` no portal completo do comprador final (PF e PJ), cobrindo autenticação, perfil fiscal, cotações/orçamentos, favoritos, carrinho, carteira digital/crédito e checkout híbrido.

---

## Etapa 1: Identidade, Acesso PF/PJ e Perfil Fiscal
Foco em permitir que o comprador se cadastre (Pessoa Física ou Pessoa Jurídica), faça login e gerencie seus dados fiscais e endereços.

- [ ] **1.1. Autenticação (`/entrar`, `/recuperar-senha` e Modal de Login)**
  - Login com e-mail/senha via Firebase Auth (`authService.ts`).
  - Login social (Google/Microsoft) e fluxo de recuperação de senha.
  - Modal de login rápido acionado na vitrine quando usuário anônimo clica em *Comprar*, *Cotar* ou *Favoritar*, preservando a ação pendente após autenticação.
- [ ] **1.2. Cadastro Guiado PF & PJ (`/cadastro`)**
  - Seletor de tipo de conta: **Pessoa Física (PF)** vs **Pessoa Jurídica (PJ)**.
  - Validação com `zod` + `react-hook-form`: CPF/telefone (PF) e CNPJ/Razão Social/Inscrição Estadual (PJ).
  - Aceite de termos LGPD e criação automática do documento do cliente no Firestore (`customers`).
- [ ] **1.3. Perfil, Empresa & Endereços (`/perfil`)**
  - Edição de dados cadastrais e fiscais.
  - Gestão de múltiplos endereços (Faturamento, Entrega/Obra, Almoxarifado) com busca por CEP e definição de endereço padrão.
  - Upload de documentos da empresa (Cartão CNPJ / Contrato Social) para análise de crédito PJ.

---

## Etapa 2: Cotações (RFQ), Orçamentos e Favoritos
Foco na jornada de pesquisa, salvamento de itens recorrentes e negociação de preços/prazos.

- [ ] **2.1. Lista de Favoritos (`/favoritos`)**
  - Salvar/remover produtos diretamente dos cards da vitrine e página de produto.
  - Organização em listas/pastas por projeto (ex.: *"Manutenção Preventiva"*, *"Painel Linha 2"*).
  - Ações em lote: selecionar múltiplos favoritos para **Adicionar ao Carrinho** ou **Solicitar Cotação**.
- [ ] **2.2. Solicitação de Cotação / RFQ (`/cotacoes/nova`)**
  - Criação de cotação a partir de busca por SKU/Part Number ou inclusão manual de item especial.
  - Upload de lista de materiais (**BOM** em CSV/Excel) ou anexo técnico (PDF).
  - Definição de quantidades, prazo desejado e observações técnicas.
- [ ] **2.3. Gestão de Cotações e Orçamentos (`/cotacoes` e `/cotacoes/[id]`)**
  - Listagem filtrada por status (`Rascunho`, `Em Análise`, `Orçamento Recebido`, `Aprovada`, `Expirada`).
  - Visualização da proposta enviada pelo Admin: preços unitários, descontos por volume, frete, prazo e data de validade.
  - Botões de ação: **Aprovar e Converter em Pedido** (envia para o checkout com preço travado), **Solicitar Revisão / Contraproposta** e **Exportar Proposta em PDF**.

---

## Etapa 3: Carrinho, Carteira Digital, Checkout Híbrido e Pedidos
Foco na conversão financeira, meios de pagamento adaptados ao mercado brasileiro (PF e PJ) e pós-venda.

- [ ] **3.1. Carrinho de Compras (`/carrinho`)**
  - Tabela de itens com validação de quantidade mínima (MOQ) e recálculo automático de preço escalonado por volume.
  - Mescla automática do carrinho anônimo (`localStorage`) com o Firestore ao fazer login.
  - Simulador de frete por CEP e botão alternativo **"Converter Carrinho em Cotação (RFQ)"**.
- [ ] **3.2. Carteira Digital & Limite de Crédito PJ (`/carteira`)**
  - Exibição de **Saldo Disponível** (cashback, estornos, pré-pago) e **Limite de Crédito Faturado PJ** (Total, Utilizado e Disponível).
  - Extrato financeiro detalhado (entradas, saídas, faturas em aberto e 2ª via de boletos).
  - Formulário rápido para solicitar análise/aumento de limite de crédito.
- [ ] **3.3. Checkout Híbrido (`/checkout`)**
  - Seleção de endereço de entrega e confirmação dos dados de faturamento (NF-e).
  - Meios de pagamento:
    - **Pix Instantâneo** (QR Code + Copia e Cola com desconto à vista).
    - **Boleto Híbrido** (código de barras + QR Code Pix).
    - **Boleto Faturado PJ** (15/30/45/60 dias para CNPJs com crédito aprovado).
    - **Cartão de Crédito** (parcelamento transparente).
    - **Saldo da Carteira** (uso integral ou combinado com Pix/Cartão).
- [ ] **3.4. Meus Pedidos & Pós-Venda (`/pedidos` e `/pedidos/[id]`)**
  - Histórico de pedidos com filtros por status e período.
  - Linha do tempo de rastreamento, download de **DANFE (PDF) / XML da NF-e**, 2ª via de boleto e botão **Comprar Novamente**.
