import { BaseEntity, DateField } from '../common';

export type BannerTarget = '_self' | '_blank';

export interface HomeBanner extends BaseEntity {
  title: string;
  subtitle?: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  linkUrl: string;
  target: BannerTarget;
  order: number;
  isActive: boolean;
  startDate?: DateField;
  endDate?: DateField;
}

export interface CuratedShowcaseSection extends BaseEntity {
  title: string; // Ex: "Sensores para Robótica", "Lançamentos Siemens"
  subtitle?: string;
  type: 'manual_products' | 'category' | 'manufacturer' | 'bestsellers' | 'on_sale';
  productSkus?: string[];
  filterCategoryId?: string;
  filterManufacturerId?: string;
  limit: number;
  order: number;
  isActive: boolean;
}

export interface BlogPost extends BaseEntity {
  title: string;
  slug: string;
  summary: string;
  contentMarkdown: string;
  coverImageUrl?: string;
  authorName: string;
  authorRole?: string;
  tags: string[];
  relatedProductSkus?: string[]; // Permite linkar produtos diretamente no artigo técnico
  publishedAt?: DateField;
  isPublished: boolean;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
}

export interface InstitutionalPage extends BaseEntity {
  slug: string; // Ex: "sobre-nos", "politica-de-privacidade", "termos-de-compra"
  title: string;
  contentHtmlOrMarkdown: string;
  lastUpdatedDate: string;
}
