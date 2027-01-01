import { pageMetadata } from "@/lib/seo/site";
import { DEALERYARD_DESCRIPTION, DEALERYARD_TITLE } from "@/lib/site/brand";
import { DEALER_STOCK_OPEN } from "@/lib/dealers/rules";

// Page metadata for DealerYard's versions of the shared pages.
export const DY_METADATA = {
  home: pageMetadata({
    title: DEALERYARD_TITLE,
    description: DEALERYARD_DESCRIPTION,
    path: "/",
    absoluteTitle: true,
  }),
  // Every search points search engines at /browse itself, as on OwnerCars.
  browse: pageMetadata({
    title: "Used cars for sale from checked dealers",
    description: "Search used cars from UK dealers we've checked. Every advert shows the dealer's name, address and phone number.",
    path: "/browse",
  }),
  howItWorks: pageMetadata({
    title: "How it works for dealers",
    description: DEALER_STOCK_OPEN
      ? "Register, get checked and list your stock free during launch. Add cars by registration, with your phone number and website on every advert."
      : "Register now, get your dealership checked, and be ready to list your stock free when listing opens.",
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
