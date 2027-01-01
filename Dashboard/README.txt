LOCAL AI MONITOR
Windows quick start

1. Keep your FastAPI gateway running at http://127.0.0.1:8000.
2. Extract the ZIP. Put the Dashboard folder inside your
   project, beside app and logs. You can also keep it elsewhere if your
   project is in %USERPROFILE%\Projects\local-ai-monitor.
3. Double-click Start Dashboard.bat. Keep the window open while monitoring.
   Close it or press Ctrl+C to stop. If the browser doesn't open, use the
   address printed in that window.

Requires Python 3.9 or newer and a modern browser. No pip, npm or cloud keys.
You can also run python launcher.py from this folder.

DATA
The launcher serves the dashboard on a free loopback port. It reads
GET /stats and GET /healthz from FastAPI. Run cache test is optional.
Click Send 2 requests to call POST /generate twice with one short prompt.
This uses your gateway and may write to its own log. It reports the observed
cache status and client round-trip time separately for each response.
The gateway must accept a JSON prompt field and return a metrics object.
The launcher discards the prompt and response text.
The dashboard updates every 5 seconds. Use the pause button to freeze it.
The model label reflects the supplied qwen2.5:3b setup. It is not a live query.

The first existing logs/requests.jsonl under this folder, its parent, the
next parent or your default project folder supplies recent inference metrics.
Only the last 4 MiB are scanned. Up to 500 recent numeric records are shown.
TTFT means time to first token. TTFT and token speed cards skip cache hits.
The chart places measurements in request order at equal spacing. With no
log, it plots successive readings of the average response time from /stats.
Hardware meters prefer /healthz system_metrics and otherwise show the
timestamp of the latest logged hardware reading. A dash means unavailable.
The ratio excludes older requests with no cache status.

OFFLINE
Open dist/index.html directly for a saved snapshot from 1 January 2027.
The dashboard shows the supplied 14-request summary and eight separate log
records. Replay log walks through them and restores the summary.
Open JSONL reads your own file locally and recalculates the summary
for the loaded records. This pauses live updates. Reload the launcher page
to reconnect. Export CSV saves the displayed filter's request data or the
summary if only totals are available.

Inter font license is included in OFL.txt.
