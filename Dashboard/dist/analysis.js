// Pure calculations shared between the UI and the replay test.
function latencySummary(records) {
  const valid = records.map(r => r.metrics.total_latency_seconds)
    .filter(n => Number.isFinite(n) && n >= 0)
    .sort((a,b) => a-b);
  const n = valid.length;
  return {
    count: n,
    median: n ? (valid[Math.floor((n-1)/2)] + valid[Math.floor(n/2)]) / 2 : null,
    p95: n ? valid[Math.ceil(.95*n)-1] : null,
    hitCount: records.filter(r => r.metrics.cache_hit === true).length,
    missCount: records.filter(r => r.metrics.cache_hit === false).length
  };
}

function aggregate(log) {
  const {hitCount:hits, missCount:misses} = latencySummary(log);
  const latency = log.map(r => r.metrics.total_latency_seconds)
    .filter(n => Number.isFinite(n) && n >= 0);
  const classified = hits + misses;
  return {
    total_requests: log.length, cache_hits:hits, cache_misses:misses,
    classified_requests:classified, legacy_requests:log.length-classified,
    cache_hit_ratio_percent: classified ? 100*hits/classified : null,
    average_latency_seconds: latency.length ?
      latency.reduce((a,b) => a+b,0)/latency.length : null
  };
}
