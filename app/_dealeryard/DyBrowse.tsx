import Link from "next/link";
import { browseCars, type CarCard } from "@/lib/stock/browse";
import { ANY_CAR, readSearch, searchHref } from "@/lib/stock/search";
import { PageHeader, RegisterButton } from "./DyParts";
import DySearch from "./DySearch";

export async function DyBrowse({ params }: { params: Record<string, string | string[] | undefined> }) {
  const { search, page } = readSearch(params);
  // Sent here when the car a new buyer wrote about has gone (lib/buyers/signupMessage.ts).
  const gone = params.car === "gone" && (
    <p className="dy-confirmed mk-container" role="status">
      Your email is confirmed, but that car is no longer for sale, so we haven&apos;t sent your message.
    </p>
  );
  const found = await browseCars(search, page);

  if (!found) {
    return (
      <main>
        <PageHeader title="Used cars from checked dealers" />
        <div className="mk-container dy-browse-none" role="alert">
          <h2>We can&apos;t load the cars right now</h2>
          <p>Please refresh the page in a minute.</p>
        </div>
      </main>
    );
  }

  if (!found.live) {
    return (
      <main>
        <PageHeader title="Used cars from checked dealers" />
        {gone}
        <div className="mk-container dy-browse-none">
          <h2>The first cars are on their way</h2>
          <p>DealerYard is new, and we check every dealer before their cars go live. Please look again soon.</p>
          <p>Are you a dealer? Listing is free during launch.</p>
          <RegisterButton />
        </div>
      </main>
    );
  }

  const { cars, total, pages } = found;
  const summary = total === 0 ? "No cars match" : `${total.toLocaleString("en-GB")} ${total === 1 ? "car" : "cars"}`;

  return (
    <main>
      {gone}
      <DySearch
        search={search}
        makes={found.makes}
        models={found.models}
        thisYear={new Date().getFullYear()}
        summary={pages > 1 ? `${summary}, page ${found.page} of ${pages}` : summary}
        postcodeProblem={found.postcodeProblem}
      >
        {total === 0 ? (
          <div className="dy-browse-none">
            <h2>Nothing matches all of that</h2>
            <p>Try removing a filter or using fewer words.</p>
            <Link className="mk-btn mk-btn-primary" href={searchHref({ ...ANY_CAR, postcode: search.postcode })}>See all cars</Link>
          </div>
        ) : (
          <ul className="dy-results-grid">
            {cars.map((car, i) => <Card key={car.id} car={car} early={i < 3} />)}
          </ul>
        )}
        {pages > 1 && (
          <nav className="dy-pages" aria-label="Pages of results">
            {found.page > 1 && <Link className="mk-btn mk-btn-secondary" href={searchHref(search, found.page - 1)}>Previous</Link>}
            {found.page < pages && <Link className="mk-btn mk-btn-secondary" href={searchHref(search, found.page + 1)}>Next</Link>}
          </nav>
        )}
      </DySearch>
    </main>
  );
}

function Card({ car, early }: { car: CarCard; early: boolean }) {
  const away = car.miles === null ? null : car.miles < 1 ? "under a mile away" : `${car.miles} ${car.miles === 1 ? "mile" : "miles"} away`;
  return (
    <li>
      <Link className="mk-card" href={`/advert/${car.id}`}>
        <div className="mk-card-photo">
          {car.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- advert photos, as on OwnerCars
            <img src={car.photo} alt="" loading={early ? "eager" : "lazy"} />
          ) : (
            <p className="dy-no-photo">No photo yet</p>
          )}
        </div>
        <div className="mk-card-body">
          <h2 className="mk-card-title">{car.title}</h2>
          <p className="mk-card-price">£{Number(car.price ?? 0).toLocaleString("en-GB")}</p>
          <ul className="mk-chips">{car.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="mk-card-loc">
            <strong>{car.dealer}</strong>
            <span>{[car.town, away].filter(Boolean).join(", ")}</span>
          </p>
        </div>
      </Link>
    </li>
  );
}
