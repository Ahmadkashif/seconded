# Data and licences

| What | Where from | Terms |
|---|---|---|
| Speech model, fetched by `npm run model` and not kept in this repository | NVIDIA Parakeet TDT-CTC 110M, turned into a smaller form by the [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) project | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Made by NVIDIA. Changed by others to 8-bit numbers |
| `sherpa-onnx-node`, which runs the model | The k2-fsa project | Apache License 2.0 |
| Test recordings | From the Internet Archive: council meetings of Irvington, Virginia, of East Grand Forks, Minnesota, and of Enumclaw, Washington, all posted with a public domain mark, and one of the Belmont, Massachusetts, Select Board, posted by Belmont Media Center under CC0 1.0. The minutes are the towns' own. Used only to measure (`eval/RESULTS.md`) | Not copied here |
| Prices of other services | The pages linked in `docs/MARKET.md` | Facts, with the source named |
| Sample town, council, script and agenda | Made up by us (`src/product/sample/`) | Ours |
| Voices in the sample recording | Computer voices made with Kokoro v0.19 | The voice model is Apache License 2.0. No real person was recorded for the sample |
| `mediabunny`, takes the sound out of a video in the browser | Vanilagy | Mozilla Public License 2.0, used unchanged |
| `docx`, writes the Word file | Dolan Miu | MIT |
| Aleo | Alessio Laiso and Kevin Conroy | SIL Open Font License 1.1 |
| Public Sans | The United States Web Design System | SIL Open Font License 1.1 |
| ffmpeg, reads the recordings. Not part of this repository | The FFmpeg project, installed from your system's own packages | LGPL or GPL, depending on the package. It is run as a separate program |
| Logo | Drawn for Seconded | Ours |

Packages are listed in `package-lock.json` with their licences. All are used unchanged.
