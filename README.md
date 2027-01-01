# Local AI Monitor

A local dashboard for tracking the response time, token speed, cache performance and hardware usage of an Ollama inference gateway.

**Try it offline.** Download the repository, extract it and open [Dashboard/dist/index.html](Dashboard/dist/index.html) in a browser. The saved view uses a 14-request summary and eight individual measurements. Select **Replay log** to watch the recorded requests appear one at a time. No API key or running model is required. Use **Open JSONL** to inspect a compatible local log.

## Explore the dashboard

| View | What to look for |
|---|---|
| Overview | Compare total latency with time to first token (TTFT). Switch the chart to generation speed or hardware usage. |
| Request log | Sort by slowest response or longest TTFT. Filter by cache status. The median and P95 update with the filter. |
| Replay log | Watch the eight recorded measurements in order at 1.2-second intervals. At the end, the original summary returns. |
| Run cache test | In live mode, send one unique prompt twice. Compare the reported cache flags and the two round trips. |

## What I learned from two requests

![Comparison of first-token wait and remaining time for two uncached requests](Inference-Latency.png)

| Measurement | Request 1 | Request 2 |
|---|---:|---:|
| Input tokens | 36 | 36 |
| Output tokens | 193 | 231 |
| Time to first token | 6.5813 s | 0.7600 s |
| Total time | 9.4971 s | 4.1995 s |
| Tokens per second | 66.39 | 67.30 |

The second response produced 38 more tokens and still finished 5.30 seconds sooner. Most of the difference came before the first token. This comparison shows why I track both latency and token speed. It does not establish the reason for the delay. A useful next experiment would compare repeated runs of the same prompt with the model already loaded and after unloading it.

Recorded with Qwen 2.5 3B in Ollama on a Lenovo LOQ with 16 GB RAM and an NVIDIA RTX 3050 with 6 GB VRAM. This is a comparison of two observations. A larger controlled test would be needed to generalize.

## How it works

```mermaid
flowchart TD
  A["Client or Locust"] -->|POST /generate| B["FastAPI gateway"]
  B --> C{"Cached response?"}
  C -->|Hit| D["Return saved response"]
  C -->|Miss| E["Ollama runs Qwen 2.5 3B"]
  E --> F["Cache and return response"]
  D --> G["Request metrics in JSONL"]
  F --> G
  G --> H["Dashboard launcher"]
  B -->|"GET /stats and /healthz"| H
  H --> I["Local browser dashboard"]
```

This repository contains the dashboard, a local Python launcher and tests. The FastAPI gateway and Ollama run separately. Monitoring only reads data. A confirmed cache test sends two requests to the gateway and can add two entries to its own logs.

## Live monitoring

1. Run a compatible FastAPI gateway on `http://127.0.0.1:8000`.
2. Use Python 3.9 or newer. On Windows, double-click **Start Dashboard.bat** inside the Dashboard folder. On another platform run `python3 Dashboard/launcher.py` from the repository root.
3. Leave the launcher open. The browser refreshes the data every five seconds. Pause updates to inspect a request or export the current filtered records to CSV.

The dashboard reads `GET /stats` for request counts, cache hits, misses and mean latency. It checks `GET /healthz` for service health and optional system metrics. For automatic log detection put the Dashboard folder next to the gateway's logs folder. See [launcher instructions](Dashboard/README.txt) for supported paths.

The latest non-cached generation supplies first-token time and token speed. Hardware readings from a log carry their original timestamp. Missing readings appear as a dash. The chart uses recorded requests or, when no log is available, successive samples of the average latency.

## Counting cache hits

The saved summary contains 14 requests. Only four had a recorded cache status. One was a hit, so the hit ratio is **1 / 4 = 25%**. The dashboard reports the ten older entries separately. The eight saved records cover five older requests, two misses and a hit. During replay only the loaded records count. Once replay finishes, the overview returns to the full summary.

## Reading the numbers

- The median of the eight saved latency values is 3.125 seconds. With eight observations the nearest-rank P95 equals the maximum, 15.6009 seconds. Treat it as a small sample.
- The saved hit logged zero model latency. The dashboard leaves token speed and TTFT blank for hits. The live cache test measures the HTTP round trip separately, including the time to receive the response.
- The request chart uses equal spacing for each measurement. Times are shown in the browser's local time zone.
- The launcher reads a bounded tail of the log and selects timestamps and numeric metrics. Prompts and model responses are excluded from the sample and CSV export.

## Tests

With Python 3.9+ and Node.js 18+ installed, run from the repository root.

```sh
python -m unittest discover -s tests -v
```

Tests replay the eight measurements through an isolated HTTP server, verify percentile calculations and exercise the cache test with recorded responses. They also check offline behavior, incomplete log rows, failed second calls and asset routing. They do not require a GPU. Node.js is only used for testing.

## Source

- [Dashboard interface](Dashboard/dist/index.html) and [visualizations](Dashboard/dist/app.js)
- [API client](Dashboard/dist/api.js) and [local launcher](Dashboard/launcher.py)
- [Saved metrics](Dashboard/dist/snapshot.js) and [Inter font license](Dashboard/OFL.txt)

Built by [S P Karthik](https://github.com/KARTHII1903) with AI assistance.
