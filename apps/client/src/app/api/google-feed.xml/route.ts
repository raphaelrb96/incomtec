import { NextResponse } from "next/server";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COLLECTIONS } from "@/lib/firestore/collections";
import type { Product, ProductCondition } from "@/types/catalog";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://incomtec.com.br";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function resolveAvailability(product: Product): "in_stock" | "backorder" | "out_of_stock" {
  const stock = product.stockSummary;
  if (!stock) return "in_stock";
  if (stock.inStock || stock.totalAvailable > 0) return "in_stock";
  if (
    stock.allowBackorderPurchase ||
    stock.fulfillmentMode === "supplier_stock" ||
    stock.fulfillmentMode === "made_to_order"
  ) {
    return "backorder";
  }
  return "out_of_stock";
}

function resolveCondition(condition?: ProductCondition): "new" | "refurbished" | "used" {
  if (condition === "refurbished") return "refurbished";
  if (condition === "surplus") return "used";
  return "new";
}

function resolvePrimaryImage(product: Product): string | null {
  if (!Array.isArray(product.media) || product.media.length === 0) return null;
  const primary =
    product.media.find((m) => m.type === "image" && m.isPrimary) ||
    product.media.find((m) => m.type === "image");
  return primary?.url || null;
}

function buildItemXml(product: Product): string | null {
  const imageUrl = resolvePrimaryImage(product);
  const price = Number(product.basePrice);
  // Google Merchant exige imagem e preço > 0 (produtos quote_only sem preço ficam de fora do Shopping)
  if (!imageUrl || !Number.isFinite(price) || price <= 0) {
    return null;
  }

  const productLink = `${siteUrl}/?produto=${encodeURIComponent(
    product.slug || product.sku
  )}&utm_source=google&utm_medium=shopping_feed&utm_campaign=catalogo_b2b`;

  const title = (product.seo?.metaTitle || product.name).slice(0, 150);
  const description = (
    product.seo?.metaDescription ||
    product.shortDescription ||
    product.description ||
    product.name
  ).slice(0, 5000);

  const lines = [
    "    <item>",
    `      <g:id>${escapeXml(product.sku)}</g:id>`,
    `      <g:title>${escapeXml(title)}</g:title>`,
    `      <g:description>${escapeXml(description)}</g:description>`,
    `      <g:link>${escapeXml(productLink)}</g:link>`,
    `      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`,
    `      <g:availability>${resolveAvailability(product)}</g:availability>`,
    `      <g:price>${price.toFixed(2)} BRL</g:price>`,
    `      <g:condition>${resolveCondition(product.condition)}</g:condition>`,
    `      <g:brand>${escapeXml(product.manufacturerName || "INCOMTEC")}</g:brand>`,
    `      <g:mpn>${escapeXml(product.partNumber || product.sku)}</g:mpn>`,
  ];

  if (product.ean && /^\d{8,14}$/.test(product.ean.trim())) {
    lines.push(`      <g:gtin>${escapeXml(product.ean.trim())}</g:gtin>`);
  } else {
    lines.push("      <g:identifier_exists>true</g:identifier_exists>");
  }

  if (product.departmentName) {
    lines.push(`      <g:product_type>${escapeXml(product.departmentName)}${product.categoryName ? ` &gt; ${escapeXml(product.categoryName)}` : ""}</g:product_type>`);
    lines.push(`      <g:custom_label_0>${escapeXml(product.departmentName)}</g:custom_label_0>`);
  }

  lines.push(
    `      <g:custom_label_1>${product.requiresQuoteOnly ? "cotacao" : "compra_direta"}</g:custom_label_1>`
  );
  lines.push("    </item>");

  return lines.join("\n");
}

export async function GET() {
  let itemsXml = "";

  if (process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
    try {
      const q = query(
        collection(db, COLLECTIONS.PRODUCTS),
        where("status", "==", "published"),
        limit(2000)
      );
      const snapshot = await getDocs(q);
      const items = snapshot.docs
        .map((doc) => buildItemXml({ ...(doc.data() as Product), id: doc.id }))
        .filter((xml): xml is string => xml !== null);
      itemsXml = items.join("\n");
    } catch {
      itemsXml = "";
    }
  }

  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>INCOMTEC — Catálogo B2B Automação Industrial</title>",
    `    <link>${escapeXml(siteUrl)}</link>`,
    "    <description>Feed automático de produtos B2B da INCOMTEC para Google Merchant Center e Perfil da Empresa no Google.</description>",
    itemsXml,
    "  </channel>",
    "</rss>",
  ]
    .filter(Boolean)
    .join("\n");

  return new NextResponse(rss, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
