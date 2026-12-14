'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Save,
  Globe,
  Package,
  DollarSign,
  Sliders,
  Image as ImageIcon,
  Boxes,
  Link2,
  Plus,
  Trash2,
  FileText,
  Upload,
  CheckCircle2,
  ShoppingCart,
  Eye,
  Sparkles,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { productsRepo, categoriesRepo } from '@/lib/firestore/repository';
import { recordProductLedgerBatch } from '@/lib/ledger/ledgerClient';
import { subscribeBrands } from '@/lib/firestore/brandService';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { formatCurrency, cn } from '@/lib/utils';
import { MediaLibraryModal } from '@/components/media/MediaLibraryModal';

interface TierPriceRow {
  minQuantity: number;
  unitPrice: number;
}

interface SpecRow {
  name: string;
  value: string;
  unit: string;
  isFilterable: boolean;
}

interface DocRow {
  id: string;
  title: string;
  type: string;
  url: string;
}

interface ProductEditorFormProps {
  mode: 'create' | 'edit';
  productId?: string;
}

type EditorTab = 'geral' | 'precos' | 'especificacoes' | 'midia' | 'estoque' | 'relacionados';

const TABS: {
  id: EditorTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'geral', label: 'Geral & Fiscais', icon: Package },
  { id: 'precos', label: 'Preços Escalonados', icon: DollarSign },
  { id: 'especificacoes', label: 'Especificações', icon: Sliders },
  { id: 'midia', label: 'Mídia & 3D', icon: ImageIcon },
  { id: 'estoque', label: 'Estoque & Logística', icon: Boxes },
  { id: 'relacionados', label: 'Substitutos', icon: Link2 },
];

export function ProductEditorForm({ mode, productId }: ProductEditorFormProps) {
  const router = useRouter();
  const [existingProduct, setExistingProduct] = useState<any>(null);
  const [departments, setDepartments] = useState<
    Array<{ id: string; name: string; isActive: boolean }>
  >([]);
  const [allCategories, setAllCategories] = useState<
    Array<{
      id: string;
      name: string;
      departmentId: string;
      isActive: boolean;
      attributeTemplates?: Array<{ name: string; unit?: string; isFilterable: boolean }>;
    }>
  >([]);
  const [allBrands, setAllBrands] = useState<
    Array<{ id: string; name: string; country?: string; code?: string; isActive: boolean }>
  >([]);
  const [brandsLoaded, setBrandsLoaded] = useState(false);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubBrands = subscribeBrands(
      (items) => {
        setAllBrands(
          items.map((b) => ({
            id: b.id,
            name: b.name,
            country: b.country,
            code: b.code,
            isActive: b.isActive !== false,
          }))
        );
        setBrandsLoaded(true);
      },
      () => setBrandsLoaded(true)
    );

    const unsubCat = categoriesRepo.subscribe(
      (docs) => {
        const depts: Array<{ id: string; name: string; isActive: boolean }> = [];
        const cats: Array<{
          id: string;
          name: string;
          departmentId: string;
          isActive: boolean;
          attributeTemplates?: Array<{ name: string; unit?: string; isFilterable: boolean }>;
        }> = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            depts.push({
              id: d.id,
              name: String(d.name || d.id),
              isActive: d.isActive !== false,
            });
          } else {
            cats.push({
              id: d.id,
              name: String(d.name || d.id),
              departmentId: String(d.departmentId || 'geral'),
              isActive: d.isActive !== false,
              attributeTemplates: Array.isArray(d.attributeTemplates)
                ? (d.attributeTemplates as Array<{ name: string; unit?: string; isFilterable: boolean }>)
                : [],
            });
          }
        });
        setDepartments(depts);
        setAllCategories(cats);
        setCategoriesLoaded(true);
      },
      () => setCategoriesLoaded(true)
    );

    if (mode === 'edit' && productId) {
      productsRepo
        .getById(productId)
        .then((p) => {
          if (p) setExistingProduct(p);
        })
        .catch(() => {});
    }

    return () => {
      unsubCat();
      unsubBrands();
    };
  }, [mode, productId]);

  const [activeTab, setActiveTab] = useState<EditorTab>('geral');

  // Form state
  const [name, setName] = useState(existingProduct?.name ?? '');
  const [sku, setSku] = useState(existingProduct?.sku ?? '');
  const [partNumber, setPartNumber] = useState(existingProduct?.partNumber ?? '');
  const [departmentId, setDepartmentId] = useState(
    existingProduct?.departmentId ?? ''
  );
  const [categoryId, setCategoryId] = useState(
    existingProduct?.categoryId ?? ''
  );
  const [manufacturerId, setManufacturerId] = useState(
    existingProduct?.manufacturerId ?? ''
  );
  const [condition, setCondition] = useState(existingProduct?.condition ?? 'new');
  const [status, setStatus] = useState(existingProduct?.status ?? 'draft');
  const [ncm, setNcm] = useState(existingProduct?.ncm ?? '');
  const [ean, setEan] = useState(existingProduct?.ean ?? '');
  const [originCountry, setOriginCountry] = useState(existingProduct?.originCountry ?? 'Alemanha');
  const [shortDescription, setShortDescription] = useState(
    existingProduct?.shortDescription ?? ''
  );
  const [description, setDescription] = useState(existingProduct?.description ?? '');

  // Pricing
  const [basePrice, setBasePrice] = useState<number>(existingProduct?.basePrice ?? 0);
  const [moq, setMoq] = useState<number>(existingProduct?.moq ?? 1);
  const [orderMultiple, setOrderMultiple] = useState<number>(existingProduct?.orderMultiple ?? 1);
  const [requiresQuoteOnly, setRequiresQuoteOnly] = useState<boolean>(
    existingProduct?.requiresQuoteOnly ?? false
  );
  const [tierPrices, setTierPrices] = useState<TierPriceRow[]>(
    existingProduct?.tierPrices ?? [{ minQuantity: 1, unitPrice: 0 }]
  );

  // Specs
  const [specifications, setSpecifications] = useState<SpecRow[]>(
    existingProduct?.specifications ?? []
  );

  // Docs & Mídia
  const [documents, setDocuments] = useState<DocRow[]>(existingProduct?.documents ?? []);
  const [productImages, setProductImages] = useState<string[]>(
    existingProduct?.thumbnailUrl ? [existingProduct.thumbnailUrl] : []
  );
  const [mediaModalMode, setMediaModalMode] = useState<'gallery' | 'doc' | null>(null);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState('datasheet');

  // Stock & Hybrid Fulfillment
  const [fulfillmentMode, setFulfillmentMode] = useState<
    'hybrid' | 'supplier_stock' | 'local_stock' | 'made_to_order'
  >('hybrid');
  const [allowBackorderPurchase, setAllowBackorderPurchase] = useState<boolean>(true);
  const [stockAvailable, setStockAvailable] = useState<number>(
    existingProduct?.stockAvailable ?? 0
  );
  const [supplierStock, setSupplierStock] = useState<number>(50);
  const [minStock, setMinStock] = useState<number>(existingProduct?.minStock ?? 5);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(existingProduct?.leadTimeDays ?? 3);
  const [weightKg, setWeightKg] = useState<number>(existingProduct?.weightKg ?? 0.5);

  // Related & Cross-reference
  const [relatedSkus, setRelatedSkus] = useState<string[]>(
    existingProduct?.relatedProductSkus ?? []
  );
  const [crossRefSkus, setCrossRefSkus] = useState<string[]>(
    existingProduct?.crossReferenceSkus ?? []
  );
  const [newRelatedInput, setNewRelatedInput] = useState('');
  const [newCrossRefInput, setNewCrossRefInput] = useState('');

  const manufacturers = useMemo(() => allBrands.filter((b) => b.isActive), [allBrands]);
  const activeDepartments = useMemo(() => departments.filter((d) => d.isActive), [departments]);

  // Hidratar estado quando existingProduct carrega assincronamente no modo edit
  useEffect(() => {
    if (!existingProduct) return;
    setName(existingProduct.name ?? '');
    setSku(existingProduct.sku ?? '');
    setPartNumber(existingProduct.partNumber ?? '');
    if (existingProduct.departmentId !== undefined) setDepartmentId(existingProduct.departmentId ?? '');
    if (existingProduct.categoryId !== undefined) setCategoryId(existingProduct.categoryId ?? '');
    if (existingProduct.manufacturerId !== undefined) {
      setManufacturerId(existingProduct.manufacturerId ?? '');
    }
    if (existingProduct.condition) setCondition(existingProduct.condition);
    if (existingProduct.status) setStatus(existingProduct.status);
    setNcm(existingProduct.ncm ?? '');
    setEan(existingProduct.ean ?? '');
    setOriginCountry(existingProduct.originCountry ?? 'Alemanha');
    setShortDescription(existingProduct.shortDescription ?? '');
    setDescription(existingProduct.description ?? '');
    if (existingProduct.basePrice !== undefined) setBasePrice(Number(existingProduct.basePrice));
    if (existingProduct.moq !== undefined) setMoq(Number(existingProduct.moq));
    if (existingProduct.orderMultiple !== undefined) setOrderMultiple(Number(existingProduct.orderMultiple));
    if (existingProduct.requiresQuoteOnly !== undefined) {
      setRequiresQuoteOnly(Boolean(existingProduct.requiresQuoteOnly));
    }
    if (Array.isArray(existingProduct.tierPrices) && existingProduct.tierPrices.length > 0) {
      setTierPrices(existingProduct.tierPrices);
    }
    if (Array.isArray(existingProduct.specifications)) setSpecifications(existingProduct.specifications);
    if (Array.isArray(existingProduct.documents)) setDocuments(existingProduct.documents);
    const hydratedImages =
      Array.isArray(existingProduct.images) && existingProduct.images.length > 0
        ? existingProduct.images.filter(Boolean)
        : Array.isArray(existingProduct.media) && existingProduct.media.length > 0
          ? existingProduct.media.map((m: { url?: string }) => m.url).filter(Boolean)
          : existingProduct.thumbnailUrl
            ? [existingProduct.thumbnailUrl]
            : existingProduct.imageUrl
              ? [existingProduct.imageUrl]
              : [];
    if (hydratedImages.length > 0) setProductImages(hydratedImages);
    if (existingProduct.stockSummary?.fulfillmentMode) {
      setFulfillmentMode(existingProduct.stockSummary.fulfillmentMode);
    }
    if (existingProduct.stockSummary?.allowBackorderPurchase !== undefined) {
      setAllowBackorderPurchase(Boolean(existingProduct.stockSummary.allowBackorderPurchase));
    }
    if (existingProduct.stockSummary?.supplierAvailable !== undefined) {
      setSupplierStock(Number(existingProduct.stockSummary.supplierAvailable));
    }
    if (existingProduct.stockAvailable !== undefined) {
      setStockAvailable(Number(existingProduct.stockAvailable));
    } else if (existingProduct.stockSummary?.totalAvailable !== undefined) {
      setStockAvailable(Number(existingProduct.stockSummary.totalAvailable));
    }
    if (existingProduct.minStock !== undefined) setMinStock(Number(existingProduct.minStock));
    if (existingProduct.leadTimeDays !== undefined) {
      setLeadTimeDays(Number(existingProduct.leadTimeDays));
    } else if (existingProduct.stockSummary?.leadTimeDays !== undefined) {
      setLeadTimeDays(Number(existingProduct.stockSummary.leadTimeDays));
    }
    if (existingProduct.weightKg !== undefined) setWeightKg(Number(existingProduct.weightKg));
    if (Array.isArray(existingProduct.relatedProductSkus)) setRelatedSkus(existingProduct.relatedProductSkus);
    if (Array.isArray(existingProduct.crossReferenceSkus)) setCrossRefSkus(existingProduct.crossReferenceSkus);
  }, [existingProduct]);

  // Categorias ativas filtradas pelo departamento
  const availableCategories = useMemo(
    () => allCategories.filter((c) => c.isActive && c.departmentId === departmentId),
    [allCategories, departmentId]
  );

  const selectedDepartmentObj = useMemo(
    () => departments.find((d) => d.id === departmentId),
    [departments, departmentId]
  );

  const selectedCategoryObj = useMemo(
    () => allCategories.find((c) => c.id === categoryId),
    [allCategories, categoryId]
  );

  const selectedBrandObj = useMemo(
    () => allBrands.find((b) => b.id === manufacturerId),
    [allBrands, manufacturerId]
  );

  const departmentIssue = useMemo(() => {
    if (!categoriesLoaded || !departmentId) return null;
    if (!selectedDepartmentObj) {
      return {
        type: 'missing' as const,
        message: 'Departamento excluído do catálogo. Selecione um departamento ativo.',
      };
    }
    if (!selectedDepartmentObj.isActive) {
      return {
        type: 'inactive' as const,
        message: `Departamento "${selectedDepartmentObj.name}" está desativado. Selecione um ativo ou reative-o.`,
      };
    }
    return null;
  }, [categoriesLoaded, departmentId, selectedDepartmentObj]);

  const categoryIssue = useMemo(() => {
    if (!categoriesLoaded || !categoryId) return null;
    if (!selectedCategoryObj) {
      return {
        type: 'missing' as const,
        message: 'Categoria excluída do catálogo. Selecione uma categoria válida.',
      };
    }
    if (!selectedCategoryObj.isActive) {
      return {
        type: 'inactive' as const,
        message: `Categoria "${selectedCategoryObj.name}" está desativada. Reatribua antes de publicar.`,
      };
    }
    return null;
  }, [categoriesLoaded, categoryId, selectedCategoryObj]);

  const manufacturerIssue = useMemo(() => {
    if (!brandsLoaded || !manufacturerId) return null;
    if (!selectedBrandObj) {
      return {
        type: 'missing' as const,
        message: `Marca "${existingProduct?.manufacturerName || manufacturerId}" não existe mais no cadastro.`,
      };
    }
    if (!selectedBrandObj.isActive) {
      return {
        type: 'inactive' as const,
        message: `Marca "${selectedBrandObj.name}" está inativa no sistema. Selecione outra ou reative a marca.`,
      };
    }
    return null;
  }, [brandsLoaded, manufacturerId, selectedBrandObj, existingProduct]);

  const hasTaxonomyOrBrandIssue = Boolean(departmentIssue || categoryIssue || manufacturerIssue);

  const selectedManufacturerName =
    selectedBrandObj?.name ??
    (manufacturerId ? existingProduct?.manufacturerName || 'MARCA REMOVIDA' : 'FABRICANTE');

  const handleDepartmentChange = (nextDeptId: string) => {
    setDepartmentId(nextDeptId);
    const firstCat = allCategories.find((c) => c.isActive && c.departmentId === nextDeptId);
    setCategoryId(firstCat ? firstCat.id : '');
  };

  const handleLoadCategoryTemplate = () => {
    const templates = selectedCategoryObj?.attributeTemplates ?? [];
    if (templates.length === 0) {
      toast.info('Esta categoria não possui atributos-template cadastrados.');
      return;
    }
    const existingNames = new Set(specifications.map((s) => s.name.toLowerCase()));
    const toAdd: SpecRow[] = templates
      .filter((t) => !existingNames.has(t.name.toLowerCase()))
      .map((t) => ({
        name: t.name,
        value: '',
        unit: t.unit ?? '',
        isFilterable: t.isFilterable,
      }));
    if (toAdd.length === 0) {
      toast.info('Todos os atributos do template já estão presentes.');
      return;
    }
    setSpecifications((prev) => [...prev, ...toAdd]);
    toast.success(`${toAdd.length} atributos da categoria carregados`);
  };

  const handleSave = async (publish: boolean) => {
    if (!partNumber.trim() || !name.trim() || !manufacturerId) {
      toast.error('Campos obrigatórios pendentes', {
        description:
          'Preencha o Part Number (MPN), Nome Técnico e selecione a Marca / Fabricante na aba Geral.',
      });
      setActiveTab('geral');
      return;
    }
    if (publish && hasTaxonomyOrBrandIssue) {
      toast.error('Corrija os vínculos pendentes antes de publicar', {
        description:
          'Este produto aponta para uma Marca, Departamento ou Categoria removida ou desativada.',
      });
      setActiveTab('geral');
      return;
    }

    const cleanPartNumber = partNumber.trim();
    const cleanSku = sku.trim() || cleanPartNumber;
    const nextStatus = publish ? (requiresQuoteOnly ? 'quote_only' : 'published') : 'draft';
    const resolvedSlug =
      existingProduct?.slug ||
      `${cleanPartNumber}-${name}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    const primaryImage = productImages[0] ?? '';

    const payload = {
      sku: cleanSku,
      partNumber: cleanPartNumber,
      partNumberNormalized: cleanPartNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
      name: name.trim(),
      slug: resolvedSlug,
      departmentId: departmentId || 'geral',
      departmentName:
        selectedDepartmentObj?.name ?? existingProduct?.departmentName ?? 'Geral',
      categoryId: categoryId || 'geral',
      categoryName:
        selectedCategoryObj?.name ?? existingProduct?.categoryName ?? 'Geral',
      manufacturerId,
      manufacturerName:
        selectedBrandObj?.name ??
        existingProduct?.manufacturerName ??
        selectedManufacturerName,
      condition,
      status: nextStatus,
      ncm: ncm.trim(),
      ean: ean.trim(),
      originCountry: originCountry.trim(),
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      basePrice: Number(basePrice) || 0,
      moq: Number(moq) || 1,
      orderMultiple: Number(orderMultiple) || 1,
      requiresQuoteOnly,
      tierPrices: tierPrices.filter((t) => Number(t.minQuantity) > 0),
      specifications: specifications.filter((s) => s.name.trim()),
      documents,
      images: productImages,
      thumbnailUrl: primaryImage,
      imageUrl: primaryImage,
      media: productImages.map((url, index) => ({
        id: `media-${index + 1}`,
        type: 'image',
        url,
        isPrimary: index === 0,
        order: index,
      })),
      stockAvailable: Number(stockAvailable) || 0,
      stockQuantity: Number(stockAvailable) || 0,
      supplierStock: Number(supplierStock) || 0,
      minStock: Number(minStock) || 0,
      leadTimeDays: Number(leadTimeDays) || 0,
      weightKg: Number(weightKg) || 0,
      stockSummary: {
        fulfillmentMode,
        totalAvailable: Number(stockAvailable) || 0,
        inStock: (Number(stockAvailable) || 0) > 0,
        allowBackorderPurchase,
        leadTimeDays: Number(leadTimeDays) || 0,
        supplierAvailable: Number(supplierStock) || 0,
      },
      relatedProductSkus: relatedSkus,
      crossReferenceSkus: crossRefSkus,
      hasDatasheet: documents.some((d) => d.type === 'datasheet'),
      hasCad3d: documents.some((d) => d.type === 'cad_step' || d.type === 'schematic'),
    };

    try {
      setSaving(true);
      const previousStatus = status;
      if (mode === 'edit' && productId) {
        await productsRepo.set(productId, payload, true);
        if (previousStatus !== nextStatus) {
          await recordProductLedgerBatch('status_change', [
            {
              status: nextStatus,
              previousStatus,
              departmentId: payload.departmentId,
              departmentName: payload.departmentName,
              categoryId: payload.categoryId,
              categoryName: payload.categoryName,
              manufacturerId: payload.manufacturerId,
              manufacturerName: payload.manufacturerName,
            },
          ]);
        }
      } else {
        await productsRepo.create(payload);
        await recordProductLedgerBatch('create', [
          {
            status: nextStatus,
            departmentId: payload.departmentId,
            departmentName: payload.departmentName,
            categoryId: payload.categoryId,
            categoryName: payload.categoryName,
            manufacturerId: payload.manufacturerId,
            manufacturerName: payload.manufacturerName,
          },
        ]);
      }
      setStatus(nextStatus);
      if (!publish && hasTaxonomyOrBrandIssue) {
        toast.warning('Rascunho salvo no Firestore com vínculos pendentes', {
          description:
            'Atualize a Marca, Departamento ou Categoria inativa na aba Geral antes de publicar no site.',
        });
      } else {
        toast.success(
          publish ? 'Produto publicado no catálogo!' : 'Rascunho salvo no Firestore!',
          {
            description: `${cleanPartNumber} salvo e sincronizado com sucesso.`,
          }
        );
      }
      if (mode === 'create') {
        router.push('/produtos');
      }
    } catch (err) {
      console.error('Erro ao salvar produto:', err);
      toast.error('Erro ao salvar produto no Firestore', {
        description:
          err instanceof Error ? err.message : 'Verifique sua conexão e permissões.',
      });
    } finally {
      setSaving(false);
    }
  };

  const bestTier = tierPrices.length > 1 ? tierPrices[tierPrices.length - 1] : null;

  return (
    <AdminShell
      title={mode === 'create' ? 'Novo Produto (SKU)' : `Editar SKU — ${partNumber || productId}`}
      subtitle={
        mode === 'create'
          ? 'Cadastre especificações paramétricas, preços escalonados e documentos técnicos'
          : name || 'Editor completo de produto industrial'
      }
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/produtos"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar</span>
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 disabled:opacity-50 text-xs font-semibold transition cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Salvar Rascunho</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Globe className="w-3.5 h-3.5" />
            )}
            <span>Publicar no Site</span>
          </button>
        </div>
      }
    >
      <div className="max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Coluna Principal: Abas & Formulário (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Navegação por Abas */}
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-1.5 flex flex-wrap gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer',
                    active
                      ? 'bg-[#9b111e] text-white shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Conteúdo da Aba Ativa */}
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-5 space-y-5">
            {activeTab === 'geral' && (
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                  Identificação Técnica, Hierarquia & Dados Fiscais
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Part Number do Fabricante (MPN) *
                    </label>
                    <input
                      type="text"
                      value={partNumber}
                      onChange={(e) => setPartNumber(e.target.value)}
                      placeholder="Ex: 6ES7214-1AG40-0XB0"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      SKU Interno (INCOMTEC)
                    </label>
                    <input
                      type="text"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="Ex: INC-CLP-0105"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    Nome Técnico do Componente *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: CPU SIMATIC S7-1200 1214C DC/DC/DC 14DI/10DO/2AI"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                {/* Alerta de Integridade Referencial (Marca / Departamento / Categoria removida ou inativa) */}
                {hasTaxonomyOrBrandIssue && (
                  <div className="rounded-xl border border-red-600/40 bg-red-600/10 p-3.5 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-red-300">
                        Vínculo órfão ou desativado detectado neste produto
                      </p>
                      <p className="text-zinc-300 leading-relaxed">
                        Uma ou mais referências salvas anteriormente foram removidas ou desativadas no catálogo. Selecione opções ativas abaixo antes de publicar o produto na loja.
                      </p>
                    </div>
                  </div>
                )}

                {/* Hierarquia Departamento -> Categoria -> Fabricante */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Departamento
                    </label>
                    <FilterSelect
                      value={departmentId}
                      onChange={handleDepartmentChange}
                      placeholder="Selecione um departamento..."
                      searchable
                      clearable={false}
                      searchPlaceholder="Buscar departamento..."
                      buttonClassName={cn(
                        'w-full justify-between',
                        departmentIssue && 'border-red-600/60 bg-red-600/5 text-red-200'
                      )}
                      options={activeDepartments.map((d) => ({
                        value: d.id,
                        label: d.name,
                      }))}
                    />
                    {departmentIssue && (
                      <p className="text-[11px] text-red-400 flex items-center gap-1 leading-snug">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{departmentIssue.message}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">Categoria</label>
                    <FilterSelect
                      value={categoryId}
                      onChange={setCategoryId}
                      placeholder={
                        availableCategories.length > 0
                          ? 'Selecione uma categoria...'
                          : 'Nenhuma categoria ativa neste depto'
                      }
                      searchable
                      clearable={false}
                      searchPlaceholder="Buscar categoria..."
                      buttonClassName={cn(
                        'w-full justify-between',
                        categoryIssue && 'border-red-600/60 bg-red-600/5 text-red-200'
                      )}
                      options={availableCategories.map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                    />
                    {categoryIssue && (
                      <p className="text-[11px] text-red-400 flex items-center gap-1 leading-snug">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{categoryIssue.message}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Marca / Fabricante *
                    </label>
                    <FilterSelect
                      value={manufacturerId}
                      onChange={setManufacturerId}
                      placeholder="Selecione uma marca..."
                      searchable
                      clearable={false}
                      searchPlaceholder="Buscar marca ou país..."
                      buttonClassName={cn(
                        'w-full justify-between',
                        manufacturerIssue && 'border-rose-500/60 bg-rose-500/5 text-rose-200'
                      )}
                      options={manufacturers.map((m) => ({
                        value: m.id,
                        label: m.name,
                        description: [m.code, m.country].filter(Boolean).join(' • '),
                      }))}
                    />
                    {manufacturerIssue && (
                      <p className="text-[11px] text-rose-400 flex items-center gap-1 leading-snug">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{manufacturerIssue.message}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Dados Fiscais */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">Código NCM</label>
                    <input
                      type="text"
                      value={ncm}
                      onChange={(e) => setNcm(e.target.value)}
                      placeholder="8537.10.20"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      EAN / GTIN
                    </label>
                    <input
                      type="text"
                      value={ean}
                      onChange={(e) => setEan(e.target.value)}
                      placeholder="4047623400141"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">Condição</label>
                    <FilterSelect
                      value={condition}
                      onChange={setCondition}
                      clearable={false}
                      searchable={false}
                      buttonClassName="w-full justify-between"
                      options={[
                        { value: 'new', label: 'Novo (Lacrado)' },
                        { value: 'refurbished', label: 'Recondicionado' },
                        { value: 'surplus', label: 'Surplus (Excedente)' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      País de Origem
                    </label>
                    <input
                      type="text"
                      value={originCountry}
                      onChange={(e) => setOriginCountry(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    Resumo Técnico (exibido nos cards e resultados de busca)
                  </label>
                  <input
                    type="text"
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Resumo objetivo em até 140 caracteres..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    Descrição Técnica Detalhada
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Aplicações industriais, certificações, normas atendidas..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>
            )}

            {activeTab === 'precos' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                  <h2 className="text-sm font-bold text-white">
                    Tabela de Preços por Quantidade
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs text-red-300 font-semibold cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={requiresQuoteOnly}
                      onChange={(e) => setRequiresQuoteOnly(e.target.checked)}
                      className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                    />
                    <span>Somente Cotação (ocultar compra direta)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Preço Base Unitário (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={basePrice}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setBasePrice(val);
                        setTierPrices((prev) =>
                          prev.length > 0
                            ? [{ ...prev[0], unitPrice: val }, ...prev.slice(1)]
                            : [{ minQuantity: 1, unitPrice: val }]
                        );
                      }}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono font-bold text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Qtd. Mínima (MOQ)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={moq}
                      onChange={(e) => setMoq(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Múltiplo de Compra
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={orderMultiple}
                      onChange={(e) => setOrderMultiple(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                {/* Tabela Dinâmica de Faixas (Tier Pricing) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                      Faixas Progressivas por Volume
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setTierPrices((prev) => [
                          ...prev,
                          {
                            minQuantity: (prev[prev.length - 1]?.minQuantity ?? 1) * 10,
                            unitPrice: Number((basePrice * 0.9).toFixed(2)),
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/15 border border-red-600/35 text-red-300 text-xs font-semibold hover:bg-red-600/25 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nova Faixa</span>
                    </button>
                  </div>

                  <div className="border border-zinc-800 rounded-lg overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                        <tr>
                          <th className="py-2 px-3">A partir de (un.)</th>
                          <th className="py-2 px-3">Preço Unitário (R$)</th>
                          <th className="py-2 px-3">Desconto vs. Base</th>
                          <th className="py-2 px-3 text-right">Remover</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {tierPrices.map((tier, idx) => {
                          const discountPct =
                            basePrice > 0
                              ? Math.max(0, ((basePrice - tier.unitPrice) / basePrice) * 100)
                              : 0;
                          return (
                            <tr key={idx}>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min={1}
                                  value={tier.minQuantity}
                                  onChange={(e) => {
                                    const next = [...tierPrices];
                                    next[idx] = {
                                      ...next[idx],
                                      minQuantity: Math.max(1, Number(e.target.value) || 1),
                                    };
                                    setTierPrices(next);
                                  }}
                                  className="w-24 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono text-white"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  min={0}
                                  value={tier.unitPrice}
                                  onChange={(e) => {
                                    const next = [...tierPrices];
                                    next[idx] = {
                                      ...next[idx],
                                      unitPrice: Number(e.target.value) || 0,
                                    };
                                    setTierPrices(next);
                                  }}
                                  className="w-32 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono font-bold text-white"
                                />
                              </td>
                              <td className="py-2 px-3 font-mono text-emerald-400">
                                {discountPct > 0 ? `-${discountPct.toFixed(1)}%` : 'Preço Base'}
                              </td>
                              <td className="py-2 px-3 text-right">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTierPrices((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'especificacoes' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Características Técnicas e Filtros
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Estas informações aparecem nos filtros de busca e na ficha técnica da loja
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadCategoryTemplate}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/15 border border-red-600/35 text-red-300 text-xs font-semibold hover:bg-red-600/25 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Carregar Template da Categoria</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSpecifications((prev) => [
                          ...prev,
                          { name: '', value: '', unit: '', isFilterable: true },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/15 border border-red-600/35 text-red-300 text-xs font-semibold hover:bg-red-600/25 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Novo Atributo</span>
                    </button>
                  </div>
                </div>

                {specifications.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
                    Nenhuma especificação cadastrada. Clique em &ldquo;Carregar Template da
                    Categoria&rdquo; para preencher os campos técnicos padrão.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {specifications.map((spec, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-center bg-zinc-900/60 border border-zinc-800 rounded-lg p-2.5"
                      >
                        <input
                          type="text"
                          value={spec.name}
                          onChange={(e) => {
                            const next = [...specifications];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setSpecifications(next);
                          }}
                          placeholder="Atributo (ex: Tensão)"
                          className="col-span-4 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={spec.value}
                          onChange={(e) => {
                            const next = [...specifications];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setSpecifications(next);
                          }}
                          placeholder="Valor (ex: 24 VDC)"
                          className="col-span-4 bg-zinc-950 border border-zinc-800 rounded px-2.5 py-1.5 text-xs font-mono text-white"
                        />
                        <input
                          type="text"
                          value={spec.unit}
                          onChange={(e) => {
                            const next = [...specifications];
                            next[idx] = { ...next[idx], unit: e.target.value };
                            setSpecifications(next);
                          }}
                          placeholder="Unid."
                          className="col-span-2 bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-xs font-mono text-zinc-300"
                        />
                        <label className="col-span-1 flex items-center justify-center" title="Filtrável na loja">
                          <input
                            type="checkbox"
                            checked={spec.isFilterable}
                            onChange={(e) => {
                              const next = [...specifications];
                              next[idx] = { ...next[idx], isFilterable: e.target.checked };
                              setSpecifications(next);
                            }}
                            className="rounded border-zinc-700 bg-zinc-950 text-red-600"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setSpecifications((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 flex justify-end text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'midia' && (
              <div className="space-y-5">
                <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                  Galeria de Imagens, 360°, Datasheets PDF & Modelos CAD 3D (STEP)
                </h2>

                <button
                  type="button"
                  onClick={() => setMediaModalMode('gallery')}
                  className="w-full border-2 border-dashed border-zinc-700 hover:border-red-600/60 rounded-xl p-8 text-center bg-zinc-900/40 transition cursor-pointer"
                >
                  <Upload className="w-8 h-8 text-red-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-zinc-200">
                    Abrir Biblioteca de Mídia (Imagens & Vídeos)
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Escolha mídias existentes ou envie novos arquivos para o produto
                  </p>
                </button>

                {productImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {productImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative group rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 h-20"
                      >
                        <img
                          src={imgUrl}
                          alt={`Mídia ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setProductImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1 right-1 p-1 rounded bg-black/70 text-zinc-300 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Documentos Técnicos Vinculados
                  </h3>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newDocTitle}
                      onChange={(e) => setNewDocTitle(e.target.value)}
                      placeholder="Título do documento (ex: Datasheet Oficial PDF)"
                      className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                    />
                    <FilterSelect
                      value={newDocType}
                      onChange={setNewDocType}
                      clearable={false}
                      searchable={false}
                      options={[
                        { value: 'datasheet', label: 'Datasheet PDF' },
                        { value: 'manual', label: 'Manual Técnico' },
                        { value: 'cad_step', label: 'Modelo 3D (.STEP)' },
                        { value: 'certificate', label: 'Certificado NR-12 / CE / UL' },
                      ]}
                    />
                    <button
                      type="button"
                      onClick={() => setMediaModalMode('doc')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Selecionar / Enviar Anexo</span>
                    </button>
                  </div>

                  {documents.length > 0 && (
                    <div className="space-y-2">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-red-400" />
                            <div>
                              <p className="font-semibold text-white">{doc.title}</p>
                              <p className="text-[10px] font-mono text-zinc-500 uppercase">
                                {doc.type}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                            }
                            className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'estoque' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Operação Híbrida: Estoque Local vs. Fornecedor & Logística
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Configure a venda em tempo real mesmo quando o item está fora do CD próprio
                    </p>
                  </div>
                </div>

                {/* Modelo de Atendimento + Toggle Venda em Tempo Real sem Estoque Local */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Forma de Atendimento
                    </label>
                    <FilterSelect
                      value={fulfillmentMode}
                      onChange={(val) =>
                        setFulfillmentMode(
                          val as
                            | 'hybrid'
                            | 'supplier_stock'
                            | 'local_stock'
                            | 'made_to_order'
                        )
                      }
                      clearable={false}
                      searchable={false}
                      buttonClassName="w-full justify-between"
                      options={[
                        { value: 'hybrid', label: 'Híbrido (Estoque Próprio + Fornecedor)' },
                        { value: 'supplier_stock', label: 'Somente Fornecedor (Sem Estoque Local)' },
                        { value: 'local_stock', label: 'Somente Estoque Local' },
                        { value: 'made_to_order', label: 'Sob Encomenda de Fábrica' },
                      ]}
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="inline-flex items-start gap-2.5 text-xs text-orange-200 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allowBackorderPurchase}
                        onChange={(e) => setAllowBackorderPurchase(e.target.checked)}
                        className="mt-0.5 rounded border-zinc-700 bg-zinc-950 text-red-600"
                      />
                      <span>
                        <strong className="block text-white">
                          Aceitar compra em tempo real via Fornecedor
                        </strong>
                        <span className="text-[11px] text-zinc-400">
                          Mantém o botão Comprar e Solicitar Cotação ativos mesmo com saldo local
                          zerado.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Saldo CD Local (un.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stockAvailable}
                      onChange={(e) => setStockAvailable(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-orange-300 block">
                      Saldo Fornecedor (un.)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={supplierStock}
                      onChange={(e) => setSupplierStock(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-zinc-900 border border-orange-500/40 rounded-lg px-3 py-2 text-sm font-mono text-orange-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Estoque Mínimo CD
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={minStock}
                      onChange={(e) => setMinStock(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Lead Time (dias úteis)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={leadTimeDays}
                      onChange={(e) => setLeadTimeDays(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300 block">
                      Peso Bruto (kg)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm font-mono text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'relacionados' && (
              <div className="space-y-5">
                <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                  Acessórios Compatíveis e Produtos Equivalentes
                </h2>

                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    SKUs Relacionados / Acessórios
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newRelatedInput}
                      onChange={(e) => setNewRelatedInput(e.target.value)}
                      placeholder="Ex: INC-IHM-0112"
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRelatedInput.trim()) return;
                        setRelatedSkus((prev) => [...prev, newRelatedInput.trim().toUpperCase()]);
                        setNewRelatedInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#9b111e] text-white text-xs font-semibold cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {relatedSkus.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 font-mono text-[11px] text-zinc-200"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() => setRelatedSkus((prev) => prev.filter((x) => x !== item))}
                          className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="text-xs font-semibold text-zinc-300 block">
                    Part Numbers Equivalentes (Cross-Reference de outros fabricantes)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCrossRefInput}
                      onChange={(e) => setNewCrossRefInput(e.target.value)}
                      placeholder="Ex: TM241CE24T, CFW500..."
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCrossRefInput.trim()) return;
                        setCrossRefSkus((prev) => [...prev, newCrossRefInput.trim().toUpperCase()]);
                        setNewCrossRefInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#7d0d18] text-white text-xs font-semibold cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {crossRefSkus.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600/10 border border-red-600/30 font-mono text-[11px] text-red-200"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() => setCrossRefSkus((prev) => prev.filter((x) => x !== item))}
                          className="text-red-300 hover:text-rose-400 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita Fixa: Pré-visualização ao Vivo na Vitrine Pública (4 cols) */}
        <div className="xl:col-span-4">
          <div className="sticky top-6 space-y-4">
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-red-400" />
                  Prévia na Loja Pública (Cliente)
                </span>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  Status: {status}
                </span>
              </div>

              {/* Simulação fiel do ProductCard claro da loja */}
              <div className="bg-white text-zinc-900 rounded-lg border border-zinc-200 p-4 space-y-3 shadow-lg">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold text-red-700 uppercase">
                    {selectedManufacturerName}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] font-bold uppercase px-2 py-0.5 rounded-full',
                      stockAvailable > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : allowBackorderPurchase
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-rose-100 text-rose-800'
                    )}
                  >
                    {stockAvailable > 0
                      ? `${stockAvailable} Pronta Entrega`
                      : allowBackorderPurchase
                      ? `Via Fornecedor (${leadTimeDays}d)`
                      : 'Indisponível'}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-black font-mono text-zinc-900">
                    {partNumber || 'PART-NUMBER-MPN'}
                  </h4>
                  <p className="text-xs text-zinc-600 line-clamp-2 mt-0.5">
                    {name || 'Nome técnico do componente industrial aparecerá aqui...'}
                  </p>
                </div>

                {specifications.length > 0 && (
                  <div className="bg-zinc-50 border border-zinc-100 rounded p-2 text-[11px] space-y-1">
                    {specifications.slice(0, 3).map((s, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span className="text-zinc-500">{s.name || 'Atributo'}:</span>
                        <span className="font-semibold text-zinc-900">
                          {s.value || '—'} {s.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-zinc-100">
                  {requiresQuoteOnly ? (
                    <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5 text-center">
                      Sob Consulta — Solicite Cotação B2B
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-[10px] text-zinc-500 block">Unitário (1 un.)</span>
                        <span className="text-base font-extrabold text-zinc-900">
                          {formatCurrency(basePrice)}
                        </span>
                      </div>
                      {bestTier && (
                        <div className="text-right">
                          <span className="text-[10px] text-emerald-600 font-semibold block">
                            {bestTier.minQuantity}+ un:
                          </span>
                          <span className="text-xs font-bold text-emerald-700">
                            {formatCurrency(bestTier.unitPrice)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-zinc-500 mt-1.5 mb-3">
                    <span>
                      MOQ: <strong>{moq} un.</strong>
                    </span>
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle2 className="w-3 h-3" />
                      {documents.length} doc(s)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div
                      className={cn(
                        'py-1.5 rounded text-center text-xs font-semibold flex items-center justify-center gap-1',
                        requiresQuoteOnly
                          ? 'bg-zinc-200 text-zinc-400'
                          : 'bg-[#9b111e] text-white'
                      )}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Comprar</span>
                    </div>
                    <div className="py-1.5 rounded bg-[#7d0d18] text-white text-center text-xs font-semibold flex items-center justify-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      <span>Cotar</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <MediaLibraryModal
        open={mediaModalMode !== null}
        onClose={() => setMediaModalMode(null)}
        acceptedTypes={
          mediaModalMode === 'gallery'
            ? ['image', 'video']
            : ['pdf', 'document', 'spreadsheet', 'other']
        }
        defaultFolder={mediaModalMode === 'gallery' ? 'produtos' : 'documentos'}
        title={
          mediaModalMode === 'gallery'
            ? 'Biblioteca de Mídia — Imagens e Vídeos do Produto'
            : 'Biblioteca de Mídia — Documentos e Anexos Técnicos'
        }
        aiContext={
          name.trim() || partNumber.trim()
            ? {
                entityType: 'product',
                entityName: name.trim() || partNumber.trim(),
                secondaryName:
                  selectedManufacturerName !== 'FABRICANTE'
                    ? selectedManufacturerName
                    : undefined,
              }
            : undefined
        }
        onSelect={(asset) => {
          if (mediaModalMode === 'gallery') {
            setProductImages((prev) =>
              prev.includes(asset.url) ? prev : [...prev, asset.url]
            );
            toast.success(`Mídia "${asset.name}" adicionada à galeria.`);
          } else {
            setDocuments((prev) => [
              ...prev,
              {
                id: `doc-${Date.now()}`,
                title: newDocTitle.trim() || asset.name,
                type: newDocType,
                url: asset.url,
              },
            ]);
            setNewDocTitle('');
            toast.success(`Documento "${asset.name}" vinculado.`);
          }
        }}
      />
    </AdminShell>
  );
}
