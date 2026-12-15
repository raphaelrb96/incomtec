'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Package,
  Plus,
  Upload,
  Download,
  Search,
  Layers,
  Copy,
  Edit3,
  Archive,
  CheckCircle2,
  FileText,
  AlertTriangle,
  Percent,
  X,
  Database,
  Sparkles,
  FileSpreadsheet,
  SlidersHorizontal,
  Cpu,
  FolderOpen,
  ChevronDown,
  Loader2,
  CheckSquare,
  Trash2,
  Eye,
} from 'lucide-react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from '@/lib/firestore/collections';
import { AdminShell } from '@/components/AdminShell';
import { productsRepo, categoriesRepo, brandsRepo } from '@/lib/firestore/repository';
import {
  recordProductLedgerBatch,
  subscribeGlobalLedger,
} from '@/lib/ledger/ledgerClient';
import type { GlobalMetricsLedger } from '@/types/ledger';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { MediaLibraryModal } from '@/components/media/MediaLibraryModal';
import { ImageFullscreenModal } from '@/components/media/ImageFullscreenModal';
import {
  isMouserCsvHeaders,
  mapMouserRowToProductPayload,
  parseCsvTable,
} from '@/lib/catalog/mouserCsvParser';
import type { AdminMockData } from '@/contexts/MockModeContext';
import { formatCurrency, cn } from '@/lib/utils';

type MockProduct = AdminMockData['products'][number];

const STATUS_BADGES: Record<string, { label: string; style: string }> = {
  published: {
    label: 'Publicado',
    style: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  draft: {
    label: 'Rascunho',
    style: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50',
  },
  quote_only: {
    label: 'Somente Cotação',
    style: 'bg-red-600/15 text-red-300 border-red-600/30',
  },
  archived: {
    label: 'Arquivado',
    style: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

const CONDITION_LABELS: Record<string, string> = {
  new: 'Novo',
  refurbished: 'Recondicionado',
  surplus: 'Surplus',
};

const IMPORT_SCHEMA_COLUMNS: Array<{
  key: string;
  required: boolean;
  type: string;
  example: string;
}> = [
    { key: 'sku', required: true, type: 'texto', example: 'INC-SEN-0042' },
    { key: 'partNumber', required: true, type: 'texto', example: 'E2B-M12KS04-WP-B1' },
    { key: 'name', required: true, type: 'texto', example: 'Sensor Indutivo M12 4mm PNP' },
    { key: 'manufacturerName', required: true, type: 'texto', example: 'Omron' },
    { key: 'departmentName', required: true, type: 'texto', example: 'Automação Industrial' },
    { key: 'categoryName', required: true, type: 'texto', example: 'Sensores Indutivos' },
    { key: 'basePrice', required: true, type: 'número', example: '189.90' },
    { key: 'condition', required: false, type: 'new | refurbished | surplus', example: 'new' },
    { key: 'status', required: false, type: 'published | draft | quote_only', example: 'published' },
    { key: 'ncm', required: false, type: 'texto', example: '8536.50.90' },
    { key: 'ean', required: false, type: 'texto', example: '4547648123456' },
    { key: 'originCountry', required: false, type: 'texto', example: 'Japão' },
    { key: 'moq', required: false, type: 'inteiro', example: '1' },
    { key: 'orderMultiple', required: false, type: 'inteiro', example: '1' },
    { key: 'requiresQuoteOnly', required: false, type: 'true | false', example: 'false' },
    { key: 'tierPrices', required: false, type: 'qtd:preço|...', example: '10:175.00|50:159.90' },
    { key: 'stockAvailable', required: false, type: 'inteiro', example: '45' },
    { key: 'minStock', required: false, type: 'inteiro', example: '5' },
    { key: 'leadTimeDays', required: false, type: 'inteiro', example: '3' },
    { key: 'fulfillmentMode', required: false, type: 'hybrid | local_stock | supplier_stock | made_to_order', example: 'hybrid' },
    { key: 'allowBackorderPurchase', required: false, type: 'true | false', example: 'true' },
    { key: 'weightKg', required: false, type: 'número', example: '0.18' },
    { key: 'lengthCm', required: false, type: 'número', example: '8' },
    { key: 'widthCm', required: false, type: 'número', example: '4' },
    { key: 'heightCm', required: false, type: 'número', example: '4' },
    { key: 'shortDescription', required: false, type: 'texto', example: 'Sensor indutivo cilíndrico M12 IP67' },
    { key: 'description', required: false, type: 'texto', example: 'Sensor de proximidade indutivo...' },
    { key: 'imageUrl', required: false, type: 'url', example: 'https://...' },
    { key: 'datasheetUrl', required: false, type: 'url', example: 'https://...' },
    { key: 'specifications', required: false, type: 'Nome:Valor;...', example: 'Tensão:24VDC;Proteção:IP67' },
    { key: 'relatedProductSkus', required: false, type: 'sku1;sku2', example: 'INC-CAB-0010' },
    { key: 'crossReferenceSkus', required: false, type: 'sku1;sku2', example: 'XS612B1PAL2' },
  ];

export default function ProductsCatalogPage() {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<string>('all');
  const [onlyOrphans, setOnlyOrphans] = useState(false);

  // Seleção em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Modais
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMediaModalOpen, setImportMediaModalOpen] = useState(false);
  const [selectedImportFileName, setSelectedImportFileName] = useState('');
  const [selectedImportFileUrl, setSelectedImportFileUrl] = useState('');
  const [selectedImportFileContent, setSelectedImportFileContent] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);
  const [mouserUsdRate, setMouserUsdRate] = useState('5.80');
  const [mouserMarkupPct, setMouserMarkupPct] = useState('35');
  const [mouserDefaultStatus, setMouserDefaultStatus] = useState<
    'draft' | 'published' | 'quote_only'
  >('draft');
  const [mouserDeptId, setMouserDeptId] = useState<string>('all');
  const [mouserCatId, setMouserCatId] = useState<string>('all');
  const [promptDeptId, setPromptDeptId] = useState<string>('all');

  const csvPreviewInfo = useMemo(() => {
    if (!selectedImportFileContent) return null;
    const { headers, rows } = parseCsvTable(selectedImportFileContent);
    if (headers.length === 0) return null;
    return {
      isMouser: isMouserCsvHeaders(headers),
      rowCount: rows.length,
      colCount: headers.length,
    };
  }, [selectedImportFileContent]);
  const [promptCatId, setPromptCatId] = useState<string>('all');
  const [schemaExpanded, setSchemaExpanded] = useState(false);
  const [bulkPriceModalOpen, setBulkPriceModalOpen] = useState(false);
  const [bulkPercent, setBulkPercent] = useState<string>('5');
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);

  const [globalLedger, setGlobalLedger] = useState<GlobalMetricsLedger | null>(null);
  const [rawProducts, setRawProducts] = useState<MockProduct[]>([]);
  const [allCategories, setAllCategories] = useState<
    Array<{
      id: string;
      name: string;
      departmentId: string;
      productCount: number;
      isActive: boolean;
      isDept: boolean;
    }>
  >([]);
  const [registeredBrands, setRegisteredBrands] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [catsLoaded, setCatsLoaded] = useState(false);
  const [brandsLoaded, setBrandsLoaded] = useState(false);

  useEffect(() => {
    const unsubLedger = subscribeGlobalLedger(setGlobalLedger, () => setGlobalLedger(null));
    const unsubProd = productsRepo.subscribe(
      (items) => {
        setRawProducts(
          items.map((p) => {
            const mediaArr = Array.isArray(p.media) ? (p.media as Array<{ url?: string }>) : [];
            const imgsArr = Array.isArray(p.images) ? (p.images as string[]) : [];
            const resolvedImg = String(
              p.imageUrl || p.thumbnailUrl || imgsArr[0] || mediaArr[0]?.url || ''
            ).trim();
            return {
              ...(p as unknown as MockProduct),
              id: p.id,
              sku: String(p.sku || p.id),
              partNumber: String(p.partNumber || p.sku || '—'),
              name: String(p.name || p.title || 'Produto sem nome'),
              manufacturerId: p.manufacturerId ? String(p.manufacturerId) : '',
              manufacturerName: String(p.manufacturerName || p.manufacturer || 'Diversos'),
              departmentId: String(p.departmentId || 'geral'),
              categoryId: String(p.categoryId || 'geral'),
              categoryName: String(p.categoryName || p.category || 'Geral'),
              condition: String(p.condition || 'new'),
              status: String(p.status || 'draft'),
              basePrice: Number(p.basePrice ?? p.price ?? 0),
              stockAvailable: Number(p.stockAvailable ?? p.stock ?? 0),
              minStock: Number(p.minStock ?? 0),
              ncm: String(p.ncm || '—'),
              moq: Number(p.moq ?? 1),
              hasDatasheet: Boolean(p.datasheetUrl || p.hasDatasheet),
              hasCad3d: Boolean(p.cad3dUrl || p.hasCad3d),
              imageUrl: resolvedImg,
              images: imgsArr.length > 0 ? imgsArr : resolvedImg ? [resolvedImg] : [],
              tierPrices: Array.isArray(p.tierPrices) ? p.tierPrices : [],
              specsSummary: p.specsSummary ? String(p.specsSummary) : undefined,
            };
          })
        );
      },
      () => setRawProducts([])
    );

    const unsubCat = categoriesRepo.subscribe(
      (items) => {
        setAllCategories(
          items.map((c) => ({
            id: c.id,
            name: String(c.name || c.id),
            departmentId: String(c.departmentId || 'geral'),
            productCount: Number(c.productCount ?? 0),
            isActive: c.isActive !== false,
            isDept: c.nodeType === 'department',
          }))
        );
        setCatsLoaded(true);
      },
      () => {
        setAllCategories([]);
        setCatsLoaded(true);
      }
    );

    const unsubBrands = brandsRepo.subscribe(
      (items) => {
        setRegisteredBrands(
          items
            .filter((b) => b.isActive !== false)
            .map((b) => ({ id: b.id, name: String(b.name || b.id) }))
        );
        setBrandsLoaded(true);
      },
      () => {
        setRegisteredBrands([]);
        setBrandsLoaded(true);
      }
    );

    return () => {
      unsubLedger();
      unsubProd();
      unsubCat();
      unsubBrands();
    };
  }, []);

  const departments = useMemo(() => {
    const map = new Map<string, { id: string; name: string; productCount: number }>();
    allCategories
      .filter((c) => c.isDept && c.isActive)
      .forEach((d) => {
        map.set(d.id, {
          id: d.id,
          name: d.name,
          productCount: rawProducts.filter((p) => p.departmentId === d.id).length || d.productCount,
        });
      });
    rawProducts.forEach((p) => {
      if (p.departmentId && p.departmentId !== 'geral' && !map.has(p.departmentId)) {
        map.set(p.departmentId, {
          id: p.departmentId,
          name: (p as unknown as { departmentName?: string }).departmentName || p.departmentId,
          productCount: rawProducts.filter((x) => x.departmentId === p.departmentId).length,
        });
      }
    });
    return Array.from(map.values())
      .map((d) => ({
        ...d,
        categoryCount: allCategories.filter((c) => !c.isDept && c.departmentId === d.id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [rawProducts, allCategories]);

  const manufacturers = useMemo(() => {
    const map = new Map<string, string>();
    registeredBrands.forEach((b) => map.set(b.id, b.name));
    rawProducts.forEach((p) => {
      if (p.manufacturerName && !Array.from(map.values()).includes(p.manufacturerName)) {
        map.set(p.manufacturerName, p.manufacturerName);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [registeredBrands, rawProducts]);

  const activeDepartmentIds = useMemo(
    () => new Set(allCategories.filter((c) => c.isDept && c.isActive).map((c) => c.id)),
    [allCategories]
  );

  const activeCategoryIds = useMemo(
    () => new Set(allCategories.filter((c) => !c.isDept && c.isActive).map((c) => c.id)),
    [allCategories]
  );

  const activeBrandIds = useMemo(
    () => new Set(registeredBrands.map((b) => b.id)),
    [registeredBrands]
  );

  // Categorias filtradas em cascata pelo Departamento selecionado
  const availableCategories = useMemo(() => {
    const active = allCategories.filter((c) => !c.isDept && c.isActive);
    if (selectedDept === 'all') return active;
    return active.filter((c) => c.departmentId === selectedDept);
  }, [allCategories, selectedDept]);

  const products = rawProducts;

  const getProductOrphanFlags = React.useCallback(
    (prod: MockProduct) => {
      const hasOrphanDept = Boolean(
        catsLoaded &&
        prod.departmentId &&
        prod.departmentId !== 'geral' &&
        !activeDepartmentIds.has(prod.departmentId)
      );
      const hasOrphanCategory = Boolean(
        catsLoaded &&
        prod.categoryId &&
        prod.categoryId !== 'geral' &&
        !activeCategoryIds.has(prod.categoryId)
      );
      const prodManufacturerId = (prod as unknown as { manufacturerId?: string }).manufacturerId;
      const hasOrphanBrand = Boolean(
        brandsLoaded && prodManufacturerId && !activeBrandIds.has(prodManufacturerId)
      );
      return {
        hasOrphanDept,
        hasOrphanCategory,
        hasOrphanBrand,
        isOrphan: hasOrphanBrand || hasOrphanDept || hasOrphanCategory,
      };
    },
    [catsLoaded, brandsLoaded, activeDepartmentIds, activeCategoryIds, activeBrandIds]
  );

  const orphanCount = useMemo(
    () => products.filter((p) => getProductOrphanFlags(p).isOrphan).length,
    [products, getProductOrphanFlags]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (onlyOrphans && !getProductOrphanFlags(p).isOrphan) return false;
      if (selectedDept !== 'all' && p.departmentId !== selectedDept) return false;
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (selectedManufacturer !== 'all' && p.manufacturerId !== selectedManufacturer) return false;
      if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
      if (selectedCondition !== 'all' && p.condition !== selectedCondition) return false;

      const term = search.trim().toLowerCase();
      if (!term) return true;
      return (
        p.sku.toLowerCase().includes(term) ||
        p.partNumber.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        p.ncm.includes(term) ||
        p.manufacturerName.toLowerCase().includes(term)
      );
    });
  }, [
    products,
    onlyOrphans,
    getProductOrphanFlags,
    selectedDept,
    selectedCategory,
    selectedManufacturer,
    selectedStatus,
    selectedCondition,
    search,
  ]);

  // Totais em tempo real a partir dos produtos carregados (com fallback para Metrics Ledger)
  const catalogStats = useMemo(() => {
    const cat = globalLedger?.catalog;
    const inv = globalLedger?.inventory;
    const totalCategories = cat
      ? Number(cat.categoriesTotal ?? 0) + Number(cat.subcategoriesTotal ?? 0)
      : allCategories.filter((c) => !c.isDept).length;

    if (products.length > 0) {
      return {
        totalMappedSkus: products.length,
        totalCategories,
        publishedCount: products.filter((p) => p.status === 'published').length,
        quoteOnlyCount: products.filter((p) => p.status === 'quote_only').length,
        ruptureCount: products.filter(
          (p) => p.minStock > 0 && p.stockAvailable <= p.minStock
        ).length,
      };
    }

    if (cat) {
      return {
        totalMappedSkus: Number(cat.productsTotal ?? 0),
        totalCategories,
        publishedCount: Number(cat.productsPublished ?? 0),
        quoteOnlyCount: Number(cat.productsQuoteOnly ?? 0),
        ruptureCount: Number(inv?.stockRuptures ?? 0),
      };
    }
    return {
      totalMappedSkus: 0,
      totalCategories,
      publishedCount: 0,
      quoteOnlyCount: 0,
      ruptureCount: 0,
    };
  }, [globalLedger, products, allCategories]);

  const allVisibleSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyPartNumber = (mpn: string) => {
    navigator.clipboard?.writeText(mpn).catch(() => { });
    toast.success(`Código copiado: ${mpn}`);
  };

  const handleBulkStatus = async (nextStatus: string, label: string) => {
    if (selectedIds.length === 0) return;
    try {
      setBulkSaving(true);
      const selectedMap = new Map(products.map((p) => [p.id, p]));
      for (let i = 0; i < selectedIds.length; i += 420) {
        const chunk = selectedIds.slice(i, i + 420);
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          batch.update(doc(db, COLLECTIONS.PRODUCTS, id), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      await recordProductLedgerBatch(
        'status_change',
        selectedIds
          .map((id) => selectedMap.get(id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
          .map((p) => ({
            status: nextStatus,
            previousStatus: p.status,
            departmentId: p.departmentId,
            departmentName: p.departmentName,
            categoryId: p.categoryId,
            categoryName: p.categoryName,
            manufacturerId: p.manufacturerId,
            manufacturerName: p.manufacturerName,
          }))
      );
      toast.success(`${selectedIds.length} produto(s) atualizado(s) para "${label}" no Firestore`);
      setSelectedIds([]);
    } catch {
      toast.error('Erro ao atualizar status em lote no Firestore.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleApplyBulkPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(bulkPercent);
    if (Number.isNaN(pct) || pct === 0 || selectedIds.length === 0) return;
    const factor = 1 + pct / 100;
    try {
      setBulkSaving(true);
      const selectedMap = new Map(products.map((p) => [p.id, p]));
      for (let i = 0; i < selectedIds.length; i += 420) {
        const chunk = selectedIds.slice(i, i + 420);
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          const current = selectedMap.get(id);
          if (!current) return;
          const nextPrice = Math.round(current.basePrice * factor);
          batch.update(doc(db, COLLECTIONS.PRODUCTS, id), {
            basePrice: nextPrice,
            price: nextPrice,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      setBulkPriceModalOpen(false);
      toast.success(`Reajuste de ${pct > 0 ? '+' : ''}${pct}% salvo no Firestore`, {
        description: `${selectedIds.length} produto(s) atualizado(s) em lote.`,
      });
      setSelectedIds([]);
    } catch {
      toast.error('Erro ao aplicar reajuste de preço em lote.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleImportSpreadsheet = async () => {
    if (!selectedImportFileContent && !selectedImportFileUrl) {
      toast.error('Selecione uma planilha (.csv) do computador ou da Biblioteca de Mídia.');
      return;
    }

    try {
      setImportingCsv(true);
      let csvText = selectedImportFileContent;
      if (!csvText && selectedImportFileUrl) {
        const res = await fetch(selectedImportFileUrl);
        if (!res.ok) throw new Error('Não foi possível baixar a planilha da Biblioteca.');
        csvText = await res.text();
      }

      const { headers, rows } = parseCsvTable(csvText);
      if (rows.length === 0) {
        toast.error('Planilha vazia ou sem linhas válidas.');
        return;
      }

      const validPayloads: Array<Record<string, unknown>> = [];
      let skipped = 0;

      if (isMouserCsvHeaders(headers)) {
        const chosenCat = allCategories.find((c) => !c.isDept && c.id === mouserCatId);
        const resolvedDept =
          (chosenCat?.departmentId
            ? departments.find((d) => d.id === chosenCat.departmentId)
            : undefined) || departments.find((d) => d.id === mouserDeptId);
        const mouserOpts = {
          usdToBrlRate: Number(String(mouserUsdRate).replace(',', '.')) || 5.8,
          markupPercent: Number(String(mouserMarkupPct).replace(',', '.')) || 0,
          defaultStatus: mouserDefaultStatus,
          departmentId: chosenCat?.departmentId || resolvedDept?.id || 'geral',
          departmentName: resolvedDept?.name || 'Geral',
          categoryId: chosenCat?.id || 'geral',
          categoryName: chosenCat?.name || 'Geral',
        };
        const brandResolver = (brandName: string) => {
          const matchedBrand = registeredBrands.find(
            (b) => b.name.toLowerCase() === brandName.toLowerCase()
          );
          return {
            id: matchedBrand?.id || '',
            name: matchedBrand?.name || brandName,
          };
        };

        rows.forEach((row) => {
          const payload = mapMouserRowToProductPayload(row, headers, mouserOpts, brandResolver);
          if (!payload) {
            skipped += 1;
            return;
          }
          validPayloads.push(payload);
        });
      } else {
        rows.forEach((row) => {
          const skuVal = (row.sku || '').trim();
          const partVal = (row.partNumber || skuVal).trim();
          const nameVal = (row.name || '').trim();
          const brandVal = (row.manufacturerName || row.manufacturer || '').trim();
          const deptNameVal = (row.departmentName || '').trim();
          const catNameVal = (row.categoryName || '').trim();
          const basePriceNum = Number(String(row.basePrice || '0').replace(',', '.')) || 0;

          if (!skuVal || !partVal || !nameVal || !brandVal) {
            skipped += 1;
            return;
          }

          const matchedDept = departments.find(
            (d) => d.name.toLowerCase() === deptNameVal.toLowerCase()
          );
          const matchedCat = allCategories.find(
            (c) => !c.isDept && c.name.toLowerCase() === catNameVal.toLowerCase()
          );
          const matchedBrand = registeredBrands.find(
            (b) => b.name.toLowerCase() === brandVal.toLowerCase()
          );

          const slug = `${partVal}-${nameVal}`
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

          const specs = (row.specifications || '')
            .split(';')
            .map((pair) => pair.trim())
            .filter(Boolean)
            .map((pair) => {
              const [sName, ...rest] = pair.split(':');
              return {
                name: (sName || '').trim(),
                value: rest.join(':').trim(),
                unit: '',
                isFilterable: true,
              };
            })
            .filter((s) => s.name);

          const tiers = (row.tierPrices || '')
            .split('|')
            .map((pair) => pair.trim())
            .filter(Boolean)
            .map((pair) => {
              const [qtyStr, priceStr] = pair.split(':');
              return {
                minQuantity: Number(qtyStr) || 1,
                unitPrice: Number(String(priceStr || '0').replace(',', '.')) || 0,
              };
            })
            .filter((t) => t.minQuantity > 0 && t.unitPrice > 0);

          const stockNum = Number(row.stockAvailable || 0) || 0;
          const imgUrl = (row.imageUrl || '').trim();

          validPayloads.push({
            sku: skuVal,
            partNumber: partVal,
            partNumberNormalized: partVal.replace(/[^a-zA-Z0-9]/g, '').toUpperCase(),
            name: nameVal,
            slug,
            manufacturerId: matchedBrand?.id || '',
            manufacturerName: matchedBrand?.name || brandVal,
            departmentId: matchedDept?.id || 'geral',
            departmentName: matchedDept?.name || deptNameVal || 'Geral',
            categoryId: matchedCat?.id || 'geral',
            categoryName: matchedCat?.name || catNameVal || 'Geral',
            basePrice: basePriceNum,
            price: basePriceNum,
            condition: row.condition || 'new',
            status: row.status || 'published',
            ncm: (row.ncm || '').trim(),
            ean: (row.ean || '').trim(),
            originCountry: (row.originCountry || 'Brasil').trim(),
            moq: Number(row.moq || 1) || 1,
            orderMultiple: Number(row.orderMultiple || 1) || 1,
            requiresQuoteOnly: String(row.requiresQuoteOnly).toLowerCase() === 'true',
            tierPrices: tiers,
            stockAvailable: stockNum,
            stockQuantity: stockNum,
            minStock: Number(row.minStock || 0) || 0,
            leadTimeDays: Number(row.leadTimeDays || 3) || 3,
            weightKg: Number(String(row.weightKg || '0').replace(',', '.')) || 0,
            shortDescription: (row.shortDescription || '').trim(),
            description: (row.description || '').trim(),
            imageUrl: imgUrl,
            thumbnailUrl: imgUrl,
            images: imgUrl ? [imgUrl] : [],
            datasheetUrl: (row.datasheetUrl || '').trim(),
            hasDatasheet: Boolean((row.datasheetUrl || '').trim()),
            specifications: specs,
            relatedProductSkus: (row.relatedProductSkus || '')
              .split(';')
              .map((s) => s.trim())
              .filter(Boolean),
            crossReferenceSkus: (row.crossReferenceSkus || '')
              .split(';')
              .map((s) => s.trim())
              .filter(Boolean),
          });
        });
      }

      if (validPayloads.length === 0) {
        toast.error('Nenhuma linha válida encontrada. Verifique as colunas obrigatórias.');
        return;
      }

      for (let i = 0; i < validPayloads.length; i += 420) {
        const chunk = validPayloads.slice(i, i + 420);
        const batch = writeBatch(db);
        chunk.forEach((payload) => {
          const ref = doc(collection(db, COLLECTIONS.PRODUCTS));
          batch.set(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      await recordProductLedgerBatch(
        'create',
        validPayloads.map((p) => ({
          status: String(p.status || 'draft'),
          departmentId: p.departmentId ? String(p.departmentId) : undefined,
          departmentName: p.departmentName ? String(p.departmentName) : undefined,
          categoryId: p.categoryId ? String(p.categoryId) : undefined,
          categoryName: p.categoryName ? String(p.categoryName) : undefined,
          manufacturerId: p.manufacturerId ? String(p.manufacturerId) : undefined,
          manufacturerName: p.manufacturerName ? String(p.manufacturerName) : undefined,
        }))
      );

      setImportModalOpen(false);
      setSelectedImportFileName('');
      setSelectedImportFileUrl('');
      setSelectedImportFileContent('');
      toast.success(`${validPayloads.length} SKU(s) importado(s) no Firestore!`, {
        description:
          skipped > 0
            ? `${skipped} linha(s) ignorada(s) por campos obrigatórios ausentes.`
            : 'Todos os produtos já estão disponíveis no catálogo.',
      });
    } catch (err) {
      toast.error('Erro ao importar planilha', {
        description: err instanceof Error ? err.message : 'Verifique o formato do arquivo.',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const handleExportCsv = (rows: MockProduct[]) => {
    if (rows.length === 0) {
      toast.info('Nenhum item para exportar.');
      return;
    }
    const header = 'SKU,PartNumber,Fabricante,Departamento,Categoria,PrecoBase,Estoque,Status,NCM\n';
    const body = rows
      .map(
        (r) =>
          `"${r.sku}","${r.partNumber}","${r.manufacturerName}","${r.departmentName}","${r.categoryName}",${r.basePrice},${r.stockAvailable},"${r.status}","${r.ncm}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'incomtec-catalogo-skus.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exportados ${rows.length} SKUs em CSV`);
  };

  return (
    <AdminShell
      title="Catálogo de Produtos"
      subtitle="Gerencie todos os produtos organizados por Departamentos e Categorias"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="hidden items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline">Importar Planilha</span>
          </button>

          <Link
            href="/produtos/novo"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Produto</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5 max-w-[1680px] mx-auto pb-16">
        {/* KPIs da Arquitetura Multi-Departamento */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Total no Catálogo
              </p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {catalogStats.totalMappedSkus.toLocaleString('pt-BR')} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">
                {departments.length} Departamentos • {catalogStats.totalCategories} Categorias
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-red-600/10 text-red-400">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Publicados na Loja
              </p>
              <p className="text-xl font-black font-mono text-emerald-300 mt-1">
                {catalogStats.publishedCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Visíveis na vitrine pública</p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Somente Cotação
              </p>
              <p className="text-xl font-black font-mono text-red-300 mt-1">
                {catalogStats.quoteOnlyCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Preço sob consulta</p>
            </div>
            <div className="p-2.5 rounded-lg bg-red-600/10 text-red-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400">
                Sem Estoque Local
              </p>
              <p className="text-xl font-black font-mono text-rose-300 mt-1">
                {catalogStats.ruptureCount} itens
              </p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Atendimento via fornecedor</p>
            </div>
            <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Barra de Filtros Compacta */}
        <section className="relative z-30 bg-zinc-950 border border-zinc-800/90 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por código, fabricante, nome ou NCM..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] text-zinc-500 font-mono hidden md:inline">
                {filteredProducts.length} de {products.length} SKU(s)
              </span>
              <button
                type="button"
                onClick={() => setOnlyOrphans((prev) => !prev)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer',
                  onlyOrphans
                    ? 'bg-red-600/20 border-red-600 text-red-300'
                    : orphanCount > 0
                      ? 'bg-red-600/10 border-red-600/40 text-red-300 hover:bg-red-600/15'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                )}
                title="Filtrar produtos cujo departamento, categoria ou marca foi removida/inativada"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Somente vínculos órfãos</span>
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded font-mono text-[10px]',
                    orphanCount > 0
                      ? 'bg-red-600/20 text-red-200'
                      : 'bg-zinc-800 text-zinc-400'
                  )}
                >
                  {orphanCount}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <FilterSelect
              value={selectedDept}
              onChange={(nextDept) => {
                setSelectedDept(nextDept);
                setSelectedCategory('all');
              }}
              allLabel="Todos os Deptos"
              searchable
              searchPlaceholder="Buscar departamento..."
              buttonClassName="w-full justify-between"
              options={departments.map((d) => ({
                value: d.id,
                label: d.name,
                count: d.productCount,
              }))}
            />

            <FilterSelect
              value={selectedCategory}
              onChange={setSelectedCategory}
              allLabel="Todas as Categorias"
              searchable
              searchPlaceholder="Buscar categoria..."
              buttonClassName="w-full justify-between"
              options={availableCategories.map((c) => ({
                value: c.id,
                label: c.name,
                count: c.productCount,
              }))}
            />

            <FilterSelect
              value={selectedManufacturer}
              onChange={setSelectedManufacturer}
              allLabel="Todos Fabricantes"
              searchable
              searchPlaceholder="Buscar fabricante..."
              buttonClassName="w-full justify-between"
              options={manufacturers.map((m) => ({
                value: m.id,
                label: m.name,
              }))}
            />

            <FilterSelect
              value={selectedCondition}
              onChange={setSelectedCondition}
              allLabel="Todas Condições"
              buttonClassName="w-full justify-between"
              options={[
                { value: 'new', label: 'Novo' },
                { value: 'refurbished', label: 'Recondicionado' },
                { value: 'surplus', label: 'Surplus' },
              ]}
            />

            <FilterSelect
              value={selectedStatus}
              onChange={setSelectedStatus}
              allLabel="Todos os Status"
              buttonClassName="w-full justify-between"
              options={[
                { value: 'published', label: 'Publicado' },
                { value: 'draft', label: 'Rascunho' },
                { value: 'quote_only', label: 'Somente Cotação' },
                { value: 'archived', label: 'Arquivado' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-amber-400" />
                {filteredProducts.length > 0 &&
                  filteredProducts.every((p) => selectedIds.includes(p.id))
                  ? 'Desmarcar Todos'
                  : `Selecionar Todos (${filteredProducts.length})`}
              </button>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(`Apagar ${selectedIds.length} produto(s) selecionado(s)?`)) return;
                    try {
                      for (const id of selectedIds) {
                        await productsRepo.remove(id);
                      }
                      const removedItems = selectedIds
                        .map((id) => products.find((p) => p.id === id))
                        .filter((p): p is NonNullable<typeof p> => Boolean(p));
                      await recordProductLedgerBatch('delete', removedItems);
                      toast.success(`${selectedIds.length} produto(s) apagado(s)!`);
                      setSelectedIds([]);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Erro ao apagar produtos');
                    }
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Apagar Selecionados ({selectedIds.length})
                </button>
              )}

              {products.some((p) => p.status === 'draft') && (
                <button
                  type="button"
                  onClick={async () => {
                    const drafts = products.filter((p) => p.status === 'draft');
                    if (!confirm(`Apagar TODOS os ${drafts.length} rascunho(s) do catálogo?`)) return;
                    try {
                      for (const d of drafts) {
                        await productsRepo.remove(d.id);
                      }
                      await recordProductLedgerBatch('delete', drafts);
                      toast.success(`${drafts.length} rascunho(s) apagado(s)!`);
                      setSelectedIds([]);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Erro ao apagar rascunhos');
                    }
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:border-rose-500/40 hover:bg-rose-500/10 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Apagar Todos os Rascunhos ({products.filter((p) => p.status === 'draft').length})
                </button>
              )}
            </div>

            <Link
              href="/catalogo/importacao"
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition"
            >
              Importar Planilha / IA na Esteira →
            </Link>
          </div>
        </section>

        {/* Lista de Cards de Produtos */}
        {filteredProducts.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum produto encontrado no catálogo
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Cadastre seu primeiro produto ou importe via APIs externas em Importação.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/produtos/novo"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Primeiro Produto</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((prod) => {
              const isSelected = selectedIds.includes(prod.id);
              const badge = STATUS_BADGES[prod.status] ?? STATUS_BADGES.draft;
              const tiers = Array.isArray(prod.tierPrices) ? prod.tierPrices : [];
              const bestTier = tiers.length > 1 ? tiers[tiers.length - 1] : null;
              const {
                hasOrphanBrand,
                hasOrphanDept,
                hasOrphanCategory,
                isOrphan: hasOrphanLink,
              } = getProductOrphanFlags(prod);

              return (
                <div
                  key={prod.id}
                  className={cn(
                    'bg-zinc-950 hover:bg-zinc-900/90 border border-zinc-800/90 hover:border-zinc-700/80 rounded-xl p-4 transition flex flex-col justify-between space-y-4 shadow-xs relative',
                    isSelected && 'border-red-600/60 bg-red-950/20'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(prod.id)}
                          aria-label={`Selecionar ${prod.sku}`}
                          className="mt-0.5 rounded border-zinc-700 bg-zinc-900 text-red-600 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/produtos/${prod.id}`}
                              className="font-mono font-bold text-sm text-white hover:text-red-400 transition truncate block"
                            >
                              {prod.partNumber}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleCopyPartNumber(prod.partNumber)}
                              title="Copiar código"
                              className="text-zinc-500 hover:text-zinc-200 cursor-pointer shrink-0"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400 block mt-0.5">
                            SKU: {prod.sku} • NCM {prod.ncm}
                          </span>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0',
                          badge.style
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {/* Miniatura Quadriculada do Produto + Identificação */}
                    {(() => {
                      const prodImg = String(
                        (prod as any).imageUrl ||
                          (prod as any).thumbnailUrl ||
                          (prod as any).images?.[0] ||
                          (prod as any).media?.[0]?.url ||
                          ''
                      ).trim();

                      return (
                        <div className="flex items-start gap-3">
                          {prodImg ? (
                            <button
                              type="button"
                              onClick={() => setPreviewImage({ src: prodImg, alt: prod.name })}
                              title="Visualizar imagem em tela cheia"
                              className="relative w-14 h-14 rounded-lg bg-zinc-900 border border-zinc-800 overflow-hidden shrink-0 group/thumb cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={prodImg}
                                alt={prod.name}
                                className="w-full h-full object-cover transition duration-200 group-hover/thumb:scale-105"
                              />
                              <span className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                <Eye className="w-4 h-4" />
                              </span>
                            </button>
                          ) : (
                            <div className="w-14 h-14 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5 text-zinc-500" />
                            </div>
                          )}

                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-bold uppercase text-red-400">
                                {prod.manufacturerName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                                {CONDITION_LABELS[prod.condition] ?? prod.condition}
                              </span>
                              <span className="text-[10px] text-zinc-400 truncate">
                                {prod.categoryName}
                              </span>
                            </div>

                            {hasOrphanLink && (
                        <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600/15 border border-red-600/40 text-red-300 text-[10px] font-semibold">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>
                            Vínculo órfão:{' '}
                            {[
                              hasOrphanBrand && 'Marca',
                              hasOrphanDept && 'Depto',
                              hasOrphanCategory && 'Categoria',
                            ]
                              .filter(Boolean)
                              .join(' / ')}
                          </span>
                        </div>
                      )}

                      <Link
                        href={`/produtos/${prod.id}`}
                        className="text-xs font-semibold text-zinc-200 hover:text-white line-clamp-2 block leading-relaxed"
                      >
                        {prod.name}
                      </Link>
                    </div>
                  </div>
                );
              })()}

                    <div className="bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/70 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Estoque Disponível</span>
                        <span
                          className={cn(
                            'font-mono text-xs font-bold',
                            prod.stockAvailable === 0
                              ? 'text-rose-400'
                              : prod.stockAvailable <= prod.minStock
                                ? 'text-red-400'
                                : 'text-emerald-400'
                          )}
                        >
                          {prod.stockAvailable} un.
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-zinc-400 block">Preço Unitário</span>
                        <span className="text-sm font-mono font-bold text-white">
                          {formatCurrency(prod.basePrice)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <div className="text-[10px] text-zinc-400">
                      {bestTier ? (
                        <span className="text-emerald-400 font-mono">
                          {bestTier.minQuantity}+ un: {formatCurrency(bestTier.unitPrice)}
                        </span>
                      ) : (
                        <span>Mínimo: {prod.moq} un.</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/produtos/${prod.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold transition cursor-pointer shadow-sm"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar</span>
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await productsRepo.update(prod.id, { status: 'archived' });
                            await recordProductLedgerBatch('status_change', [
                              {
                                ...prod,
                                previousStatus: prod.status,
                                status: 'archived',
                              },
                            ]);
                            toast.success(`SKU ${prod.sku} arquivado no Firestore`);
                          } catch {
                            toast.error(`Erro ao arquivar SKU ${prod.sku}`);
                          }
                        }}
                        title="Arquivar SKU"
                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Barra Flutuante de Ações em Lote */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[94vw] bg-zinc-950 border border-red-600/50 rounded-xl shadow-2xl shadow-black/80 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <span className="font-bold text-red-300 font-mono">
            {selectedIds.length} selecionado(s)
          </span>
          <div className="h-4 w-px bg-zinc-800" />
          <button
            type="button"
            onClick={() => setBulkPriceModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold cursor-pointer"
          >
            <Percent className="w-3.5 h-3.5 text-red-400" />
            <span>Reajustar Preço</span>
          </button>
          <button
            type="button"
            onClick={() => handleBulkStatus('published', 'Publicado')}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-300 font-semibold cursor-pointer"
          >
            Publicar
          </button>
          <button
            type="button"
            onClick={() => handleBulkStatus('quote_only', 'Somente Cotação')}
            className="px-2.5 py-1.5 rounded-lg bg-red-600/15 hover:bg-red-600/25 border border-red-600/35 text-red-300 font-semibold cursor-pointer"
          >
            Somente Cotação
          </button>
          <button
            type="button"
            onClick={() =>
              handleExportCsv(products.filter((p) => selectedIds.includes(p.id)))
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="text-zinc-400 hover:text-white p-1 cursor-pointer"
            title="Limpar seleção"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Modal: Reajuste de Preço em Massa */}
      {bulkPriceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyBulkPrice}
            className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-sm shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Reajuste de Preço em Lote</h3>
              <button
                type="button"
                onClick={() => setBulkPriceModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-400">
                Informe o percentual de ajuste (positivo para acréscimo, negativo para desconto)
                aplicado aos <strong className="text-white">{selectedIds.length} SKUs</strong>.
              </p>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300 block">
                  Percentual (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-red-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkPriceModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-xs font-semibold text-white cursor-pointer"
                >
                  Aplicar Reajuste
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Lateral: Importação em Massa CSV / XLSX */}
      <SideDrawer
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Importação em Massa de SKUs (CSV / XLSX)"
        subtitle="Envie planilhas completas com todos os atributos técnicos, comerciais, fiscais e logísticos do catálogo B2B"
        icon={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
        maxWidthClass="max-w-4xl lg:max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-zinc-400">
              {IMPORT_SCHEMA_COLUMNS.filter((c) => c.required).length} colunas obrigatórias •{' '}
              {IMPORT_SCHEMA_COLUMNS.length} atributos suportados no esquema
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={importingCsv}
                onClick={handleImportSpreadsheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {importingCsv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{importingCsv ? 'Importando...' : 'Validar e Importar Planilha'}</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 text-xs">
          {/* Área de Upload Local + Biblioteca de Mídia */}
          <div className="rounded-2xl border-2 border-dashed border-zinc-700 hover:border-red-600/50 bg-zinc-900/40 p-6 text-center space-y-3 transition">
            <Upload className="w-8 h-8 text-red-400/80 mx-auto" />
            <div>
              <p className="font-bold text-sm text-zinc-100">
                Selecione uma planilha do computador ou da Biblioteca de Mídia
              </p>
              <p className="text-[11px] text-zinc-400 mt-1 max-w-lg mx-auto">
                Suporta arquivos <span className="font-mono text-zinc-200">.csv</span> e{' '}
                <span className="font-mono text-zinc-200">.xlsx</span> (até 50.000 SKUs por lote)
                com validação de Departamento, Categoria, Marca, Part Number e NCM.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedImportFileName(file.name);
                      setSelectedImportFileUrl('');
                      const text = await file.text();
                      setSelectedImportFileContent(text);
                      toast.success(`Planilha "${file.name}" carregada e pronta para importação.`);
                    }
                  }}
                  className="hidden"
                />
                <Upload className="w-3.5 h-3.5" />
                <span>Enviar do Computador</span>
              </label>

              <button
                type="button"
                onClick={() => setImportMediaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-xs font-semibold cursor-pointer transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-red-400" />
                <span>Escolher da Biblioteca de Mídia</span>
              </button>
            </div>

            {selectedImportFileName && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium">
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-xs">{selectedImportFileName}</span>
                {selectedImportFileUrl && (
                  <span className="text-[10px] text-emerald-400/80">(Biblioteca)</span>
                )}
              </div>
            )}
          </div>

          {csvPreviewInfo?.isMouser && (
            <div className="rounded-2xl border border-red-600/35 bg-red-600/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-red-400" />
                    Planilha Padrão Mouser Electronics Detectada
                  </h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {csvPreviewInfo.rowCount} produto(s) e {csvPreviewInfo.colCount} colunas detectadas. Limpeza automática de fórmulas <code className="font-mono">=&quot;...&quot;</code>, datasheets e especificações paramétricas.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Cotação USD → BRL
                  </label>
                  <input
                    type="text"
                    value={mouserUsdRate}
                    onChange={(e) => setMouserUsdRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Markup (%)
                  </label>
                  <input
                    type="text"
                    value={mouserMarkupPct}
                    onChange={(e) => setMouserMarkupPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-100 focus:outline-none focus:border-red-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Status Inicial
                  </label>
                  <FilterSelect
                    value={mouserDefaultStatus}
                    onChange={(v) =>
                      setMouserDefaultStatus(v as 'draft' | 'published' | 'quote_only')
                    }
                    clearable={false}
                    searchable={false}
                    buttonClassName="w-full justify-between"
                    options={[
                      { value: 'draft', label: 'Rascunho' },
                      { value: 'published', label: 'Publicado' },
                      { value: 'quote_only', label: 'Somente Cotação' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Departamento de Destino
                  </label>
                  <FilterSelect
                    value={mouserDeptId}
                    onChange={(next) => {
                      setMouserDeptId(next);
                      setMouserCatId('all');
                    }}
                    allLabel="Geral (Padrão)"
                    searchable
                    searchPlaceholder="Buscar departamento..."
                    buttonClassName="w-full justify-between"
                    options={departments.map((d) => ({
                      value: d.id,
                      label: d.name,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Categoria de Destino
                  </label>
                  <FilterSelect
                    value={mouserCatId}
                    onChange={setMouserCatId}
                    allLabel="Geral (Padrão)"
                    searchable
                    searchPlaceholder="Buscar categoria..."
                    buttonClassName="w-full justify-between"
                    options={allCategories
                      .filter(
                        (c) =>
                          !c.isDept &&
                          c.isActive &&
                          (mouserDeptId === 'all' || c.departmentId === mouserDeptId)
                      )
                      .map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Cards Empilhados: Planilha Modelo & Comando de Prompt para IA */}
          <div className="space-y-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <h4 className="text-xs font-bold text-white">Planilha Modelo Oficial (.csv)</h4>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Baixe o arquivo modelo já estruturado com todas as {IMPORT_SCHEMA_COLUMNS.length}{' '}
                  colunas do catálogo e uma linha de exemplo preenchida para editar no Excel ou
                  Google Sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const headers = IMPORT_SCHEMA_COLUMNS.map((c) => c.key).join(',');
                  const sample = IMPORT_SCHEMA_COLUMNS.map(
                    (c) => `"${c.example.replace(/"/g, '""')}"`
                  ).join(',');
                  const csv = `\uFEFF${headers}\n${sample}\n`;
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'modelo-importacao-skus-incomtec.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                  toast.success('Modelo de planilha baixado com sucesso!');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer transition shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar Modelo de Planilha</span>
              </button>
            </div>

            <div className="rounded-2xl border border-red-600/30 bg-zinc-900/60 p-4 space-y-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-red-600/15 border border-red-600/30 flex items-center justify-center shrink-0">
                    <Sparkles className="w-3.5 h-3.5 text-red-400" />
                  </div>
                  <h4 className="text-xs font-bold text-red-200">
                    Comando de Prompt para Gerar Planilha com IA
                  </h4>
                </div>
                <p className="text-[11px] text-zinc-300/90 leading-relaxed">
                  Copie o prompt técnico completo com todas as colunas obrigatórias, tipos e regras
                  de formatação para pedir a uma IA (ChatGPT, Gemini, Claude) que monte sua planilha
                  automaticamente com os produtos desejados.
                </p>
              </div>

              <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-2.5 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-red-200 leading-snug">
                  <strong>Importante:</strong> Escolha um Departamento e uma Categoria abaixo antes
                  de copiar o comando para que a IA gere o prompt com o contexto e os atributos exatos.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Departamento Alvo
                  </label>
                  <FilterSelect
                    value={promptDeptId}
                    onChange={(next) => {
                      setPromptDeptId(next);
                      setPromptCatId('all');
                    }}
                    allLabel="Qualquer Departamento"
                    searchable
                    searchPlaceholder="Buscar departamento..."
                    buttonClassName="w-full justify-between"
                    options={departments.map((d) => ({
                      value: d.id,
                      label: d.name,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                    Categoria Alvo
                  </label>
                  <FilterSelect
                    value={promptCatId}
                    onChange={setPromptCatId}
                    allLabel="Qualquer Categoria"
                    searchable
                    searchPlaceholder="Buscar categoria..."
                    buttonClassName="w-full justify-between"
                    options={allCategories
                      .filter(
                        (c) =>
                          !c.isDept &&
                          c.isActive &&
                          (promptDeptId === 'all' || c.departmentId === promptDeptId)
                      )
                      .map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const chosenDept = departments.find((d) => d.id === promptDeptId)?.name;
                  const chosenCat = allCategories.find((c) => c.id === promptCatId)?.name;
                  const colsText = IMPORT_SCHEMA_COLUMNS.map(
                    (c) =>
                      `- ${c.key} (${c.required ? 'OBRIGATÓRIA' : 'opcional'} | tipo: ${c.type} | ex: ${c.example})`
                  ).join('\n');
                  const prompt = [
                    'Gere uma planilha CSV (separada por vírgula, codificação UTF-8) para importação em massa de produtos industriais B2B na plataforma INCOMTEC.',
                    chosenDept || chosenCat
                      ? `\nContexto obrigatório do catálogo:\n- departmentName: ${chosenDept || 'Definir conforme produto'}\n- categoryName: ${chosenCat || 'Definir conforme produto'}`
                      : '',
                    '',
                    'Regras de formatação:',
                    '1. Use exatamente os nomes de colunas abaixo na primeira linha.',
                    '2. Preencha valores numéricos usando ponto decimal (ex: 189.90).',
                    '3. Para tierPrices use "qtd:preço|qtd:preço". Para specifications use "Nome:Valor;Nome:Valor".',
                    '4. Não invente códigos NCM inválidos; utilize NCM real compatível com o componente industrial.',
                    '',
                    'Colunas do esquema:',
                    colsText,
                  ]
                    .filter(Boolean)
                    .join('\n');
                  try {
                    await navigator.clipboard.writeText(prompt);
                    toast.success('Comando de prompt copiado!', {
                      description: chosenCat
                        ? `Prompt contextualizado para "${chosenCat}" copiado.`
                        : 'Cole na sua IA favorita para gerar a planilha.',
                    });
                  } catch {
                    toast.error('Não foi possível copiar automaticamente.');
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Comando para Prompt</span>
              </button>
            </div>
          </div>

          {/* Esquema Completo de Colunas (Recolhido por padrão) */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setSchemaExpanded((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-900/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Database className="w-4 h-4 text-zinc-400 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-white truncate">
                    Estrutura Completa de Colunas ({IMPORT_SCHEMA_COLUMNS.length} atributos)
                  </h4>
                  <p className="text-[10px] text-zinc-400 truncate">
                    Detalhes técnicos opcionais de colunas, tipos e exemplos da planilha
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-semibold text-red-300">
                  {schemaExpanded ? 'Ocultar' : 'Expandir'}
                </span>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-zinc-400 transition-transform',
                    schemaExpanded && 'rotate-180'
                  )}
                />
              </div>
            </button>

            {schemaExpanded && (
              <div className="p-4 pt-2 border-t border-zinc-800/80 space-y-3">
                <div className="flex items-center gap-3 text-[10px]">
                  <span className="inline-flex items-center gap-1 text-red-300">
                    <span className="w-2 h-2 rounded-full bg-[#9b111e]" />
                    Obrigatória
                  </span>
                  <span className="inline-flex items-center gap-1 text-zinc-400">
                    <span className="w-2 h-2 rounded-full bg-zinc-600" />
                    Opcional
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {IMPORT_SCHEMA_COLUMNS.map((col) => (
                    <div
                      key={col.key}
                      className={cn(
                        'rounded-xl border p-2.5 space-y-1',
                        col.required
                          ? 'bg-red-600/5 border-red-600/30'
                          : 'bg-zinc-950/60 border-zinc-800/80'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-white truncate">
                          {col.key}
                        </span>
                        <span
                          className={cn(
                            'text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0',
                            col.required
                              ? 'bg-red-600/20 text-red-300'
                              : 'bg-zinc-800 text-zinc-400'
                          )}
                        >
                          {col.required ? 'Obrigatória' : col.type}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-zinc-500 truncate">
                        ex: {col.example}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </SideDrawer>

      <MediaLibraryModal
        open={importMediaModalOpen}
        onClose={() => setImportMediaModalOpen(false)}
        acceptedTypes={['spreadsheet', 'other']}
        defaultFolder="planilhas"
        title="Biblioteca de Mídia — Selecionar Planilha de SKUs"
        onSelect={(asset) => {
          setSelectedImportFileName(asset.name);
          setSelectedImportFileUrl(asset.url);
          setImportMediaModalOpen(false);
          toast.success(`Planilha "${asset.name}" selecionada da Biblioteca.`);
        }}
      />

      <ImageFullscreenModal
        open={Boolean(previewImage)}
        src={previewImage?.src || ''}
        alt={previewImage?.alt}
        onClose={() => setPreviewImage(null)}
      />
    </AdminShell>
  );
}
