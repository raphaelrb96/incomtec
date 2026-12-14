/**
 * INCOMTEC - Prototipagem e Tipagem de Dados (TypeScript)
 * Catálogo Digital Híbrido B2B (E-commerce + Cotações)
 * 
 * Ponto de entrada unificado que exporta todos os esquemas e tipos
 * divididos por módulos de domínio da aplicação.
 */

// 1. Tipos Comuns e Utilitários (IDs, Endereço, Moeda, Dimensões, Paginação)
export * from './common';

// 2. Autenticação e Perfis (Firebase Auth, Perfis B2B, Claims, RBAC)
export * from './auth';

// 3. Catálogo e Produtos (Produtos, Categorias, Fabricantes, Atributos Paramétricos, Preço Escalonado)
export * from './catalog';

// 4. Carrinho de Compras (Itens, Cupons, Frete, Referências B2B)
export * from './cart';

// 5. Cotações / RFQ (Solicitações, Propostas, Negociação, SLAs)
export * from './quotes';

// 6. Pedidos de Venda (Checkout, Faturamento NF-e, Remessas, Ordens de Compra PO)
export * from './orders';

// 7. Clientes e Contas Corporativas (PJ, Limite de Crédito, Contatos da Empresa)
export * from './customers';

// 8. Estoque e Inventário (Multi-depósito, Reservas, Movimentações, Alertas)
export * from './inventory';

// 9. Financeiro (Contas a Receber, Boletos Faturados, Comissões)
export * from './finance';

// 10. Suporte e Atendimento (Tickets, Chamados de Aplicação, Chat)
export * from './support';

// 11. CMS e Vitrine (Banners, Seções Curadas, Blog Técnico, Páginas Institucionais)
export * from './cms';

// 12. Auditoria e Logs (Rastreabilidade de Ações Críticas Administrativas)
export * from './audit';

// 13. Telemetria, Custos e Catálogo Multi-Plataforma de IA
export * from './ai';

// 14. Arquitetura de Metrics Ledger (4 Camadas)
export * from './ledger';
