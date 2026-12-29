import { pageMetadata } from "@/lib/seo/site";

// Page metadata for DealerYard's versions of the shared pages.
export const DY_METADATA = {
  home: pageMetadata({
    title: "DealerYard: Used cars from checked UK dealers",
    description:
      "Used cars from checked UK dealers. Dealers list their whole forecourt free during launch: no card, no contract.",
    path: "/",
    absoluteTitle: true,
  }),
  howItWorks: pageMetadata({
    title: "For dealers: list your whole forecourt free",
    description:
      "List your stock on DealerYard free during launch. Add cars by registration or CSV, and get scam-screened buyer enquiries.",
    path: "/how-it-works",
  }),
  pricing: pageMetadata({
    title: "Pricing: free to list during launch",
    description: "DealerYard is free for dealers during launch: no listing fee, no per-car fee, no card and no contract.",
    path: "/pricing",
  }),
  checkedDealers: pageMetadata({
    title: "What “checked dealer” means",
    description: "Every seller on DealerYard is a business we've checked. Here's exactly what that covers, and what it doesn't.",
    path: "/checked-dealers",
  }),
  about: pageMetadata({
    title: "About DealerYard",
    description: "DealerYard is a UK used car marketplace for checked dealers only, run by OwnerCars Limited.",
    path: "/about",
    absoluteTitle: true,
  }),
  contact: pageMetadata({
    title: "Contact DealerYard",
    description: "Questions about listing your stock, buying a car or your account? Email contact@dealeryard.co.uk.",
    path: "/contact",
    absoluteTitle: true,
  }),
  terms: pageMetadata({
    title: "Terms of Service",
    description: "The terms for using DealerYard, the UK dealer car marketplace run by OwnerCars Limited.",
    path: "/terms",
  }),
  privacy: pageMetadata({
    title: "Privacy Policy",
    description: "How DealerYard, run by OwnerCars Limited, collects, uses and protects personal data.",
    path: "/privacy",
  }),
};
