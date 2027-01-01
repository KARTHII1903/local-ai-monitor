// Numeric measurements only. The gateway's 14-request summary is a separate
// data source. Where the log predates cache tracking, keep the status unknown.
const saved = {
  stats: {
    total_requests: 14, classified_requests: 4, legacy_requests: 10,
    cache_hits: 1, cache_misses: 3, cache_hit_ratio_percent: 25,
    average_latency_seconds: 7.0581
  },
  // UTC, time to first token, elapsed seconds, tokens/s, input, output,
  // RAM used (GB), RAM %, GPU %, cache hit (missing for older entries).
  log: [
    ['12:22:03.132039', .5022, 2.0504, 71.83, 37, 111, 12.26, 78.0, 67],
    ['12:25:41.803756', .6085, 1.8098, 71.73, 38, 86, 12.35, 78.6, 95],
    ['12:25:42.882785', .8551, 1.891, 72.72, 38, 77, 12.33, 78.5, 95],
    ['12:25:52.883056', .3023, 9.6497, 71.7, 69, 670, 12.28, 78.2, 95],
    ['12:26:01.461480', 7.0877, 15.6009, 71.8, 70, 611, 12.31, 78.4, 95],
    ['13:05:53.230285', 6.5813, 9.4971, 66.39, 36, 193, 12.59, 80.1, 90, false],
    ['13:06:17.224246', .76, 4.1995, 67.3, 36, 231, 12.56, 79.9, 87, false],
    ['13:07:45.309227', 0, 0, 0, 0, 0, 12.58, 80, 0, true]
  ].map(([clock, ttft_seconds, total_latency_seconds, tokens_per_second,
          prompt_tokens, output_tokens, ram_used_gb, ram_usage_percent,
          gpu_utilization_percent, cache_hit]) => ({
    timestamp: '2027-01-01T' + clock + 'Z',
    metrics: {ttft_seconds, total_latency_seconds, tokens_per_second,
              prompt_tokens, output_tokens, cache_hit},
    system_metrics: {
      ram_used_gb, ram_total_gb: 15.71, ram_usage_percent,
      gpu: {vram_used_gb: 2.68, vram_total_gb: 6, gpu_utilization_percent}
    }
  }))
};
