/** Speech is written down as words: "two thousand dollars". People read figures: "$2,000". */
const ones = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "), big: Record<string, number> = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
const order = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth"];
const small = (w: string) => { const o = ones.indexOf(w); if (o >= 0) return o; const t = tens.indexOf(w); return t >= 0 ? 20 + t * 10 : -1; };
const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9.,$%-]/g, "").replace(/[.,]+$/, "");
export const isNumber = (w: string) => { const b = bare(w); return small(b) >= 0 || b in big || /^\$?\d[\d,]*(\.\d+)?$/.test(b); };

/** The number that starts at word i, and the word after it. Handles 2,500, "twenty five hundred", "one point five million" and "twenty twenty five". */
export function numberAt(words: string[], i: number): { value: number; to: number; year: boolean; text: string } | null {
  let k = i; const b = (n: number) => bare(words[n] ?? ""), stop = (n: number) => /[.,?!;]$/.test(words[n] ?? "");
  const digits = /^\$?(\d[\d,]*(?:\.\d+)?)$/.exec(b(k));
  if (digits) { let v = Number(digits[1].replace(/,/g, "")); k++; while (b(k) in big && !stop(k - 1)) v *= big[b(k++)]; return { value: v, to: k, year: k === i + 1 && v >= 1900 && v < 2100 && !digits[1].includes(","), text: "" }; }
  if (b(k) === "a" && b(k + 1) in big) { let v = big[b(k + 1)]; k += 2; while (b(k) in big && !stop(k - 1)) v *= big[b(k++)]; return { value: v, to: k, year: false, text: "" }; }
  if (small(b(k)) < 0) return null;
  // "twenty twenty five", "nineteen ninety eight", "twenty oh five"
  const a = small(b(k)), c = small(b(k + 1)); if ((a === 19 || a === 20) && !stop(k) && (c >= 10 || b(k + 1) === "oh")) { let y = a * 100 + (c >= 10 ? c : 0), n = k + 2; const u = small(b(n)); if ((c >= 20 || c < 0) && !stop(n - 1) && u > 0 && u < 10) { y += u; n++; } if (!(b(n) in big) && b(n) !== "dollars") return { value: y, to: n, year: true, text: "" }; }
  let total = 0, part = 0, seen = false;
  for (; k < words.length; k++) {
    const w = b(k), s = small(w);
    if (s >= 0) { if (seen && !(part % 100 === 0 || (part % 10 === 0 && part % 100 >= 20 && s < 10 && s > 0))) break; part += s; seen = true; }
    else if (w === "hundred") part = (part || 1) * 100; else if (w in big) { total += (part || 1) * big[w]; part = 0; }
    else if (w === "and" && k > i && (b(k - 1) in big) && small(b(k + 1)) >= 0) continue;
    else if (w === "point" && small(b(k + 1)) >= 0) { let f = ""; let n = k + 1; while (small(b(n)) >= 0 && small(b(n)) < 10) f += small(b(n++)); if (!f) break; part += Number(`0.${f}`); k = n - 1; }
    else break;
    if (stop(k)) { k++; break; }
  }
  return { value: Math.round((total + part) * 100) / 100, to: k, year: false, text: "" };
}

const show = (n: number) => (n >= 1e6 && Math.round(n / 1e4) === n / 1e4 ? `${n / 1e6} million` : n.toLocaleString("en-US"));
export const dollars = (n: number) => `$${show(n)}`;
const months = "january february march april may june july august september october november december".split(" ");
const dayAt = (w: string[], i: number): [number, number] | null => { const a = bare(w[i] ?? ""), n = bare(w[i + 1] ?? ""); const o = order.indexOf(a); if (o >= 0) return [o + 1, i + 1]; if (a === "twentieth") return [20, i + 1]; if (a === "thirtieth") return [30, i + 1]; const t = tens.indexOf(a); if (t >= 0 && t < 2) { const u = order.indexOf(n); if (u >= 0 && u < 9) return [20 + t * 10 + u + 1, i + 2]; } const m = /^(\d{1,2})(st|nd|rd|th)?$/.exec(a); if (m) return [+m[1], i + 1]; const x = numberAt(w, i); return x && x.value >= 1 && x.value <= 31 && !x.year ? [x.value, x.to] : null; };

/** Rewrites spoken numbers, dates and sums as figures, the way a newsroom prints them. */
export function figures(text: string): string {
  const w = text.split(/\s+/).filter(Boolean), out: string[] = []; const tail = (i: number) => /[.,?!;:]+$/.exec(w[i] ?? "")?.[0] ?? "";
  for (let i = 0; i < w.length;) {
    const m = months.indexOf(bare(w[i])); if (m >= 0 && (m !== 4 || /^[A-Z]/.test(w[i]) || dayAt(w, i + 1))) {
      let name = months[m][0].toUpperCase() + months[m].slice(1), k = i + 1, end = tail(i); const d = end ? null : dayAt(w, k); if (d) { name += ` ${d[0]}`; k = d[1]; end = tail(k - 1); }
      if (!end || end === ",") { const y = numberAt(w, k); if (y?.year) { name += d ? `, ${y.value}` : ` ${y.value}`; k = y.to; end = tail(k - 1); } } if (d || k > i + 1 || /^[a-z]/.test(w[i])) { out.push(name + end); i = k; continue; }
    }
    const hour = small(bare(w[i])); if (hour > 0 && hour < 13 && /^[ap]\.?m$/.test(bare(w[numberAt(w, i + 1)?.to ?? -1] ?? "")) && !tail(i)) { const x = numberAt(w, i + 1)!; out.push(`${hour}:${String(x.value).padStart(2, "0")}`); i = x.to; continue; }
    const n = /\d/.test(w[i]) ? null : numberAt(w, i); if (n) {
      const next = bare(w[n.to] ?? ""), end = tail(n.to - 1);
      if (!end && /^dollars?$/.test(next)) { let v = n.value, k = n.to + 1; const c = bare(w[k] ?? "") === "and" ? numberAt(w, k + 1) : null; if (c && /^cents?$/.test(bare(w[c.to] ?? ""))) { v += c.value / 100; k = c.to + 1; } out.push((v % 1 ? `$${v.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : dollars(v)) + tail(k - 1)); i = k; continue; }
      if (!end && next === "percent") { out.push(`${n.value}%${tail(n.to)}`); i = n.to + 1; continue; }
      // A code such as "twenty twenty five point zero nine" or "resolution twenty five dash fourteen".
      if (n.year || /^(resolution|ordinance|number|bill|item|lot|parcel|permit|case)$/.test(bare(w[i - 1] ?? ""))) { let code = String(n.value), k = n.to; while (/^(point|dot|dash)$/.test(bare(w[k] ?? "")) && small(bare(w[k + 1] ?? "")) >= 0) { let part = "", j = k + 1; while (small(bare(w[j] ?? "")) >= 0) { part += small(bare(w[j])); j++; if (tail(j - 1)) break; } code += (bare(w[k]) === "dash" ? "-" : ".") + part; k = j; } out.push(code + tail(k - 1)); i = k; continue; }
      if (n.value >= 10) { out.push(n.value.toLocaleString("en-US") + end); i = n.to; continue; }
    }
    out.push(w[i++]);
  }
  return out.join(" ");
}

/** Sums of money said in these words, with where they are. */
export function sums(words: string[]): { value: number; from: number; to: number }[] {
  const out: { value: number; from: number; to: number }[] = [];
  for (let i = 0; i < words.length; i++) { const n = numberAt(words, i); if (!n) continue; const next = bare(words[n.to] ?? ""), sign = words[i].startsWith("$"); if (sign || (/^dollars?$/.test(next) && !/[.?!]$/.test(words[n.to - 1]))) out.push({ value: n.value, from: i, to: sign ? n.to : n.to + 1 }); i = Math.max(i, n.to - 1); }
  return out;
}
