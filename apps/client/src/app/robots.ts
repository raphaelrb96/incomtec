import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://incomtec.com.br";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/cotacoes/nova", "/api/google-feed.xml"],
        disallow: [
          "/carrinho",
          "/checkout",
          "/perfil",
          "/carteira",
          "/pedidos",
          "/favoritos",
          "/entrar",
          "/cadastro",
          "/recuperar-senha",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
