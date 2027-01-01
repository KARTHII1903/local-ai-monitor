// Print the exact numeric rows used by the browser for the Python integration test.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL('../Dashboard/dist/' + name + '.js', import.meta.url), 'utf8');
const { saved, aggregate, latencySummary } = vm.runInNewContext(
  read('snapshot') + '\n' + read('analysis') + '\n({saved, aggregate, latencySummary})'
);
const result = latencySummary(saved.log);
assert.equal(result.count, 8);
assert.equal(result.hitCount, 1);
assert.equal(result.missCount, 2);
assert.equal(result.p95, 15.6009);
assert.equal(result.median, (2.0504 + 4.1995)/2);
assert.equal(aggregate(saved.log.slice(0,5)).cache_hit_ratio_percent, null);
assert.equal(aggregate(saved.log).classified_requests, 3);
assert.equal(saved.stats.cache_hit_ratio_percent, 25);
assert.equal(saved.stats.total_requests, 14);
assert.equal(latencySummary([]).median, null);
for (const record of saved.log) console.log(JSON.stringify(record));
