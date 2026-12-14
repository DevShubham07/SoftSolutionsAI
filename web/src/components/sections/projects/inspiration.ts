import type { IndustryId } from "../voyage/data";

/** Award-level sites by other studios that we study for motion ideas. Not our work: always shown as "Inspiration". */
export type Reference = {
  name: string;
  url: string;
  studio: string;
  award: string;
  note: string;
  /** Homepage capture or the site share image, in /public/inspiration. Missing when the site blocks capture. */
  image?: string;
};

export const INSPIRATION: Record<IndustryId, Reference[]> = {
  restaurant: [
    {
      name: "Delta Cafés",
      image: "/inspiration/delta-cafes.jpg",
      url: "https://deltacafes.com/en",
      studio: "Bürocratik",
      award: "Awwwards SOTD",
      note: "Scroll chapters, zooming header video",
    },
    {
      name: "Tòpas",
      image: "/inspiration/topas.jpg",
      url: "https://bar-topas.ch/",
      studio: "e-Medias Group",
      award: "Honorable Mention",
      note: "3D pincho builds itself as you scroll",
    },
    {
      name: "Hungry Tiger",
      image: "/inspiration/hungry-tiger.jpg",
      url: "https://www.eathungrytiger.com/",
      studio: "Artemii Lebedev",
      award: "Awwwards SOTD",
      note: "Fullscreen hero, animated ingredient modals",
    },
    {
      name: "Crav Burgers",
      image: "/inspiration/crav-burgers.jpg",
      url: "https://www.cravburgers.shop/",
      studio: "Anyflow",
      award: "Awwwards SOTD",
      note: "Kitchen loader, ingredient stack",
    },
  ],
  school: [
    {
      name: "Why Zero",
      image: "/inspiration/why-zero.jpg",
      url: "https://why.zero.university/",
      studio: "Zero",
      award: "Site of the Month",
      note: "Hold-to-proceed gate, shader hover",
    },
    {
      name: "AVA SRG",
      image: "/inspiration/ava-srg.jpg",
      url: "https://srg.ava-digital.site/en",
      studio: "AVA-digital",
      award: "Awwwards SOTD",
      note: "WebGL hero, cohort-filtered archive",
    },
    {
      name: "Elisava",
      image: "/inspiration/elisava.jpg",
      url: "https://www.elisava.net/en",
      studio: "Metódica",
      award: "Awwwards SOTD",
      note: "Draggable carousel, filterable grid",
    },
    {
      name: "Papumba",
      image: "/inspiration/papumba.jpg",
      url: "https://www.papumba.com/",
      studio: "Tomas Vera",
      award: "Honorable Mention",
      note: "Opposing marquees, floating characters",
    },
  ],
  b2b: [
    {
      name: "Cartier 365",
      image: "/inspiration/cartier-365.jpg",
      url: "https://365ayearof.cartier.com/en/",
      studio: "14islands",
      award: "Awwwards SOTD",
      note: "WebGL distortion, mirror scroll",
    },
    {
      name: "Polène",
      image: "/inspiration/polene.jpg",
      url: "https://www.polene-paris.com/",
      studio: "Spring/Summer",
      award: "Honorable Mention",
      note: "Quiet black-and-white storefront",
    },
    {
      name: "Gielly Green",
      image: "/inspiration/gielly-green.jpg",
      url: "https://giellygreen.co.uk/",
      studio: "Lovelace Studio",
      award: "Honorable Mention",
      note: "Editorial rhythm, fullscreen media",
    },
    {
      name: "Shopify Editions",
      image: "/inspiration/shopify-editions.jpg",
      url: "https://www.shopify.com/editions/summer2024",
      studio: "Shopify Design",
      award: "SOTD · Webby",
      note: "75+ interactive graphics",
    },
  ],
  custom: [
    {
      name: "Moto Finance",
      image: "/inspiration/moto-finance.jpg",
      url: "https://www.moto-card.com/",
      studio: "Properly Studio",
      award: "Awwwards SOTD",
      note: "3D card hero, pinned transitions",
    },
    {
      name: "Cerebrium",
      image: "/inspiration/cerebrium.jpg",
      url: "https://cerebrium.ai/",
      studio: "KOKI-KIKO",
      award: "Awwwards SOTD",
      note: "WebGL intro, live terminal tiles",
    },
    {
      name: "Heron AI",
      url: "https://heronaiapp.com/",
      studio: "Bearplus",
      award: "Awwwards SOTD",
      note: "Canvas hero, scroll storytelling",
    },
    {
      name: "Stripe",
      image: "/inspiration/stripe.jpg",
      url: "https://stripe.com/",
      studio: "In-house",
      award: "Industry benchmark",
      note: "Mesh gradient, WebGL globe",
    },
  ],
  builders: [
    {
      name: "Hubtown",
      image: "/inspiration/hubtown.jpg",
      url: "https://hubtown.co.in/",
      studio: "Unseen Studio",
      award: "Awwwards SOTD",
      note: "0–100 loader, Mumbai project map",
    },
    {
      name: "ERA",
      image: "/inspiration/era.png",
      url: "https://era.estate/",
      studio: "Vide Infra",
      award: "Awwwards SOTD",
      note: "3D area map, apartment selector",
    },
    {
      name: "Silver Pinewood",
      image: "/inspiration/silver-pinewood.jpg",
      url: "https://silver-pinewood.com/",
      studio: "Vide Infra",
      award: "Awwwards SOTD",
      note: "Interactive WebGL lobby sculpture",
    },
    {
      name: "bbf",
      image: "/inspiration/bbf.jpg",
      url: "https://bbf.com/",
      studio: "Immersive Garden",
      award: "Nominee",
      note: "Filterable grid, page transitions",
    },
  ],
};
