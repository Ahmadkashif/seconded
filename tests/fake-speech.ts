// Stands in for the speech model in tests: it "hears" the sample meeting, whatever it is given. A test can ask it to fail.
import { readFileSync, writeFileSync } from "node:fs";
const say = (x: object) => console.log(JSON.stringify(x)); say({ done: 78, of: 156 });
if (process.env.SPEECH_THREADS === "bad") { say({ problem: "There is hardly any speech in this recording." }); process.exit(1); }
writeFileSync(process.argv[3], readFileSync("src/product/sample/council.json", "utf8"));
