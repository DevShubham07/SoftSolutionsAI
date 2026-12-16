export const SITE = {
  name: "SoftSolutionsAI",
  url: "https://www.softsolutionsai.com",
  // Keeps the two phrases the old title/description rank for ("software development company in India", "AI automation agency India").
  description:
    "Software development company in India & AI automation agency India. Talk to the engineer who builds it, see a working prototype in week one, and own all of the code.",
  whatsapp:
    "https://wa.me/919258494901?text=" +
    encodeURIComponent("Hi — I'd like to talk to an engineer directly about a project."),
  phone: "tel:+919258494901",
  phoneDisplay: "+91 92584 94901",
  email: "admin.softsolutionsai@gmail.com",
  nav: [
    { label: "Work", href: "/samples" },
    { label: "Services", href: "/#services" },
    { label: "Process", href: "/#process" },
    { label: "AI", href: "/#ai" },
    { label: "FAQ", href: "/#faq" },
  ],
} as const;
