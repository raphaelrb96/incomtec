import { BaseEntity, DimensionWeight } from '../common';

export type ProductStatus = 'draft' | 'published' | 'scheduled' | 'quote_only' | 'archived';
export type ProductCondition = 'new' | 'refurbished' | 'surplus';

export interface TierPrice {
  minQuantity: number;
  unitPrice: number; // Ex: 100+ un = R$ 45.00
}

export interface TechnicalSpecification {
  code?: string; // Chave normalizada p/ indexação (ex: "operating_voltage", "ip_rating")
  name: string; // Ex: "Tensão de Operação", "Interface", "Grau de Proteção"
  value: string; // Ex: "24VDC", "Modbus-RTU / RS-485", "IP67"
  numericValue?: number; // Para filtros de faixa (range slider: ex: 24)
  unit?: string; // Ex: "VDC", "A", "mm"
  isFilterable?: boolean;
}

export interface ProductDocument {
  id: string;
  title: string; // Ex: "Datasheet PDF", "Manual de Operação", "Desenho 2D/3D STEP"
  type: 'datasheet' | 'manual' | 'certificate' | 'cad_step' | 'schematic' | 'other';
  url: string; // URL do Firebase Storage
  fileSize?: number; // Bytes
  uploadedAt: string;
}

export interface ProductMedia {
  id: string;
  type: 'image' | 'video' | 'spin360';
  url: string;
  thumbnailUrl?: string;
  isPrimary: boolean;
  altText?: string;
  order: number;
}

/**
 * Nível 1 da Hierarquia Industrial: Departamento
 * Ex: Automação Industrial, Robótica & Motion, Pneumática & Hidráulica,
 *     Elétrica & Painéis, Instrumentação & Sensores, Segurança de Máquinas (NR-12).
 * Cada Departamento agrupa múltiplas Categorias e suporta dezenas de milhares de SKUs.
 */
export interface Department extends BaseEntity {
  code: string; // Ex: "DEPT-AUTO", "DEPT-ROB", "DEPT-PNEU"
  name: string; // Ex: "Automação Industrial"
  slug: string; // Ex: "automacao-industrial"
  description?: string;
  iconName?: string; // Nome do ícone Lucide ou URL customizada
  iconUrl?: string;
  coverImageUrl?: string; // Imagem de capa principal exibida na vitrine pública
  bannerUrl?: string;
  order: number;
  isActive: boolean;

  // Contadores desnormalizados (atualizados via Cloud Functions para alta escala)
  categoryCount: number;
  productCount: number;

  // SEO
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
}

export interface CategoryAttributeTemplate {
  code: string; // Ex: "supply_voltage", "sensing_distance_mm", "ip_rating"
  name: string; // Ex: "Tensão de Alimentação"
  dataType: 'string' | 'number' | 'boolean' | 'enum';
  unit?: string; // Ex: "VDC", "mm", "bar"
  allowedValues?: string[];
  isFilterable: boolean;
  showInParametricTable: boolean; // Exibir como coluna na tabela estilo Mouser/DigiKey
  filterOrder?: number;
}

/**
 * Nível 2+ da Hierarquia Industrial: Categoria / Subcategoria
 * Pertence obrigatoriamente a um Departamento e suporta múltiplos níveis (árvore)
 * com milhares de SKUs por categoria.
 */
export interface Category extends BaseEntity {
  code?: string; // Ex: "CAT-CLP", "CAT-SEN-IND"
  departmentId: string; // Vínculo obrigatório com o Departamento pai
  departmentSlug: string; // Desnormalizado para rotas e filtros rápidos
  departmentName: string; // Desnormalizado para breadcrumbs sem joins extras

  name: string;
  slug: string;
  parentId?: string | null; // Subcategoria (null se for categoria raiz do Departamento)
  level: number; // 1 = Categoria raiz no Departamento, 2 = Subcategoria, 3 = Folha
  ancestorIds: string[]; // IDs das categorias ancestrais para consulta eficiente
  hierarchyPath: string[]; // Ex: ["automacao-industrial", "clps", "modulos-es"]
  description?: string;
  iconUrl?: string;
  coverImageUrl?: string; // Imagem de capa da categoria exibida na vitrine pública
  bannerUrl?: string;
  order: number;
  isActive: boolean;

  // Contador desnormalizado para exibir quantidade de SKUs (ex: "4.280 SKUs")
  productCount: number;

  // Templates de atributos técnicos e colunas paramétricas desta categoria
  attributeTemplates?: CategoryAttributeTemplate[];

  // SEO
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
}

export interface Manufacturer extends BaseEntity {
  name: string;
  slug: string;
  logoUrl?: string;
  website?: string;
  country?: string;
  isAuthorizedDistributor: boolean;
  description?: string;
  departmentIds?: string[]; // Departamentos em que o fabricante atua
  productCount?: number;
  order: number;
  isActive: boolean;
}

/**
 * Modelo de atendimento logístico híbrido da INCOMTEC:
 * - local_stock: disponível apenas quando há saldo físico no CD próprio
 * - supplier_stock: operação sem estoque local (cross-docking / backorder direto do fornecedor)
 * - hybrid: atende pelo CD local quando há saldo e automaticamente pelo fornecedor quando zerado
 * - made_to_order: fabricado / configurado sob encomenda
 */
export type FulfillmentMode = 'local_stock' | 'supplier_stock' | 'hybrid' | 'made_to_order';

/**
 * Resumo desnormalizado de estoque no documento do Produto para listagens
 * de alta escala (milhares de SKUs por categoria) sem precisar de N+1 leituras.
 */
export interface ProductStockSummary {
  fulfillmentMode: FulfillmentMode;
  totalAvailable: number; // Saldo físico no CD próprio
  inStock: boolean; // True se há pronta entrega no CD próprio
  allowBackorderPurchase: boolean; // True = aceita compra em tempo real mesmo com estoque local zerado (via fornecedor)
  leadTimeDays: number; // Prazo estimado de expedição/entrega
  supplierAvailable?: number; // Saldo informado pelo fornecedor/fábrica
  supplierLeadTimeDays?: number; // Prazo de recebimento/envio a partir do fornecedor
  primarySupplierName?: string;
}

/**
 * Nível 3 (Folha de Alta Escala): SKU de Produto
 * Projetado para escalar para milhares de SKUs por categoria e centenas de milhares no catálogo.
 */
export interface Product extends BaseEntity {
  sku: string; // Código SKU interno único (ex: "INC-SEN-0042")
  partNumber: string; // Código do fabricante / MPN (ex: "E2B-M12KS04-WP-B1")
  partNumberNormalized?: string; // Sem hífens/espaços em uppercase p/ busca instantânea ("E2BM12KS04WPB1")
  name: string;
  slug: string;

  // Hierarquia completa (Departamento → Categoria → Subcategorias)
  departmentId: string;
  departmentSlug: string;
  departmentName: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  ancestorCategoryIds: string[]; // Permite filtrar todos os SKUs de qualquer nó da árvore
  categoryPath: string[]; // Ex: ["automacao-industrial", "sensores", "indutivos"]

  // Fabricante
  manufacturerId: string;
  manufacturerName: string;

  description: string;
  shortDescription?: string;
  condition: ProductCondition;
  status: ProductStatus;

  // Preço e Quantidade (Inspiração Mouser / DigiKey)
  basePrice: number;
  unitCost?: number; // Custo unitário de aquisição (CMV padrão)
  tierPrices: TierPrice[]; // Escalonamento de preço por volume
  moq: number; // Minimum Order Quantity (Quantidade Mínima)
  orderMultiple: number; // Múltiplo de compra (ex: de 10 em 10)
  requiresQuoteOnly: boolean; // Se true, esconde botão de compra direta e só permite cotação

  // Resumo de Estoque (desnormalizado para performance em listagens grandes)
  stockSummary?: ProductStockSummary;

  // Dados Fiscais / B2B
  ncm: string; // Nomenclatura Comum do Mercosul
  ean?: string;
  originCountry?: string;

  // Dimensões e Logística
  dimensions?: DimensionWeight;

  // Atributos Paramétricos & Mídia
  specifications: TechnicalSpecification[];
  /**
   * Mapa chave-valor indexável para filtros facetados em alta escala
   * (ex: { supply_voltage: "24VDC", ip_rating: "IP67", diameter_mm: 12 })
   */
  filterableSpecs?: Record<string, string | number | boolean>;
  media: ProductMedia[];
  documents: ProductDocument[];

  // Relações
  relatedProductSkus?: string[]; // Acessórios / Sugestões
  crossReferenceSkus?: string[]; // Peças substitutas ou equivalentes de outros fabricantes

  // SEO
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
  };
}

/**
 * Filtros e paginação por cursor para consultas em categorias com milhares de SKUs
 */
export interface CatalogQueryFilter {
  departmentId?: string;
  categoryId?: string;
  manufacturerIds?: string[];
  status?: ProductStatus[];
  condition?: ProductCondition[];
  inStockOnly?: boolean;
  priceMin?: number;
  priceMax?: number;
  specs?: Record<string, string[] | { min?: number; max?: number }>;
  search?: string;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'stock_desc' | 'newest';
  pageSize?: number;
  cursorSku?: string;
}
