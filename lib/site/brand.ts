// Per-site branding: wording, navigation and legal details that differ
// between OwnerCars and DealerYard. Colours live in app/globals.css
// (html[data-site="…"]); icons in assets/brand/<site>/.
//
// The OwnerCars values reproduce exactly what was hard-coded before, so the
// OwnerCars site is unchanged.

import { LAUNCH_FREE_LISTING } from "@/lib/payments/config";
import { BUYER_ACCOUNTS_OPEN, DEALER_STOCK_OPEN } from "@/lib/dealers/rules";
import { SITE_ID, type SiteId } from "@/lib/site/config";

export type NavLink = { href: string; label: string };
export type MenuColumn = { label: string; links: NavLink[] };

export type Brand = {
  /** Wordmark before the ".co.uk" suffix. */
  wordmark: string;
  tagline: string;
  /** Default <title> and description for pages that don't set their own. */
  defaultTitle: string;
  defaultDescription: string;
  /** Header links shown beside the call to action. */
  headerLinks: NavLink[];
  cta: NavLink;
  /** Replaces `cta` in the header once signed in, if set. */
  ctaSignedIn?: NavLink;
  menuColumns: MenuColumn[];
  footerColumns: { heading: string; links: NavLink[] }[];
  copyright: string;
  /** False keeps the whole site out of search engines (robots + meta). */
  indexable: boolean;
  /** Where signed-in sellers land, and the menu's "Dashboard" link. */
  accountHome: string;
  /**
   * Menu label for the sign-up link when signed out. Null when the main
   * button already goes there, so the menu doesn't say it twice.
   */
  signupLabel: string | null;
  /** Browser tab title of the sign-up page. */
  signupTitle: string;
  /** Sign-in page wording. */
  login: { heading: string; sub: string; newHere: string; createLabel: string; /** DealerYard: a second sign-up, for buyers. */ buyerLabel?: string };
};

// The operating company is the same for both sites.
export const COMPANY = {
  name: "OwnerCars Limited",
  number: "17257243",
  office: "128 City Road, London, EC1V 2NX",
  legalLine:
    "OwnerCars Limited · Registered in England and Wales · Company no. 17257243 · Registered office: 128 City Road, London, EC1V 2NX",
};

const OWNERCARS_TITLE = LAUNCH_FREE_LISTING
  ? "OwnerCars: Sell your car privately, free during launch"
  : "OwnerCars: Sell your car privately";
const OWNERCARS_DESCRIPTION = LAUNCH_FREE_LISTING
  ? "Sell your car privately on OwnerCars. Free to list during launch. Buyers message you on-site, so your phone number, email and address are never shown."
  : "Sell your car privately and keep your details private. Buyers message you through OwnerCars — your phone number, email and address are never shown. Advertise until sold from £9.99.";

/**
 * DealerYard's homepage has stages, because it can't lead with cars it doesn't
 * have. Move to "early" by hand once there are enough real cars, from enough
 * dealers and places, to be worth a buyer's visit.
 *
 *   recruiting  speaks to dealers: register now, list free during launch
 *   early       speaks to buyers first and dealers second, with live cars
 *
 *               and a search box, and "Browse cars" in the menus
 *
 * /browse works in every stage; recruiting just doesn't point buyers at it.
 * Live cars are shown whenever there are any, whatever the stage.
 */
export type DealerYardStage = "recruiting" | "early";
export const DEALERYARD_STAGE = "recruiting" as DealerYardStage;

// Browser tab and link previews, so they follow the stage too.
export const DEALERYARD_TITLE =
  DEALERYARD_STAGE === "recruiting"
    ? "DealerYard: your whole forecourt, online for £0"
    : "DealerYard: used cars from checked UK dealers";
export const DEALERYARD_DESCRIPTION =
  DEALERYARD_STAGE === "recruiting"
    ? "A new marketplace for checked UK car dealers only. Register your dealership and list free during launch: no card, no contract."
    : "Used cars from checked UK dealers. Dealers list their whole forecourt free during launch: no card, no contract.";

/** In DealerYard's menus once the homepage speaks to buyers. */
const BROWSE_LINK = DEALERYARD_STAGE === "early" ? [{ href: "/browse", label: "Browse cars" }] : [];

/** What DealerYard asks dealers to do. */
export const DEALER_CTA = {
  href: "/create-account",
  label: DEALER_STOCK_OPEN ? "List your stock free" : "Register your dealership",
};

const BRANDS: Record<SiteId, Brand> = {
  ownercars: {
    wordmark: "OwnerCars",
    tagline: "Free to list. Private by design.",
    defaultTitle: OWNERCARS_TITLE,
    defaultDescription: OWNERCARS_DESCRIPTION,
    headerLinks: [
      { href: "/browse", label: "Buy a car" },
      { href: "/car-selling-scams", label: "Scam advice" },
      { href: "/how-it-works", label: "How it works" },
    ],
    cta: { href: "/create-advert", label: LAUNCH_FREE_LISTING ? "Sell your car free" : "Sell your car" },
    menuColumns: [
      {
        label: "OwnerCars",
        links: [
          { href: "/browse", label: "Buy a car" },
          { href: "/create-advert", label: "Sell your car" },
          { href: "/car-selling-scams", label: "Scam advice" },
          { href: "/how-it-works", label: "How it works" },
          { href: "/pricing", label: "Pricing" },
        ],
      },
      {
        label: "Protection",
        links: [
          { href: "/seller-protection", label: "Seller protection" },
          { href: "/safety-advice", label: "Safety advice" },
          { href: "/contact", label: "Contact" },
        ],
      },
    ],
    footerColumns: [
      { heading: "Buy", links: [{ href: "/browse", label: "Browse cars" }] },
      {
        heading: "Sell",
        links: [
          { href: "/create-advert", label: "Sell your car" },
          { href: "/pricing", label: "Pricing" },
          { href: "/seller-guide", label: "Seller guide" },
          { href: "/seller-protection", label: "Seller protection" },
        ],
      },
      {
        heading: "Help",
        links: [
          { href: "/car-selling-scams", label: "Car selling scams" },
          { href: "/safety-advice", label: "Safety advice" },
          { href: "/how-it-works", label: "How it works" },
          { href: "/contact", label: "Contact" },
        ],
      },
      {
        heading: "Company",
        links: [
          { href: "/about", label: "About" },
          { href: "/terms", label: "Terms" },
          { href: "/privacy", label: "Privacy" },
        ],
      },
    ],
    copyright: "© OwnerCars.co.uk",
    indexable: true,
    accountHome: "/dashboard",
    signupLabel: "Create account",
    signupTitle: "Create an account",
    login: {
      heading: "Sign in to manage your advert",
      sub: "OwnerCars protects sellers by keeping contact details hidden and allowing only verified buyers to message through the platform.",
      newHere: "New to OwnerCars?",
      createLabel: "Create your account",
    },
  },

  dealeryard: {
    wordmark: "DealerYard",
    tagline: "Checked dealers only. Free to list.",
    defaultTitle: DEALERYARD_TITLE,
    defaultDescription: DEALERYARD_DESCRIPTION,
    headerLinks: [
      ...BROWSE_LINK,
      { href: "/how-it-works", label: "For dealers" },
      { href: "/checked-dealers", label: "Checked dealers" },
      { href: "/pricing", label: "Pricing" },
    ],
    cta: DEALER_CTA,
    ctaSignedIn: DEALER_STOCK_OPEN
      ? { href: "/stock", label: "Your stock" }
      : { href: "/dealer", label: "Your dealer account" },
    menuColumns: [
      {
        label: "DealerYard",
        links: [
          ...BROWSE_LINK,
          { href: "/how-it-works", label: "How it works for dealers" },
          { href: "/pricing", label: "Pricing" },
          { href: "/checked-dealers", label: "What “checked” means" },
          { href: "/about", label: "About" },
        ],
      },
      {
        label: "Help",
        links: [{ href: "/contact", label: "Contact" }],
      },
    ],
    footerColumns: [
      {
        heading: "Dealers",
        links: [
          { href: "/create-account", label: "Register your dealership" },
          { href: "/how-it-works", label: "How it works" },
          { href: "/pricing", label: "Pricing" },
        ],
      },
      {
        heading: "Buyers",
        links: [
          ...BROWSE_LINK,
          ...(BUYER_ACCOUNTS_OPEN ? [{ href: "/create-buyer-account", label: "Create a buyer account" }] : []),
          { href: "/checked-dealers", label: "What “checked” means" },
        ],
      },
      {
        heading: "Company",
        links: [
          { href: "/about", label: "About" },
          { href: "/contact", label: "Contact" },
          { href: "/terms", label: "Terms" },
          { href: "/privacy", label: "Privacy" },
        ],
      },
    ],
    copyright: "© DealerYard.co.uk · DealerYard is run by OwnerCars Limited",
    // Flip to true at launch (DY-07), once business terms are reviewed.
    indexable: false,
    accountHome: "/dealer",
    signupLabel: null,
    signupTitle: "Register your dealership",
    login: {
      heading: "Sign in",
      sub: "For dealers and buyers. An OwnerCars account works here too.",
      buyerLabel: BUYER_ACCOUNTS_OPEN ? "Create a buyer account" : undefined,
      newHere: "New to DealerYard?",
      createLabel: "Register your dealership",
    },
  },
};

export const BRAND: Brand = BRANDS[SITE_ID];

/**
 * Routes that belong to one site only. The other site's proxy sends visitors
 * to its homepage, so OwnerCars' "private sellers only" pages never appear on
 * DealerYard and vice versa.
 */
export const SITE_ONLY_ROUTES: Record<SiteId, string[]> = {
  ownercars: [
    "/create-advert",
    "/edit-advert",
    "/publish-advert",
    "/seller-guide",
    "/seller-protection",
    "/car-selling-scams",
    "/safety-advice",
    "/payment-success",
    "/payment-cancelled",
  ],
  dealeryard: ["/checked-dealers", "/create-buyer-account", "/dealer", "/dealers", "/stock"],
};

/**
 * Pages that move on one site. DealerYard's dealer home is /dealer; the
 * private-seller dashboard isn't used there.
 */
export const SITE_REDIRECTS: Record<SiteId, Record<string, string>> = {
  ownercars: {},
  dealeryard: { "/dashboard": "/dealer" },
};

export function isOtherSitesRoute(pathname: string, site: SiteId = SITE_ID): boolean {
  const other: SiteId = site === "ownercars" ? "dealeryard" : "ownercars";
  return SITE_ONLY_ROUTES[other].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
