import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  increment,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { COLLECTIONS } from './collections';

export interface EntityUsageReport {
  productCount: number;
  pipelineCount: number;
  childCategoryCount: number;
  brandCount: number;
  totalAffected: number;
  productIds: string[];
  pipelineIds: string[];
  childCategoryIds: string[];
  brandIds: string[];
}

export interface TargetBrandOption {
  id: string;
  name: string;
}

export interface TargetCategoryOption {
  id: string;
  name: string;
  departmentId: string;
  departmentName: string;
}

export interface TargetDepartmentOption {
  id: string;
  name: string;
}

type BatchOp = (batch: ReturnType<typeof writeBatch>) => void;

async function commitInChunks(ops: BatchOp[]): Promise<void> {
  const CHUNK_SIZE = 420;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    chunk.forEach((fn) => fn(batch));
    await batch.commit();
  }
}

/* ==================== MARCAS ==================== */

export async function checkBrandUsage(brand: {
  id: string;
  name: string;
}): Promise<EntityUsageReport> {
  const [prodByIdSnap, prodByNameSnap, pipeByIdSnap, pipeByNameSnap] =
    await Promise.all([
      getDocs(
        query(collection(db, COLLECTIONS.PRODUCTS), where('manufacturerId', '==', brand.id))
      ),
      getDocs(
        query(collection(db, COLLECTIONS.PRODUCTS), where('manufacturerName', '==', brand.name))
      ),
      getDocs(
        query(collection(db, 'import_pipeline'), where('manufacturerId', '==', brand.id))
      ),
      getDocs(
        query(collection(db, 'import_pipeline'), where('manufacturer', '==', brand.name))
      ),
    ]);

  const productIds = Array.from(
    new Set([
      ...prodByIdSnap.docs.map((d) => d.id),
      ...prodByNameSnap.docs.map((d) => d.id),
    ])
  );
  const pipelineIds = Array.from(
    new Set([
      ...pipeByIdSnap.docs.map((d) => d.id),
      ...pipeByNameSnap.docs.map((d) => d.id),
    ])
  );

  return {
    productCount: productIds.length,
    pipelineCount: pipelineIds.length,
    childCategoryCount: 0,
    brandCount: 0,
    totalAffected: productIds.length + pipelineIds.length,
    productIds,
    pipelineIds,
    childCategoryIds: [],
    brandIds: [],
  };
}

export async function deactivateBrand(brandId: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.BRANDS, brandId), {
    isActive: false,
    updatedAtMs: Date.now(),
  });
}

export async function migrateAndDeleteBrand(
  sourceBrand: { id: string; name: string },
  targetBrand: TargetBrandOption | null
): Promise<void> {
  const usage = await checkBrandUsage(sourceBrand);
  if (usage.totalAffected > 0 && !targetBrand) {
    throw new Error(
      'Selecione uma marca de destino para migrar os produtos vinculados antes de excluir.'
    );
  }

  const ops: BatchOp[] = [];
  const now = Date.now();

  if (targetBrand) {
    usage.productIds.forEach((pid) => {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.PRODUCTS, pid), {
          manufacturerId: targetBrand.id,
          manufacturerName: targetBrand.name,
          manufacturer: targetBrand.name,
          updatedAtMs: now,
        })
      );
    });
    usage.pipelineIds.forEach((pipeId) => {
      ops.push((b) =>
        b.update(doc(db, 'import_pipeline', pipeId), {
          manufacturerId: targetBrand.id,
          manufacturer: targetBrand.name,
        })
      );
    });
  }

  ops.push((b) => b.delete(doc(db, COLLECTIONS.BRANDS, sourceBrand.id)));
  await commitInChunks(ops);
}

/* ==================== CATEGORIAS ==================== */

export async function checkCategoryUsage(
  categoryId: string
): Promise<EntityUsageReport> {
  const [prodSnap, pipeSnap, brandsSnap] = await Promise.all([
    getDocs(
      query(collection(db, COLLECTIONS.PRODUCTS), where('categoryId', '==', categoryId))
    ),
    getDocs(
      query(collection(db, 'import_pipeline'), where('categoryId', '==', categoryId))
    ),
    getDocs(
      query(
        collection(db, COLLECTIONS.BRANDS),
        where('categoryIds', 'array-contains', categoryId)
      )
    ),
  ]);

  const productIds = prodSnap.docs.map((d) => d.id);
  const pipelineIds = pipeSnap.docs.map((d) => d.id);
  const brandIds = brandsSnap.docs.map((d) => d.id);

  return {
    productCount: productIds.length,
    pipelineCount: pipelineIds.length,
    childCategoryCount: 0,
    brandCount: brandIds.length,
    totalAffected: productIds.length + pipelineIds.length + brandIds.length,
    productIds,
    pipelineIds,
    childCategoryIds: [],
    brandIds,
  };
}

export async function deactivateCategory(categoryId: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.CATEGORIES, categoryId), {
    isActive: false,
  });
}

export async function migrateAndDeleteCategory(
  sourceCategory: { id: string; departmentId: string },
  targetCategory: TargetCategoryOption | null
): Promise<void> {
  const usage = await checkCategoryUsage(sourceCategory.id);
  if ((usage.productCount > 0 || usage.pipelineCount > 0) && !targetCategory) {
    throw new Error(
      'Selecione uma categoria de destino para migrar os produtos antes de excluir.'
    );
  }

  const ops: BatchOp[] = [];

  if (targetCategory) {
    usage.productIds.forEach((pid) => {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.PRODUCTS, pid), {
          categoryId: targetCategory.id,
          categoryName: targetCategory.name,
          departmentId: targetCategory.departmentId,
          departmentName: targetCategory.departmentName,
        })
      );
    });
    usage.pipelineIds.forEach((pipeId) => {
      ops.push((b) =>
        b.update(doc(db, 'import_pipeline', pipeId), {
          categoryId: targetCategory.id,
          categoryName: targetCategory.name,
          departmentId: targetCategory.departmentId,
          departmentName: targetCategory.departmentName,
        })
      );
    });
  }

  // Remove ID fantasma de brands.categoryIds (e adiciona destino se migrando)
  usage.brandIds.forEach((bid) => {
    ops.push((b) =>
      b.update(doc(db, COLLECTIONS.BRANDS, bid), {
        categoryIds: arrayRemove(sourceCategory.id),
      })
    );
    if (targetCategory) {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.BRANDS, bid), {
          categoryIds: arrayUnion(targetCategory.id),
          departmentIds: arrayUnion(targetCategory.departmentId),
          departmentNames: arrayUnion(targetCategory.departmentName),
        })
      );
    }
  });

  if (sourceCategory.departmentId) {
    ops.push((b) =>
      b.update(doc(db, COLLECTIONS.CATEGORIES, sourceCategory.departmentId), {
        categoryCount: increment(-1),
      })
    );
  }

  ops.push((b) => b.delete(doc(db, COLLECTIONS.CATEGORIES, sourceCategory.id)));
  await commitInChunks(ops);
}

/* ==================== DEPARTAMENTOS ==================== */

export async function checkDepartmentUsage(
  departmentId: string
): Promise<EntityUsageReport> {
  const [catSnap, prodSnap, pipeSnap, brandsSnap] = await Promise.all([
    getDocs(
      query(collection(db, COLLECTIONS.CATEGORIES), where('departmentId', '==', departmentId))
    ),
    getDocs(
      query(collection(db, COLLECTIONS.PRODUCTS), where('departmentId', '==', departmentId))
    ),
    getDocs(
      query(collection(db, 'import_pipeline'), where('departmentId', '==', departmentId))
    ),
    getDocs(
      query(
        collection(db, COLLECTIONS.BRANDS),
        where('departmentIds', 'array-contains', departmentId)
      )
    ),
  ]);

  const childCategoryIds = catSnap.docs
    .filter((d) => d.data().nodeType !== 'department')
    .map((d) => d.id);
  const productIds = prodSnap.docs.map((d) => d.id);
  const pipelineIds = pipeSnap.docs.map((d) => d.id);
  const brandIds = brandsSnap.docs.map((d) => d.id);

  return {
    productCount: productIds.length,
    pipelineCount: pipelineIds.length,
    childCategoryCount: childCategoryIds.length,
    brandCount: brandIds.length,
    totalAffected:
      childCategoryIds.length +
      productIds.length +
      pipelineIds.length +
      brandIds.length,
    productIds,
    pipelineIds,
    childCategoryIds,
    brandIds,
  };
}

export async function deactivateDepartment(departmentId: string): Promise<void> {
  await updateDoc(doc(db, COLLECTIONS.CATEGORIES, departmentId), {
    isActive: false,
  });
}

export async function migrateAndDeleteDepartment(
  sourceDepartment: { id: string; name: string },
  targetDepartment: TargetDepartmentOption | null
): Promise<void> {
  const usage = await checkDepartmentUsage(sourceDepartment.id);
  if (
    (usage.childCategoryCount > 0 ||
      usage.productCount > 0 ||
      usage.pipelineCount > 0) &&
    !targetDepartment
  ) {
    throw new Error(
      'Selecione um departamento de destino para migrar categorias e produtos vinculados.'
    );
  }

  const ops: BatchOp[] = [];

  if (targetDepartment) {
    usage.childCategoryIds.forEach((cid) => {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.CATEGORIES, cid), {
          departmentId: targetDepartment.id,
          departmentName: targetDepartment.name,
        })
      );
    });
    usage.productIds.forEach((pid) => {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.PRODUCTS, pid), {
          departmentId: targetDepartment.id,
          departmentName: targetDepartment.name,
        })
      );
    });
    usage.pipelineIds.forEach((pipeId) => {
      ops.push((b) =>
        b.update(doc(db, 'import_pipeline', pipeId), {
          departmentId: targetDepartment.id,
          departmentName: targetDepartment.name,
        })
      );
    });
    if (usage.childCategoryCount > 0) {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.CATEGORIES, targetDepartment.id), {
          categoryCount: increment(usage.childCategoryCount),
        })
      );
    }
  }

  // Limpa referências de departamento em brands (e vincula o destino se migrando)
  usage.brandIds.forEach((bid) => {
    ops.push((b) =>
      b.update(doc(db, COLLECTIONS.BRANDS, bid), {
        departmentIds: arrayRemove(sourceDepartment.id),
        departmentNames: arrayRemove(sourceDepartment.name),
      })
    );
    if (targetDepartment) {
      ops.push((b) =>
        b.update(doc(db, COLLECTIONS.BRANDS, bid), {
          departmentIds: arrayUnion(targetDepartment.id),
          departmentNames: arrayUnion(targetDepartment.name),
        })
      );
    }
  });

  ops.push((b) => b.delete(doc(db, COLLECTIONS.CATEGORIES, sourceDepartment.id)));
  await commitInChunks(ops);
}
