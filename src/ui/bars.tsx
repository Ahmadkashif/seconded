import m from "./measure.json";
const pc = (a: number, b: number) => Math.round((100 * a) / b);
/** Motions found on meetings kept apart, next to a plain word search. */
export function Bars() {
  const rows: [string, number, number, number, number][] = [["Motions in the minutes that it found", m.found, m.key, m.simple.found, m.key], ["Items on its list that were real motions", m.found, m.listed, m.simple.found, m.simple.listed]];
  return (
    <figure className="bars"><table><caption>{m.meetings} council meetings, {m.key} motions</caption><thead><tr><th scope="col">What we counted</th><th scope="col">Seconded</th><th scope="col">Word search</th></tr></thead>
      <tbody>{rows.map(([n, a, b, c, d]) => <tr key={n}><th scope="row">{n}</th><td><span className="bar"><i style={{ width: `${pc(a, b)}%` }} /></span>{pc(a, b)}% <small>{a} of {b}</small></td><td data-simple><span className="bar"><i style={{ width: `${pc(c, d)}%` }} /></span>{pc(c, d)}% <small>{c} of {d}</small></td></tr>)}</tbody></table></figure>
  );
}
