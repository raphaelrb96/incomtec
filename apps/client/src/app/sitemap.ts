import type { MetadataRoute } from "next";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COLLECTIONS } from "@/lib/firestore/collections";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://incomtec.com.br";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/cotacoes/nova`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // Evita chamadas ao Firestore durante build sem credenciais configuradas
  if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
    return staticRoutes;
  }

  try {
    const productsQuery = query(
      collection(db, COLLECTIONS.PRODUCTS),
      where("status", "==", "published"),
      limit(1000)
    );
    const snapshot = await getDocs(productsQuery);

    const productRoutes: MetadataRoute.Sitemap = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const slug = typeof data.slug === "string" ? data.slug : doc.id;
        if (!slug) return null;

        return {
          url: `${siteUrl}/?produto=${encodeURIComponent(slug)}`,
          lastModified: data.updatedAt ? new Date(data.updatedAt) : new Date(),
          changeFrequency: "weekly" as const,
          priority: 0.7,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    return [...staticRoutes, ...productRoutes];
  } catch {
    return staticRoutes;
  }
}
