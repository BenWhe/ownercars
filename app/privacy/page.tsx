import { readFileSync } from "fs";
import { join } from "path";
import { marked } from "marked";
import { pageMetadata } from "@/lib/seo/site";
import { SITE_ID } from "@/lib/site/config";
import { DY_METADATA } from "@/app/_dealeryard/metadata";

const ownerCarsMetadata = pageMetadata({
  title: "Privacy Policy",
  description: "How OwnerCars Limited collects, uses and protects your personal data.",
  path: "/privacy",
});

export const metadata = SITE_ID === "dealeryard" ? DY_METADATA.privacy : ownerCarsMetadata;

export default function PrivacyPage() {
  const markdown = readFileSync(
    join(process.cwd(), "content", SITE_ID === "dealeryard" ? "DealerYard_privacy_policy.md" : "OwnerCars_privacy_policy.md"),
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
