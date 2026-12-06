export type BrandLogoSource = 'external' | 'storage' | 'none';

export interface BrandRecord {
  id: string;
  name: string;
  slug: string;
  code: string;
  logoUrl: string;
  logoSource: BrandLogoSource;
  logoIsExternal: boolean;
  websiteUrl: string;
  country: string;
  description: string;
  sectionTypes: string[];
  departmentIds: string[];
  departmentNames: string[];
  categoryIds: string[];
  isAuthorizedDistributor: boolean;
  isFeatured: boolean;
  isActive: boolean;
  productCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type BrandInput = Omit<BrandRecord, 'id' | 'createdAtMs' | 'updatedAtMs'>;
