module.exports = async (req, res) => {
  const send = (code, body, cache) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cache ? 's-maxage=600' : 'no-store');
    res.end(JSON.stringify(body));
  };
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return send(403, { error: 'same-origin only' });
  const key = process.env.YES24_API_KEY;
  if (!key) return send(503, { error: 'YES24_API_KEY is not set' });
  const p = new URL(req.url, 'http://x').searchParams, q = (p.get('q') || '').trim().slice(0, 80), id = p.get('id') || '';
  if (id ? !/^\d{1,12}$/.test(id) : !q) return send(400, { error: 'q or id is required' });
  try {
    const url = 'https://apis.yes24.com/v1/goods/' + (id
      ? 'itemDetail?' + new URLSearchParams({ searchType: 'ItemId', query: id, detail: 'Y' })
      : 'itemList?' + new URLSearchParams({ query: q, category: 'ALL', page: 1, pageSize: 30, detail: 'Y' }));
    const r = await fetch(url, { headers: { 'X-Api-Key': key }, signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return send(200, { items: [] }, true);
    if (!r.ok) return send(r.status === 401 ? 503 : 502, { error: 'yes24 ' + r.status });
    const list = (await r.json())?.data?.items || [];
    const items = list
      .filter(b => id || (/^(국내|외국)도서/.test(b.goodsSortNm || '') && b.adultYn !== 'Y'))
      .slice(0, 15)
      .map(b => {
        const mm = Number(b.length) || 0;
        const author = (b.author || '').split('/').filter(a => !/\s(역|공역|등역|옮김|번역|감수|그림|각색|해설)$|\((TRN|ILT)\)$/.test(a.trim())).map(a => a.trim().replace(/\s+(원저|공저|등저|저|지음|글|글,그림|편저|편|엮음|만화)$/, '')).join(', ') || b.author || '';
        return { goods: Number(b.itemId), title: b.title, author, publisher: b.publisher || '', pages: Number(b.pages) || 0, mm: mm >= 100 && mm <= 400 ? mm : 200 };
      });
    send(200, { items }, true);
  } catch {
    send(502, { error: 'yes24 unreachable' });
  }
};
