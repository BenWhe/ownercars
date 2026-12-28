import { pageMetadata } from "@/lib/seo/site";
import { SITE_ID } from "@/lib/site/config";
import { DY_METADATA } from "@/app/_dealeryard/metadata";
import { DyContact } from "@/app/_dealeryard/DyPages";

const ownerCarsMetadata = pageMetadata({
  title: "Contact OwnerCars",
  description:
    "Questions about selling, buying, your account or safety on OwnerCars? Call 01392 949008 or email contact@ownercars.co.uk.",
  path: "/contact",
  absoluteTitle: true,
});

function OwnerCarsContactPage() {
  return (
    <main>
      <section className="dashboard-hero">
        <p className="eyebrow">Contact OwnerCars</p>
        <h1>We’re here to help</h1>
        <p>
          Contact us with questions about selling, buying, account access or
          safety on OwnerCars.
        </p>
      </section>

      <section className="contact-section">
        <div className="contact-card">
          <h2>Contact details</h2>

          <div className="contact-list">
            <p>
              <strong>Phone</strong>
              <a href="tel:01392949008">01392 949008</a>
            </p>

            <p>
              <strong>Email</strong>
              <a href="mailto:contact@ownercars.co.uk">
                contact@ownercars.co.uk
              </a>
            </p>

            <p>
              <strong>Address</strong>
              <span>
                128 City Road<br />
                London<br />
                EC1V 2NX
              </span>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

export const metadata = SITE_ID === "dealeryard" ? DY_METADATA.contact : ownerCarsMetadata;

export default function ContactPage() {
  return SITE_ID === "dealeryard" ? <DyContact /> : <OwnerCarsContactPage />;
}
