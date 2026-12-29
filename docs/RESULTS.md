# Results

Every number here was measured, and the code that measured it is in this repo.

## Class view: speed and download

Measured on **30 December 2026** with [measure.ts](../apps/web/scripts/measure.ts).

- **Computer:** laptop with an Intel Core Ultra 5 225H (14 logical cores), built-in Intel graphics and 16 GB of memory, Windows 11
- **Browser:** Chrome 159.0.8154.113, without a visible window

### Time per frame

Plugged in, with the finished build served from the same laptop:

| | Graphics card (WebGPU) | Processor (WebAssembly, 4 threads) |
| --- | --- | --- |
| Small class, 1 look | **127 ms** (111 to 160) | **212 ms** (144 to 291) |
| Large class, 3 looks | **359 ms** (333 to 445) | **604 ms** (467 to 819) |
| Large room, 7 looks | **833 ms** (773 to 957) | **1371 ms** (1087 to 3696) |

Each number is the median of 20 frames after 3 warm-up frames, with the fastest and slowest in brackets. It covers everything for one full HD frame: copying it, running the model and counting. Other programs were open, and the processor was about a quarter busy right after the run.

The same laptop gave other numbers in two earlier runs that day, before Large room existed:

| | Small class, WebGPU | Large class, WebGPU | Small class, WebAssembly | Large class, WebAssembly |
| --- | --- | --- | --- | --- |
| On battery | 227 ms | 648 ms | 351 ms | 1012 ms |
| Plugged in, site on the Vercel preview | 126 ms | 452 ms | 178 ms | 591 ms |

So speed on one computer can differ by almost two times. Battery power is the likely reason, but this was not tested on its own. In all of these runs, the median time stayed under the 2 seconds between two frames.

### Download and start

Measured on the Vercel preview, over the laptop's own internet connection, one time each:

| | Graphics card (WebGPU) | Processor (WebAssembly) |
| --- | --- | --- |
| Download on a first visit, compressed | 19.7 MB | 16.7 MB |
| Getting ready, with that download | 8.0 s | 1.9 s |

The download covers the model, ONNX Runtime and the worker.

## Class view: is it right?

**Not known yet.** The counts have not been compared with a hand count, so there is no accuracy score here or on the site. Stage 2B does that.

## Measure it again

In PowerShell, in `apps/web`:

```powershell
pnpm build
pnpm preview --port 4173

# In a second window
node scripts/measure.ts
```
