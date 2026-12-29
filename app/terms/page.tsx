import { readFileSync } from "fs";
import { join } from "path";
import { marked } from "marked";
import { pageMetadata } from "@/lib/seo/site";
import { SITE_ID } from "@/lib/site/config";
import { DY_METADATA } from "@/app/_dealeryard/metadata";

const ownerCarsMetadata = pageMetadata({
  title: "Terms of Service",
  description: "The terms for using OwnerCars, the UK private-seller car marketplace run by OwnerCars Limited.",
  path: "/terms",
});

export const metadata = SITE_ID === "dealeryard" ? DY_METADATA.terms : ownerCarsMetadata;

export default function TermsPage() {
  const markdown = readFileSync(
    join(process.cwd(), "content", SITE_ID === "dealeryard" ? "DealerYard_terms_of_service.md" : "OwnerCars_terms_of_service.md"),
    "utf-8"
  );
  const html = marked.parse(markdown) as string;

  return (
    <main>
      <section
        className="legal-page"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </main>
  );
}
