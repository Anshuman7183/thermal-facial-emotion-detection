# Results

Every number here was measured, and the code that measured it is in this repo.

## Class view: speed and download

Measured on **30 December 2026** with [measure.ts](../apps/web/scripts/measure.ts).

- **Computer:** laptop with an Intel Core Ultra 5 225H (14 logical cores), built-in Intel graphics and 16 GB of memory, Windows 11, on battery power
- **Browser:** Chrome 159.0.8154.113, without a visible window
- **Site:** the finished build, served from the same computer

| | Graphics card (WebGPU) | Processor (WebAssembly, 4 threads) |
| --- | --- | --- |
| Small class, 1 pass, time per frame | **227 ms** (209 to 255) | **351 ms** (336 to 560) |
| Large class, 3 passes, time per frame | **648 ms** (622 to 679) | **1012 ms** (987 to 1405) |
| Getting ready, without the internet download | 8.9 s | 2.7 s |
| Download on a first visit, compressed | 20.5 MB | 17.1 MB |

- **Time per frame** is the median of 20 frames after 3 warm-up frames, with the fastest and slowest in brackets. It covers everything for one full HD frame: copying it, running the model and counting.
- **Getting ready** is one measurement: loading the files from the same computer, starting the model and the first run. On the internet, the download comes on top.
- **Download** covers the model, ONNX Runtime and the worker, compressed the way `vite preview` does it. Vercel can compress differently, and its size has not been measured yet.
- The page reads one frame every 2 seconds, so both ways keep up on this computer.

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
