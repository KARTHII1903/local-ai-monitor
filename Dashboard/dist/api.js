// Monitoring reads are separate from the explicit two-request test.
const API = {
  async testPair() {
    const response = await fetch("/run-pair", {method:"POST", headers:{"X-Monitor-Action":"test-pair"}, signal:AbortSignal.timeout(190000)});
    if(!response.ok) throw new Error("Test unavailable");
    return await response.json();
  },
  async read(path) {
    try {
      const response = await fetch(path, {cache:'no-store',signal:AbortSignal.timeout(4500)});
      if(response.ok) return await response.json();
    } catch {}
    return null;
  },
  async poll() {
    const [stats,health,log]=await Promise.all(['/stats','/healthz','/local-log'].map(p=>this.read(p)));
    return {stats: Number.isFinite(stats?.total_requests)?stats:null,
      health:health && typeof health==='object' && !Array.isArray(health) && Object.keys(health).length?health:null,
      log:Array.isArray(log)?log:[]};
  }
};
