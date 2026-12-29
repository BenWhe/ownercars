import { noindexMetadata } from "@/lib/seo/site";
import { BRAND } from "@/lib/site/brand";

// Utility page: give it its own title and keep it out of search results.
export const metadata = noindexMetadata(BRAND.signupTitle);

export default function CreateAccountLayout({ children }: { children: React.ReactNode }) {
  return children;
}
