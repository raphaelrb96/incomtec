'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Layers,
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Search,
  Sliders,
  Save,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Eye,
  Database,
  Sparkles,
  X,
  Table2,
  Filter,
  Star,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { EntityDeleteGuardModal } from '@/components/ui/EntityDeleteGuardModal';
import { ImageUploadField } from '@/components/site-builder/controls/ImageUploadField';
import { categoriesRepo } from '@/lib/firestore/repository';
import { subscribeEntityLedgersByTypes } from '@/lib/ledger/ledgerClient';
import type { EntityMetricsLedger } from '@/types/ledger';
import {
  checkCategoryUsage,
  checkDepartmentUsage,
  deactivateCategory,
  deactivateDepartment,
  migrateAndDeleteCategory,
  migrateAndDeleteDepartment,
} from '@/lib/firestore/taxonomyIntegrityService';
import { cn } from '@/lib/utils';

interface DeptNode {
  id: string;
  code: string;
  name: string;
  slug: string;
  sectionType: string;
  coverImageUrl: string;
  categoryCount: number;
  productCount: number;
  isActive: boolean;
  isFeatured: boolean;
}

const SECTION_TYPE_OPTIONS = [
  { value: 'Automação Industrial', label: 'Automação Industrial' },
  { value: 'Electronic Components', label: 'Componentes Eletrônicos' },
  { value: 'Energia & Acionamentos', label: 'Energia & Acionamentos' },
  { value: 'Pneumática & Hidráulica', label: 'Pneumática & Hidráulica' },
  { value: 'Segurança & EPIs', label: 'Segurança & EPIs' },
  { value: 'Ferramentas & MRO', label: 'Ferramentas & MRO' },
  { value: 'general', label: 'Geral / Outros' },
];

interface AttributeTemplate {
  code: string;
  name: string;
  unit: string;
  isFilterable: boolean;
  showInParametricTable: boolean;
}

interface CatNode {
  id: string;
  code: string;
  departmentId: string;
  departmentName: string;
  name: string;
  slug: string;
  coverImageUrl: string;
  level: number;
  productCount: number;
  isActive: boolean;
  isFeatured: boolean;
  attributeTemplates: AttributeTemplate[];
}

export default function CategoriesAndAttributesPage() {
  const [rawDepartments, setRawDepartments] = useState<DeptNode[]>([]);
  const [rawCategories, setRawCategories] = useState<CatNode[]>([]);
  const [entityLedgerMap, setEntityLedgerMap] = useState<Map<string, EntityMetricsLedger>>(
    () => new Map()
  );
  const [expandedDeptIds, setExpandedDeptIds] = useState<string[]>([]);
  const [treeSearch, setTreeSearch] = useState('');
  const [sortByMostSkus, setSortByMostSkus] = useState(false);
  const [sectionFilter, setSectionFilter] = useState('');

  // Seleção atual (Departamento ou Categoria)
  const [selectedNode, setSelectedNode] = useState<
    { type: 'department'; id: string } | { type: 'category'; id: string } | null
  >(null);
  const [categoryTab, setCategoryTab] = useState<'dados' | 'atributos'>('dados');

  // Form para novo atributo paramétrico
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrUnit, setNewAttrUnit] = useState('');

  // Modal lateral de criação rápida (todos os atributos)
  const [createModal, setCreateModal] = useState<'department' | 'category' | null>(null);
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityCode, setNewEntityCode] = useState('');
  const [newEntitySlug, setNewEntitySlug] = useState('');
  const [newEntityCoverImageUrl, setNewEntityCoverImageUrl] = useState('');
  const [newDeptSectionType, setNewDeptSectionType] = useState('Automação Industrial');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [newCatDeptId, setNewCatDeptId] = useState('');
  const [newCatLevel, setNewCatLevel] = useState(1);
  const [newEntityActive, setNewEntityActive] = useState(true);
  const [newEntityFeatured, setNewEntityFeatured] = useState(false);
  const [newCatTemplates, setNewCatTemplates] = useState<AttributeTemplate[]>([]);
  const [draftAttrName, setDraftAttrName] = useState('');
  const [draftAttrUnit, setDraftAttrUnit] = useState('');
  const [draftAttrFilterable, setDraftAttrFilterable] = useState(true);
  const [draftAttrTable, setDraftAttrTable] = useState(true);
  const [savingEntity, setSavingEntity] = useState(false);
  const [deleteGuardTarget, setDeleteGuardTarget] = useState<
    | { kind: 'department'; node: DeptNode }
    | { kind: 'category'; node: CatNode }
    | null
  >(null);

  useEffect(() => {
    const unsub = categoriesRepo.subscribe(
      (docs) => {
        const depts: DeptNode[] = [];
        const cats: CatNode[] = [];
        docs.forEach((d) => {
          if (d.nodeType === 'department') {
            depts.push({
              id: d.id,
              name: String(d.name || 'Departamento'),
              code: String(d.code || d.id),
              slug: String(d.slug || d.id),
              sectionType: String(d.sectionType || 'general'),
              coverImageUrl: String(d.coverImageUrl || d.bannerUrl || d.imageUrl || ''),
              productCount: Number(d.productCount ?? 0),
              categoryCount: Number(d.categoryCount ?? 0),
              isActive: Boolean(d.isActive ?? true),
              isFeatured: Boolean(d.isFeatured ?? false),
            });
          } else {
            cats.push({
              id: d.id,
              departmentId: String(d.departmentId || 'geral'),
              departmentName: String(d.departmentName || 'Geral'),
              name: String(d.name || 'Categoria'),
              code: String(d.code || d.id),
              slug: String(d.slug || d.id),
              coverImageUrl: String(d.coverImageUrl || d.bannerUrl || d.imageUrl || ''),
              level: Number(d.level ?? 1),
              productCount: Number(d.productCount ?? 0),
              isActive: Boolean(d.isActive ?? true),
              isFeatured: Boolean(d.isFeatured ?? false),
              attributeTemplates: Array.isArray(d.attributeTemplates)
                ? (d.attributeTemplates as AttributeTemplate[])
                : [],
            });
          }
        });
        setRawDepartments(depts);
        setRawCategories(cats);
        setExpandedDeptIds((prev) =>
          prev.length > 0 ? prev : depts.slice(0, 3).map((d) => d.id)
        );
        setSelectedNode((prev) => prev ?? (cats[0] ? { type: 'category', id: cats[0].id } : null));
        setNewCatDeptId((prev) => prev || depts[0]?.id || '');
      },
      () => {
        setRawDepartments([]);
        setRawCategories([]);
      }
    );
    const unsubLedger = subscribeEntityLedgersByTypes(
      ['department', 'category'],
      setEntityLedgerMap,
      () => setEntityLedgerMap(new Map())
    );
    return () => {
      unsub();
      unsubLedger();
    };
  }, []);

  const departments = useMemo(() => {
    return rawDepartments.map((d) => {
      const ledger = entityLedgerMap.get(`department:${d.id}`);
      if (!ledger) return d;
      const ledgerCatCount =
        Number(ledger.categoriesCount ?? 0) + Number(ledger.subcategoriesCount ?? 0);
      return {
        ...d,
        productCount: Number(ledger.productsTotal ?? d.productCount ?? 0),
        categoryCount: ledgerCatCount > 0 ? ledgerCatCount : d.categoryCount,
      };
    });
  }, [rawDepartments, entityLedgerMap]);

  const categories = useMemo(() => {
    return rawCategories.map((c) => {
      const ledger = entityLedgerMap.get(`category:${c.id}`);
      if (!ledger) return c;
      return {
        ...c,
        productCount: Number(ledger.productsTotal ?? c.productCount ?? 0),
      };
    });
  }, [rawCategories, entityLedgerMap]);

  const toggleDeptExpand = (deptId: string) => {
    setExpandedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const selectedDepartment = useMemo(() => {
    if (selectedNode?.type !== 'department') return null;
    return departments.find((d) => d.id === selectedNode.id) ?? null;
  }, [selectedNode, departments]);

  const selectedCategory = useMemo(() => {
    if (selectedNode?.type !== 'category') return null;
    return categories.find((c) => c.id === selectedNode.id) ?? null;
  }, [selectedNode, categories]);

  const sections = useMemo(
    () => Array.from(new Set(departments.map((d) => d.sectionType).filter(Boolean))).sort(),
    [departments]
  );

  const filteredDepartments = useMemo(() => {
    const term = treeSearch.trim().toLowerCase();
    const list = departments.filter((d) => {
      if (sectionFilter && d.sectionType !== sectionFilter) return false;
      if (!term) return true;
      const deptMatch =
        d.name.toLowerCase().includes(term) ||
        d.code.toLowerCase().includes(term) ||
        d.sectionType.toLowerCase().includes(term);
      const hasMatchingCat = categories.some(
        (c) =>
          c.departmentId === d.id &&
          (c.name.toLowerCase().includes(term) || c.code.toLowerCase().includes(term))
      );
      return deptMatch || hasMatchingCat;
    });

    if (sortByMostSkus) {
      return [...list].sort((a, b) => {
        const diff = b.productCount - a.productCount;
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
    }
    return list;
  }, [departments, categories, treeSearch, sectionFilter, sortByMostSkus]);

  const [mobileView, setMobileView] = useState<'list' | 'editor'>('list');
  const treePanelRef = useRef<HTMLDivElement>(null);
  const editorPanelRef = useRef<HTMLDivElement>(null);

  const handleSelectNode = (next: { type: 'department' | 'category'; id: string }) => {
    setSelectedNode(next);
    setMobileView('editor');
  };

  const updateSelectedDepartment = (patch: Partial<DeptNode>) => {
    if (!selectedDepartment) return;
    setRawDepartments((prev) =>
      prev.map((d) => (d.id === selectedDepartment.id ? { ...d, ...patch } : d))
    );
  };

  const updateSelectedCategory = (patch: Partial<CatNode>) => {
    if (!selectedCategory) return;
    setRawCategories((prev) =>
      prev.map((c) => (c.id === selectedCategory.id ? { ...c, ...patch } : c))
    );
  };

  const handleAddAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !newAttrName.trim()) return;
    const code = newAttrName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (selectedCategory.attributeTemplates.some((a) => a.code === code)) {
      toast.warning(`O atributo "${newAttrName.trim()}" (${code}) já está cadastrado.`);
      return;
    }

    const nextAttrs: AttributeTemplate[] = [
      ...selectedCategory.attributeTemplates,
      {
        code,
        name: newAttrName.trim(),
        unit: newAttrUnit.trim(),
        isFilterable: true,
        showInParametricTable: true,
      },
    ];
    updateSelectedCategory({ attributeTemplates: nextAttrs });
    setNewAttrName('');
    setNewAttrUnit('');
    toast.success(`Atributo "${newAttrName.trim()}" adicionado à categoria`);
  };

  const moveAttribute = (index: number, direction: -1 | 1) => {
    if (!selectedCategory) return;
    const target = index + direction;
    if (target < 0 || target >= selectedCategory.attributeTemplates.length) return;
    const next = [...selectedCategory.attributeTemplates];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateSelectedCategory({ attributeTemplates: next });
  };

  const toSlug = (val: string) =>
    val
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const computedSlug = slugManuallyEdited ? toSlug(newEntitySlug) : toSlug(newEntityName);
  const selectedParentDept = departments.find((d) => d.id === newCatDeptId) ?? departments[0];
  const previewPath =
    createModal === 'department'
      ? `/catalogo/${computedSlug || 'departamento'}`
      : `/catalogo/${selectedParentDept?.slug || 'departamento'}/${computedSlug || 'categoria'}`;

  const openCreateDrawer = (type: 'department' | 'category') => {
    setCreateModal(type);
    setNewEntityName('');
    setNewEntityCode('');
    setNewEntitySlug('');
    setNewEntityCoverImageUrl('');
    setSlugManuallyEdited(false);
    setNewCatLevel(1);
    setNewEntityActive(true);
    setNewEntityFeatured(false);
    setNewCatTemplates([]);
    setDraftAttrName('');
    setDraftAttrUnit('');
    setDraftAttrFilterable(true);
    setDraftAttrTable(true);
  };

  const handleAddDraftTemplate = () => {
    if (!draftAttrName.trim()) return;
    const code = toSlug(draftAttrName).replace(/-/g, '_');
    setNewCatTemplates((prev) => [
      ...prev,
      {
        code,
        name: draftAttrName.trim(),
        unit: draftAttrUnit.trim(),
        isFilterable: draftAttrFilterable,
        showInParametricTable: draftAttrTable,
      },
    ]);
    setDraftAttrName('');
    setDraftAttrUnit('');
  };

  const handleCreateEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntityName.trim()) return;
    const finalSlug = computedSlug || toSlug(newEntityName);
    setSavingEntity(true);

    try {
      if (createModal === 'department') {
        const code = newEntityCode.trim().toUpperCase() || `DEPT-${departments.length + 1}`;
        const id = await categoriesRepo.create({
          nodeType: 'department',
          code,
          name: newEntityName.trim(),
          slug: finalSlug,
          sectionType: newDeptSectionType,
          coverImageUrl: newEntityCoverImageUrl.trim(),
          categoryCount: 0,
          productCount: 0,
          isActive: newEntityActive,
          isFeatured: newEntityFeatured,
        });
        setExpandedDeptIds((prev) => [...prev, id]);
        setSelectedNode({ type: 'department', id });
        toast.success(`Departamento "${newEntityName.trim()}" criado no Firestore!`);
      } else if (createModal === 'category') {
        if (!selectedParentDept) {
          toast.error('Crie um Departamento antes de criar uma Categoria.');
          return;
        }
        const code = newEntityCode.trim().toUpperCase() || `CAT-${categories.length + 1}`;
        const id = await categoriesRepo.create({
          nodeType: 'category',
          code,
          departmentId: selectedParentDept.id,
          departmentName: selectedParentDept.name,
          name: newEntityName.trim(),
          slug: finalSlug,
          coverImageUrl: newEntityCoverImageUrl.trim(),
          level: newCatLevel,
          productCount: 0,
          isActive: newEntityActive,
          isFeatured: newEntityFeatured,
          attributeTemplates: newCatTemplates,
        });
        await categoriesRepo.update(selectedParentDept.id, {
          categoryCount: selectedParentDept.categoryCount + 1,
        });
        if (!expandedDeptIds.includes(selectedParentDept.id)) {
          setExpandedDeptIds((prev) => [...prev, selectedParentDept.id]);
        }
        setSelectedNode({ type: 'category', id });
        toast.success(`Categoria "${newEntityName.trim()}" vinculada a ${selectedParentDept.name}!`);
      }

      setCreateModal(null);
    } catch (err) {
      toast.error('Erro ao salvar no Firestore', {
        description: err instanceof Error ? err.message : 'Tente novamente.',
      });
    } finally {
      setSavingEntity(false);
    }
  };

  return (
    <AdminShell
      title="Departamentos, Categorias e Filtros"
      subtitle="Organize os setores da loja e defina as características técnicas usadas nos filtros"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateDrawer('department')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-600/40 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-red-400" />
            <span>Departamento</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateDrawer('category')}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Categoria</span>
          </button>
        </div>
      }
    >
      <div className="max-w-[1600px] mx-auto">
        {departments.length === 0 && categories.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum Departamento ou Categoria encontrado no Firestore
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Crie seu primeiro Departamento ou Categoria acima para estruturar o catálogo.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Coluna Esquerda: Lista de Departamentos -> Categorias (5 cols) */}
            <div
              ref={treePanelRef}
              className={cn(
                'lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl flex-col lg:max-h-[calc(100vh-150px)]',
                mobileView === 'editor' ? 'hidden lg:flex' : 'flex'
              )}
            >
              <div className="p-3.5 border-b border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <FolderTree className="w-4 h-4 text-red-400" />
                    Departamentos ({departments.length})
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {categories.length} categorias
                  </span>
                </div>
                <div className="mb-2">
                  <SelectDropdown
                    value={sectionFilter}
                    searchable
                    placeholder={`Todas as Sessões (${departments.length})`}
                    onChange={setSectionFilter}
                    className="w-full"
                    buttonClassName="w-full min-w-0 normal-case font-medium"
                    options={[
                      { value: '', label: `Todas as Sessões (${departments.length})` },
                      ...sections.map((sec) => ({ value: sec, label: sec })),
                    ]}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={treeSearch}
                      onChange={(e) => setTreeSearch(e.target.value)}
                      placeholder="Filtrar departamento ou categoria..."
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSortByMostSkus((prev) => !prev)}
                    title="Ordenar departamentos com mais SKUs no topo"
                    className={cn(
                      'shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer',
                      sortByMostSkus
                        ? 'bg-[#9b111e] border-[#9b111e] text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-red-500/50 hover:text-white'
                    )}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>+ SKUs</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {filteredDepartments.map((dept) => {
                  const isExpanded = expandedDeptIds.includes(dept.id);
                  const isDeptSelected =
                    selectedNode?.type === 'department' && selectedNode.id === dept.id;
                  const deptCats = categories.filter((c) => c.departmentId === dept.id);

                  return (
                    <div key={dept.id} className="space-y-1">
                      <div
                        onClick={() => {
                          if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                            toggleDeptExpand(dept.id);
                          }
                        }}
                        className={cn(
                          'flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border transition cursor-pointer',
                          isDeptSelected
                            ? 'bg-red-600/15 border-red-600/40 text-white'
                            : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-200 hover:border-zinc-700'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDeptExpand(dept.id);
                            }}
                            className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div
                            onClick={(e) => {
                              if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                                e.stopPropagation();
                                handleSelectNode({ type: 'department', id: dept.id });
                              }
                            }}
                            className="min-w-0 flex-1"
                          >
                            <div className="text-xs font-bold truncate flex items-center gap-1.5">
                              <span>{dept.name}</span>
                              {dept.isFeatured && (
                                <Star className="w-3 h-3 text-red-400 fill-red-400 shrink-0" />
                              )}
                              {!dept.isActive && (
                                <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300">
                                  Oculto
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500 truncate">
                              {dept.code} • {deptCats.length} cat.
                              <span className="lg:hidden">
                                {' '}
                                • {dept.productCount.toLocaleString('pt-BR')} SKUs
                              </span>
                              <span className="hidden lg:inline"> • {dept.sectionType}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectNode({ type: 'department', id: dept.id });
                          }}
                          className="lg:hidden px-2.5 py-1 rounded-md bg-red-600/15 border border-red-600/40 text-red-300 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Editar
                        </button>

                        <span className="hidden lg:inline-flex text-[10px] font-mono font-bold text-red-300 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded-full shrink-0">
                          {dept.productCount.toLocaleString('pt-BR')} SKUs
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="pl-6 space-y-1">
                          {deptCats.length === 0 ? (
                            <p className="text-[11px] text-zinc-600 px-2 py-1 italic">
                              Nenhuma categoria vinculada
                            </p>
                          ) : (
                            deptCats.map((cat) => {
                              const isCatSelected =
                                selectedNode?.type === 'category' && selectedNode.id === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => handleSelectNode({ type: 'category', id: cat.id })}
                                  className={cn(
                                    'w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer',
                                    isCatSelected
                                      ? 'bg-red-600/20 border-red-600/40 text-white'
                                      : 'bg-zinc-950 border-zinc-800/70 text-zinc-300 hover:bg-zinc-900'
                                  )}
                                >
                                  <div className="min-w-0 pr-2">
                                    <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                                      <span className="truncate">{cat.name}</span>
                                      {cat.isFeatured && (
                                        <Star className="w-3 h-3 text-red-400 fill-red-400 shrink-0" />
                                      )}
                                      {!cat.isActive && (
                                        <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300 shrink-0">
                                          Oculto
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] font-mono text-zinc-500">
                                      {cat.attributeTemplates.length} atributos
                                      <span className="lg:hidden">
                                        {' '}
                                        • {cat.productCount.toLocaleString('pt-BR')} SKUs
                                      </span>
                                      <span className="hidden lg:inline"> paramétricos</span>
                                    </div>
                                  </div>
                                  <span className="lg:hidden px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-200 text-[11px] font-semibold shrink-0">
                                    Editar
                                  </span>
                                  <span className="hidden lg:inline text-[10px] font-mono text-zinc-400 shrink-0">
                                    {cat.productCount.toLocaleString('pt-BR')}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Coluna Direita: Painel de Edição do Nó Selecionado (7 cols) */}
            <div
              ref={editorPanelRef}
              className={cn(
                'lg:col-span-7 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5',
                mobileView === 'list' ? 'hidden lg:block' : 'block'
              )}
            >
              <div className="lg:hidden mb-3 pb-2.5 border-b border-zinc-800/80 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold text-red-300 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5 -rotate-90" />
                  <span>Voltar para Departamentos</span>
                </button>
              </div>
              {selectedDepartment ? (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                        Departamento (Nível 1)
                      </span>
                      <h2 className="text-base font-black text-white">{selectedDepartment.name}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!selectedDepartment.isActive && (
                        <button
                          type="button"
                          onClick={async () => {
                            await categoriesRepo.update(selectedDepartment.id, { isActive: true });
                            updateSelectedDepartment({ isActive: true });
                            toast.success(`Departamento "${selectedDepartment.name}" reativado na loja!`);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reativar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteGuardTarget({
                            kind: 'department',
                            node: selectedDepartment,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {selectedDepartment.isActive ? 'Excluir / Desativar' : 'Excluir / Migrar'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await categoriesRepo.update(selectedDepartment.id, {
                            name: selectedDepartment.name,
                            code: selectedDepartment.code,
                            slug: selectedDepartment.slug,
                            sectionType: selectedDepartment.sectionType,
                            coverImageUrl: selectedDepartment.coverImageUrl,
                            isActive: selectedDepartment.isActive,
                            isFeatured: selectedDepartment.isFeatured,
                          });
                          toast.success(`Departamento "${selectedDepartment.name}" salvo no Firestore!`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Salvar Alterações</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Nome do Departamento
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.name}
                        onChange={(e) => updateSelectedDepartment({ name: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Código Interno
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.code}
                        onChange={(e) => updateSelectedDepartment({ code: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Slug da URL Pública
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.slug}
                        onChange={(e) => updateSelectedDepartment({ slug: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Section Type (Seção da Loja)
                      </label>
                      <SelectDropdown
                        value={selectedDepartment.sectionType}
                        onChange={(val) => updateSelectedDepartment({ sectionType: val })}
                        className="w-full"
                        buttonClassName="w-full min-w-0 normal-case font-medium"
                        options={
                          SECTION_TYPE_OPTIONS.some(
                            (o) => o.value === selectedDepartment.sectionType
                          )
                            ? SECTION_TYPE_OPTIONS
                            : [
                                ...SECTION_TYPE_OPTIONS,
                                {
                                  value: selectedDepartment.sectionType,
                                  label: selectedDepartment.sectionType,
                                },
                              ]
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-2 pt-1">
                      <ImageUploadField
                        label="Imagem de Capa do Departamento (Exibida na Home e Mega-Menu)"
                        value={selectedDepartment.coverImageUrl}
                        folder="catalog/departments"
                        aiContext={{
                          entityType: 'department',
                          entityName: selectedDepartment.name,
                          secondaryName: selectedDepartment.sectionType,
                        }}
                        onChange={(coverImageUrl) =>
                          updateSelectedDepartment({ coverImageUrl })
                        }
                      />
                      {selectedDepartment.coverImageUrl && (
                        <div className="relative h-36 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900">
                          <img
                            src={selectedDepartment.coverImageUrl}
                            alt={`Capa ${selectedDepartment.name}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-3">
                            <span className="text-xs font-bold text-white">
                              Preview da Capa · {selectedDepartment.name}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDepartment.isActive}
                          onChange={(e) => updateSelectedDepartment({ isActive: e.target.checked })}
                          className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                        />
                        <span>Visível no Mega-Menu da Loja</span>
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDepartment.isFeatured}
                          onChange={(e) => updateSelectedDepartment({ isFeatured: e.target.checked })}
                          className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                        />
                        <Star className="w-3.5 h-3.5" />
                        <span>Destaque na Home (isFeatured)</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Categorias Vinculadas
                      </span>
                      <p className="text-2xl font-black font-mono text-white mt-1">
                        {selectedDepartment.categoryCount}
                      </p>
                    </div>
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Volume Total de SKUs
                      </span>
                      <p className="text-2xl font-black font-mono text-red-400 mt-1">
                        {selectedDepartment.productCount.toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                </div>
              ) : selectedCategory ? (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                        {selectedCategory.departmentName} › Categoria
                      </span>
                      <h2 className="text-base font-black text-white">{selectedCategory.name}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!selectedCategory.isActive && (
                        <button
                          type="button"
                          onClick={async () => {
                            await categoriesRepo.update(selectedCategory.id, { isActive: true });
                            updateSelectedCategory({ isActive: true });
                            toast.success(`Categoria "${selectedCategory.name}" reativada na loja!`);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reativar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteGuardTarget({
                            kind: 'category',
                            node: selectedCategory,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {selectedCategory.isActive ? 'Excluir / Desativar' : 'Excluir / Migrar'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await categoriesRepo.update(selectedCategory.id, {
                            name: selectedCategory.name,
                            code: selectedCategory.code,
                            slug: selectedCategory.slug,
                            departmentId: selectedCategory.departmentId,
                            departmentName: selectedCategory.departmentName,
                            coverImageUrl: selectedCategory.coverImageUrl,
                            isActive: selectedCategory.isActive,
                            isFeatured: selectedCategory.isFeatured,
                            attributeTemplates: selectedCategory.attributeTemplates,
                          });
                          toast.success(`Categoria "${selectedCategory.name}" salva no Firestore!`, {
                            description:
                              'Capa, dados gerais e atributos paramétricos sincronizados.',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Salvar Categoria</span>
                      </button>
                    </div>
                  </div>

                  {/* Abas da Categoria */}
                  <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCategoryTab('atributos')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'atributos'
                          ? 'bg-[#9b111e] text-white'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Atributos Paramétricos ({selectedCategory.attributeTemplates.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryTab('dados')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'dados'
                          ? 'bg-[#9b111e] text-white'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Dados Gerais & SEO</span>
                    </button>
                  </div>

                  {categoryTab === 'dados' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Nome da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.name}
                          onChange={(e) => updateSelectedCategory({ name: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Código da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.code}
                          onChange={(e) => updateSelectedCategory({ code: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Departamento Pai
                        </label>
                        <FilterSelect
                          value={selectedCategory.departmentId}
                          onChange={(val) => {
                            const nextDept = departments.find((d) => d.id === val);
                            if (!nextDept) return;
                            updateSelectedCategory({
                              departmentId: nextDept.id,
                              departmentName: nextDept.name,
                            });
                          }}
                          clearable={false}
                          searchable
                          searchPlaceholder="Buscar departamento..."
                          buttonClassName="w-full justify-between"
                          options={departments.map((d) => ({
                            value: d.id,
                            label: d.name,
                          }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Slug da URL
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.slug}
                          onChange={(e) => updateSelectedCategory({ slug: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-2 pt-1">
                        <ImageUploadField
                          label="Imagem de Capa da Categoria (Exibida nos Cards da Vitrine)"
                          value={selectedCategory.coverImageUrl}
                          folder="catalog/categories"
                          aiContext={{
                            entityType: 'category',
                            entityName: selectedCategory.name,
                            secondaryName: selectedCategory.departmentName,
                          }}
                          onChange={(coverImageUrl) =>
                            updateSelectedCategory({ coverImageUrl })
                          }
                        />
                        {selectedCategory.coverImageUrl && (
                          <div className="relative h-36 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900">
                            <img
                              src={selectedCategory.coverImageUrl}
                              alt={`Capa ${selectedCategory.name}`}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-3">
                              <span className="text-xs font-bold text-white">
                                Preview da Capa · {selectedCategory.name}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedCategory.isActive}
                            onChange={(e) => updateSelectedCategory({ isActive: e.target.checked })}
                            className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                          />
                          <span>Visível na Loja (Categoria Ativa)</span>
                        </label>

                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedCategory.isFeatured}
                            onChange={(e) => updateSelectedCategory({ isFeatured: e.target.checked })}
                            className="rounded border-zinc-700 bg-zinc-900 text-red-600"
                          />
                          <Star className="w-3.5 h-3.5" />
                          <span>Destaque na Home (isFeatured)</span>
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* KPIs do Editor Paramétrico */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-3 flex items-center justify-between">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
                              Atributos Técnicos
                            </p>
                            <p className="text-lg font-black font-mono text-white mt-0.5">
                              {selectedCategory.attributeTemplates.length}
                            </p>
                          </div>
                          <div className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center">
                            <Sliders className="w-4 h-4 text-zinc-300" />
                          </div>
                        </div>
                        <div className="rounded-xl border border-red-600/25 bg-red-600/5 p-3 flex items-center justify-between">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider font-semibold text-red-300">
                              Filtros na Vitrine
                            </p>
                            <p className="text-lg font-black font-mono text-red-400 mt-0.5">
                              {selectedCategory.attributeTemplates.filter((a) => a.isFilterable).length}
                            </p>
                          </div>
                          <div className="w-8 h-8 rounded-lg bg-red-600/10 border border-red-600/30 flex items-center justify-center">
                            <Filter className="w-4 h-4 text-red-400" />
                          </div>
                        </div>
                        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 flex items-center justify-between">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider font-semibold text-emerald-300">
                              Comparação Técnica
                            </p>
                            <p className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                              {
                                selectedCategory.attributeTemplates.filter(
                                  (a) => a.showInParametricTable
                                ).length
                              }
                            </p>
                          </div>
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                            <Table2 className="w-4 h-4 text-emerald-400" />
                          </div>
                        </div>
                      </div>

                      {/* Construtor de Novo Atributo */}
                      <form
                        onSubmit={handleAddAttribute}
                        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-red-400" />
                              Novo Atributo Paramétrico
                            </h3>
                            <p className="text-[11px] text-zinc-400 mt-0.5">
                              Herdado automaticamente por{' '}
                              <strong className="text-zinc-200 font-mono">
                                {selectedCategory.productCount.toLocaleString('pt-BR')} SKUs
                              </strong>{' '}
                              desta categoria.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-6 space-y-1">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                              Nome da Especificação
                            </label>
                            <input
                              type="text"
                              value={newAttrName}
                              onChange={(e) => setNewAttrName(e.target.value)}
                              placeholder="Ex: Tensão de Alimentação, Grau de Proteção IP..."
                              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                            />
                          </div>
                          <div className="sm:col-span-3 space-y-1">
                            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                              Unidade
                            </label>
                            <input
                              type="text"
                              value={newAttrUnit}
                              onChange={(e) => setNewAttrUnit(e.target.value)}
                              placeholder="VDC, mm, bar..."
                              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-red-300 placeholder:text-zinc-500 focus:outline-none focus:border-red-600"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <button
                              type="submit"
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] text-white text-xs font-bold cursor-pointer transition shadow-sm shadow-red-600/20"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[10px] text-zinc-500 mr-1">Unidades rápidas:</span>
                          {['VDC', 'VAC', 'mA', 'A', 'mm', 'bar', '°C', 'Hz', 'IP'].map((unit) => (
                            <button
                              key={unit}
                              type="button"
                              onClick={() => setNewAttrUnit((prev) => (prev === unit ? '' : unit))}
                              className={cn(
                                'px-2 py-0.5 rounded-md border text-[10px] font-mono cursor-pointer transition',
                                newAttrUnit === unit
                                  ? 'bg-red-600/20 border-red-600/50 text-red-300'
                                  : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                              )}
                            >
                              {unit}
                            </button>
                          ))}
                        </div>
                      </form>

                      {/* Cards de Atributos Paramétricos */}
                      {selectedCategory.attributeTemplates.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 py-10 px-4 text-center space-y-2">
                          <Sliders className="w-7 h-7 text-zinc-600 mx-auto" />
                          <p className="text-xs font-semibold text-zinc-300">
                            Nenhum atributo técnico configurado
                          </p>
                          <p className="text-[11px] text-zinc-500 max-w-sm mx-auto">
                            Adicione especificações acima para habilitar filtros laterais e tabela paramétrica nesta categoria.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {selectedCategory.attributeTemplates.map((attr, idx) => (
                            <div
                              key={`${attr.code}-${idx}`}
                              className="group rounded-2xl border border-zinc-800/90 hover:border-zinc-700 bg-zinc-950 p-4 space-y-3.5 transition-all"
                            >
                              {/* Linha Superior: Ordem + Nome Editável + Unidade Editável + Ações */}
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <span className="w-7 h-7 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono font-bold text-red-400 flex items-center justify-center shrink-0 mt-0.5">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>

                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 flex-1 min-w-0">
                                    <div className="sm:col-span-8 space-y-1">
                                      <input
                                        type="text"
                                        value={attr.name}
                                        onChange={(e) => {
                                          const next = [...selectedCategory.attributeTemplates];
                                          next[idx] = { ...next[idx], name: e.target.value };
                                          updateSelectedCategory({ attributeTemplates: next });
                                        }}
                                        className="w-full bg-zinc-950/80 border border-zinc-800 focus:border-red-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none"
                                      />
                                      <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500 px-0.5">
                                        <span>chave:</span>
                                        <span className="text-zinc-400 bg-zinc-900 px-1.5 py-0.2 rounded border border-zinc-800/80">
                                          {attr.code}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="sm:col-span-4 space-y-1">
                                      <input
                                        type="text"
                                        value={attr.unit || ''}
                                        placeholder="Sem unid."
                                        onChange={(e) => {
                                          const next = [...selectedCategory.attributeTemplates];
                                          next[idx] = { ...next[idx], unit: e.target.value };
                                          updateSelectedCategory({ attributeTemplates: next });
                                        }}
                                        className="w-full bg-zinc-950/80 border border-zinc-800 focus:border-red-600 rounded-lg px-2.5 py-1.5 text-xs font-mono text-red-300 placeholder:text-zinc-600 focus:outline-none"
                                      />
                                      <span className="text-[10px] text-zinc-500 block px-0.5">
                                        Unidade exibida
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveAttribute(idx, -1)}
                                    title="Mover para cima"
                                    className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer transition"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === selectedCategory.attributeTemplates.length - 1}
                                    onClick={() => moveAttribute(idx, 1)}
                                    title="Mover para baixo"
                                    className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer transition"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Remover atributo"
                                    onClick={() => {
                                      const next = selectedCategory.attributeTemplates.filter(
                                        (_, i) => i !== idx
                                      );
                                      updateSelectedCategory({ attributeTemplates: next });
                                    }}
                                    className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 cursor-pointer transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Switches de Visibilidade na Vitrine */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-zinc-800/80">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...selectedCategory.attributeTemplates];
                                    next[idx] = {
                                      ...next[idx],
                                      isFilterable: !attr.isFilterable,
                                    };
                                    updateSelectedCategory({ attributeTemplates: next });
                                  }}
                                  className={cn(
                                    'flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-left cursor-pointer transition',
                                    attr.isFilterable
                                      ? 'bg-red-600/10 border-red-600/35'
                                      : 'bg-zinc-950/70 border-zinc-800/90 hover:border-zinc-700'
                                  )}
                                >
                                  <div className="min-w-0">
                                    <span
                                      className={cn(
                                        'text-[11px] font-semibold block',
                                        attr.isFilterable ? 'text-zinc-900 dark:text-red-200' : 'text-zinc-300'
                                      )}
                                    >
                                      Filtro na Vitrine
                                    </span>
                                    <span className="text-[10px] text-zinc-500 block truncate">
                                      Exibir na barra lateral de filtros
                                    </span>
                                  </div>
                                  <span
                                    className={cn(
                                      'w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0',
                                      attr.isFilterable ? 'bg-[#9b111e] justify-end' : 'bg-zinc-700 justify-start'
                                    )}
                                  >
                                    <span className="w-3.5 h-3.5 rounded-full bg-zinc-950 shadow-sm" />
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...selectedCategory.attributeTemplates];
                                    next[idx] = {
                                      ...next[idx],
                                      showInParametricTable: !attr.showInParametricTable,
                                    };
                                    updateSelectedCategory({ attributeTemplates: next });
                                  }}
                                  className={cn(
                                    'flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-left cursor-pointer transition',
                                    attr.showInParametricTable
                                      ? 'bg-emerald-500/10 border-emerald-500/35'
                                      : 'bg-zinc-950/70 border-zinc-800/90 hover:border-zinc-700'
                                  )}
                                >
                                  <div className="min-w-0">
                                    <span
                                      className={cn(
                                        'text-[11px] font-semibold block',
                                        attr.showInParametricTable ? 'text-emerald-800 dark:text-emerald-200' : 'text-zinc-300'
                                      )}
                                    >
                                      Comparação Técnica
                                    </span>
                                    <span className="text-[10px] text-zinc-500 block truncate">
                                      Coluna visível na grade técnica B2B
                                    </span>
                                  </div>
                                  <span
                                    className={cn(
                                      'w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center shrink-0',
                                      attr.showInParametricTable
                                        ? 'bg-emerald-500 justify-end'
                                        : 'bg-zinc-700 justify-start'
                                    )}
                                  >
                                    <span className="w-3.5 h-3.5 rounded-full bg-zinc-950 shadow-sm" />
                                  </span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-72 flex flex-col items-center justify-center text-center text-xs text-zinc-500">
                  <Eye className="w-7 h-7 text-zinc-700 mb-2" />
                  <p>Selecione um Departamento ou Categoria na árvore ao lado para editar.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* SideDrawer: Criar Novo Departamento ou Categoria (Header + Footer Fixos) */}
      <SideDrawer
        open={Boolean(createModal)}
        onClose={() => setCreateModal(null)}
        title={
          createModal === 'department'
            ? 'Novo Departamento Industrial'
            : 'Nova Categoria Paramétrica'
        }
        subtitle={
          createModal === 'department'
            ? 'Cadastre um setor principal da loja e defina código, slug e visibilidade.'
            : 'Vincule ao departamento pai, defina o path de URL e os atributos técnicos.'
        }
        icon={<Layers className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateModal(null)}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="create-taxonomy-form"
              disabled={savingEntity}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#9b111e] hover:bg-[#7d0d18] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{savingEntity ? 'Salvando...' : 'Criar e Salvar'}</span>
            </button>
          </div>
        }
      >
        <form id="create-taxonomy-form" onSubmit={handleCreateEntity} className="space-y-4 text-xs">
          {createModal === 'department' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Section Type (Seção da Loja)</label>
              <SelectDropdown
                value={newDeptSectionType}
                onChange={setNewDeptSectionType}
                className="w-full"
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={SECTION_TYPE_OPTIONS}
              />
            </div>
          )}

          {createModal === 'category' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Departamento Pai *</label>
              <SelectDropdown
                value={newCatDeptId}
                onChange={setNewCatDeptId}
                placeholder="Selecione o departamento"
                className="w-full"
                buttonClassName="w-full min-w-0 normal-case font-medium"
                options={departments.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.code})`,
                }))}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Nome *</label>
              <input
                type="text"
                required
                value={newEntityName}
                onChange={(e) => setNewEntityName(e.target.value)}
                placeholder={
                  createModal === 'department'
                    ? 'Ex: Automação Industrial'
                    : 'Ex: Sensores Indutivos'
                }
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Código Interno *</label>
              <input
                type="text"
                value={newEntityCode}
                onChange={(e) => setNewEntityCode(e.target.value.toUpperCase())}
                placeholder={createModal === 'department' ? 'DEPT-AUT' : 'CAT-SEN-IND'}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-mono text-white focus:outline-none focus:border-red-600"
              />
            </div>
          </div>

          {/* Slug + Path Visual */}
          <div className="space-y-1.5">
            <label className="font-semibold text-zinc-300 block">Slug (URL amigável)</label>
            <input
              type="text"
              value={slugManuallyEdited ? newEntitySlug : computedSlug}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setNewEntitySlug(e.target.value);
              }}
              placeholder="ex: sensores-indutivos"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-mono text-zinc-100 focus:outline-none focus:border-red-600"
            />
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase font-bold text-zinc-500">Path na Loja</span>
              <code className="text-[11px] font-mono text-red-300 truncate">{previewPath}</code>
            </div>
          </div>

          {createModal === 'category' && (
            <div className="space-y-1.5">
              <label className="font-semibold text-zinc-300 block">Nível Hierárquico</label>
              <input
                type="number"
                min={1}
                max={5}
                value={newCatLevel}
                onChange={(e) => setNewCatLevel(Math.max(1, Number(e.target.value || 1)))}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 font-mono text-white focus:outline-none focus:border-red-600"
              />
            </div>
          )}

          {/* Imagem de Capa */}
          <ImageUploadField
            label={
              createModal === 'department'
                ? 'Imagem de Capa do Departamento'
                : 'Imagem de Capa da Categoria'
            }
            value={newEntityCoverImageUrl}
            folder={
              createModal === 'department' ? 'catalog/departments' : 'catalog/categories'
            }
            onChange={setNewEntityCoverImageUrl}
          />

          {/* Switch Ativo */}
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
            <div>
              <p className="font-semibold text-zinc-100">Visível na Vitrine (Ativo)</p>
              <p className="text-[11px] text-zinc-400">
                Exibe este item no mega-menu e filtros públicos.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={newEntityActive}
              onClick={() => setNewEntityActive((v) => !v)}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors',
                newEntityActive
                  ? 'bg-[#9b111e] border-red-400'
                  : 'bg-zinc-950 border-zinc-700'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block h-4.5 w-4.5 rounded-full transition-transform mt-0.5',
                  newEntityActive ? 'translate-x-5.5 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
            <div>
              <p className="font-semibold text-red-300 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5" />
                <span>Destaque na Home (isFeatured)</span>
              </p>
              <p className="text-[11px] text-zinc-500">
                Exibir este item no grid de destaques da página inicial da loja
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewEntityFeatured((v) => !v)}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors',
                newEntityFeatured
                  ? 'bg-[#9b111e] border-red-400'
                  : 'bg-zinc-800 border-zinc-700'
              )}
            >
              <span
                className={cn(
                  'pointer-events-none inline-block h-4.5 w-4.5 rounded-full transition-transform mt-0.5',
                  newEntityFeatured ? 'translate-x-5.5 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'
                )}
              />
            </button>
          </div>

          {/* Atributos Paramétricos iniciais (para Categoria) */}
          {createModal === 'category' && (
            <div className="space-y-3 pt-2 border-t border-zinc-800">
              <p className="font-bold text-red-400 uppercase tracking-wider text-[11px]">
                Atributos Paramétricos Iniciais ({newCatTemplates.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={draftAttrName}
                  onChange={(e) => setDraftAttrName(e.target.value)}
                  placeholder="Ex: Tensão de Operação"
                  className="sm:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={draftAttrUnit}
                  onChange={(e) => setDraftAttrUnit(e.target.value)}
                  placeholder="Unidade (V, mm)"
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 font-mono text-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-[11px] text-zinc-300">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftAttrFilterable}
                      onChange={(e) => setDraftAttrFilterable(e.target.checked)}
                      className="accent-red-600"
                    />
                    Filtro facetado
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftAttrTable}
                      onChange={(e) => setDraftAttrTable(e.target.checked)}
                      className="accent-red-600"
                    />
                    Tabela paramétrica
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleAddDraftTemplate}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-red-300 font-bold cursor-pointer"
                >
                  + Adicionar Atributo
                </button>
              </div>

              {newCatTemplates.length > 0 && (
                <div className="space-y-1.5">
                  {newCatTemplates.map((tpl, idx) => (
                    <div
                      key={`${tpl.code}-${idx}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-900/70 border border-zinc-800"
                    >
                      <span className="text-zinc-200 font-semibold">
                        {tpl.name}{' '}
                        {tpl.unit && (
                          <span className="text-red-400 font-mono">({tpl.unit})</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setNewCatTemplates((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </SideDrawer>

      {deleteGuardTarget && (
        <EntityDeleteGuardModal
          open={Boolean(deleteGuardTarget)}
          onClose={() => setDeleteGuardTarget(null)}
          entityKind={
            deleteGuardTarget.kind === 'department' ? 'departamento' : 'categoria'
          }
          entityName={deleteGuardTarget.node.name}
          isCurrentlyActive={deleteGuardTarget.node.isActive}
          targetOptions={
            deleteGuardTarget.kind === 'department'
              ? departments
                  .filter((d) => d.id !== deleteGuardTarget.node.id && d.isActive)
                  .map((d) => ({
                    value: d.id,
                    label: d.name,
                    description: `${d.code} • ${d.sectionType}`,
                  }))
              : categories
                  .filter((c) => c.id !== deleteGuardTarget.node.id && c.isActive)
                  .map((c) => ({
                    value: c.id,
                    label: c.name,
                    description: `${c.departmentName} • ${c.code}`,
                  }))
          }
          onCheckUsage={() =>
            deleteGuardTarget.kind === 'department'
              ? checkDepartmentUsage(deleteGuardTarget.node.id)
              : checkCategoryUsage(deleteGuardTarget.node.id)
          }
          onDeactivate={async () => {
            if (deleteGuardTarget.kind === 'department') {
              await deactivateDepartment(deleteGuardTarget.node.id);
              updateSelectedDepartment({ isActive: false });
            } else {
              await deactivateCategory(deleteGuardTarget.node.id);
              updateSelectedCategory({ isActive: false });
            }
          }}
          onMigrateAndDelete={async (targetId) => {
            if (deleteGuardTarget.kind === 'department') {
              const target = targetId
                ? departments.find((d) => d.id === targetId) ?? null
                : null;
              await migrateAndDeleteDepartment(
                {
                  id: deleteGuardTarget.node.id,
                  name: deleteGuardTarget.node.name,
                },
                target ? { id: target.id, name: target.name } : null
              );
              setSelectedNode(null);
            } else {
              const target = targetId
                ? categories.find((c) => c.id === targetId) ?? null
                : null;
              await migrateAndDeleteCategory(
                {
                  id: deleteGuardTarget.node.id,
                  departmentId: deleteGuardTarget.node.departmentId,
                },
                target
                  ? {
                      id: target.id,
                      name: target.name,
                      departmentId: target.departmentId,
                      departmentName: target.departmentName,
                    }
                  : null
              );
              setSelectedNode(null);
            }
          }}
        />
      )}
    </AdminShell>
  );
}
