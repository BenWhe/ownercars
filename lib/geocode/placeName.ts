/** The parts of a postcodes.io result that name a place. */
export type PostcodePlace = {
  country?: string | null;
  /** Built-up area: the town, city or village. England and Wales only. */
  bua?: string | null;
  parish?: string | null;
  /** Travel-to-work area: named after its main town. */
  ttwa?: string | null;
  admin_district?: string | null;
  region?: string | null;
};

/** "Swindon (Swindon)", "City of Westminster" and "Bristol, City of" lose the official trimmings. */
function tidy(name: string | null | undefined): string | null {
  return (
    (name ?? "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .replace(/^City of /i, "")
      .replace(/,\s*(City|County) of$/i, "")
      .trim() || null
  );
}

/**
 * The place to show as "Near …", in a name buyers will recognise:
 *
 *  1. the built-up area: "Luton", "Croydon", "Kilmington"
 *  2. the parish, in countryside that isn't part of one: "Enborne"
 *  3. in Scotland and Northern Ireland, which have neither, the nearest main
 *     town: "Inverness" rather than "Highland"
 *  4. the council area
 *
 * Never the council ward. Few people know theirs: "Poets" is in Luton.
 */
export function placeName(r: PostcodePlace): string | null {
  const parish = /unparished/i.test(r.parish ?? "") ? null : r.parish;
  const mainTown = /^(Scotland|Northern Ireland)$/.test(r.country ?? "") ? r.ttwa : null;
  return tidy(r.bua) ?? tidy(parish) ?? tidy(mainTown) ?? tidy(r.admin_district) ?? tidy(r.region);
}
