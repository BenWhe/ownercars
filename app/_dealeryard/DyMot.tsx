import { getMotHistory } from "@/lib/mot/history";
import type { MotTest } from "@/lib/mot/record";

const nice = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Test({ test }: { test: MotTest }) {
  const notes = [
    { label: "Faults found", items: test.faults },
    { label: "Advisories", items: test.advisories },
  ].filter((n) => n.items.length);
  return (
    <li>
      <p>
        <strong className={test.passed ? "dy-mot-pass" : "dy-mot-fail"}>{test.passed ? "Passed" : "Failed"}</strong> {nice(test.date)}
        {test.miles !== null && <span>{test.miles.toLocaleString("en-GB")} miles</span>}
      </p>
      {notes.map(({ label, items }) => (
        <details key={label}>
          <summary>{label} ({items.length})</summary>
          <ul>{items.map((text, i) => <li key={i}>{text}</li>)}</ul>
        </details>
      ))}
      {!notes.length && test.passed && <p className="dy-mot-clean">No faults or advisories</p>}
    </li>
  );
}

/** DVSA's MOT history for a dealer's car. Shows nothing if there's none to show. */
export default async function DyMot({ advertId }: { advertId: string }) {
  const mot = await getMotHistory(advertId);
  if (!mot || (!mot.tests.length && !mot.until)) return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const current = !!mot.until && mot.until >= today;
  const recent = mot.tests.slice(0, 3);
  const older = mot.tests.slice(3);

  return (
    <section className="dy-mot">
      <h2>MOT history</h2>
      <p className="dy-mot-now">
        {mot.firstDue
          ? current ? `First MOT due ${nice(mot.until!)}` : `First MOT was due ${nice(mot.until!)}`
          : !mot.until ? "No pass on record"
          : current ? `MOT until ${nice(mot.until)}` : `No current MOT: the last one ran out on ${nice(mot.until)}`}
      </p>
      {recent.length > 0 && <ul className="dy-mot-tests">{recent.map((t, i) => <Test key={i} test={t} />)}</ul>}
      {older.length > 0 && (
        <details className="dy-mot-older">
          <summary>{older.length === 1 ? "1 older test" : `${older.length} older tests`}</summary>
          <ul className="dy-mot-tests">{older.map((t, i) => <Test key={i} test={t} />)}</ul>
        </details>
      )}
      <p className="dy-small">
        From the DVSA&apos;s records. Contains public sector information licensed under the Open Government Licence v3.0.
      </p>
    </section>
  );
}
