// Local-only, read-only frontend contract for the Go WASM synthetic metadata Worker.
// Never falls back to a live provider, and never returns playback URLs.
const LOCAL_ORIGIN = 'http://127.0.0.1:8794';

export function createFixtureClient(base = LOCAL_ORIGIN, fetcher = globalThis.fetch) {
  if (base !== LOCAL_ORIGIN) throw new TypeError('Only the local fixture Worker is supported');
  async function get(path) {
    const response = await fetcher(base + path, {
      headers: { Accept: 'application/json' },
      credentials: 'omit', redirect: 'error', cache: 'no-store'
    });
    if (!response.ok) throw new Error('Fixture HTTP ' + response.status);
    if (!/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || ''))
      throw new Error('Expected JSON fixture response');
    return response.json();
  }
  function offline(data) {
    if (!data || data.live !== false || data.upstreamRequests !== 0)
      throw new Error('Not an offline fixture');
  }
  return {
    async source() {
      const data = await get('/api/go/source');
      offline(data);
      if (data.mode !== 'go-wasm-fixture' || data.offline !== true || data.playbackAvailable !== false)
        throw new Error('Unexpected fixture source');
      return { mode: data.mode, offline: true, live: false, playbackAvailable: false };
    },
    async detail(id) {
      if (typeof id !== 'string' || !/^[0-9]{1,30}$/.test(id))
        throw new TypeError('Invalid fixture series ID');
      const data = await get('/api/go/dramas/' + id);
      offline(data);
      if (data.offlineFixture !== true || data.source !== 'go-wasm-fixture' ||
          data.id !== id || typeof data.title !== 'string' || !data.title ||
          data.playbackAvailable !== false || !Array.isArray(data.episodes) ||
          data.episodes.length > 500 || !data.episodes.every(ep =>
            Number.isSafeInteger(ep.number) && ep.number > 0 &&
            typeof ep.title === 'string'))
        throw new Error('Unexpected fixture detail response');
      return {id:data.id,title:data.title,description:String(data.description || ''),
        episodes:data.episodes.map(ep=>({number:ep.number,title:ep.title})),
        playbackAvailable:false};
    },
    async search(query) {
      if (typeof query !== 'string' || !query.trim() || query.trim().length > 80)
        throw new TypeError('Search query must contain 1–80 characters');
      const data = await get('/api/go/search?' + new URLSearchParams({q: query.trim()}));
      offline(data);
      if (data.offlineFixture !== true || data.source !== 'go-wasm-fixture' ||
          !Array.isArray(data.items) || data.items.length > 10)
        throw new Error('Unexpected fixture search response');
      return data.items.map(item => {
        if (!item || typeof item.id !== 'string' || !item.id ||
            typeof item.title !== 'string' || !item.title ||
            typeof item.description !== 'string' ||
            !Number.isSafeInteger(item.episodeCount) || item.episodeCount < 0 ||
            item.playbackAvailable !== false)
          throw new Error('Invalid fixture metadata');
        return { id: item.id, title: item.title, description: item.description,
          episodeCount: item.episodeCount, playbackAvailable: false };
      });
    }
  };
}
