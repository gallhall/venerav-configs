import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {plan} from './sync-sources.mjs';

function source(file, name, Network = {}, globals = {}) {
  const code = readFileSync(new URL('../' + file + '.js', import.meta.url), 'utf8');
  class ComicSource {
    loadData() {}
    saveData() {}
    loadSetting() { return 'https://example.invalid'; }
  }
  function Record(values) { Object.assign(this, values); }
  return vm.runInNewContext(code + '\nnew ' + name + '()', {
    ComicSource, Comic: Record, ComicDetails: Record, Network, appVersion: "3.7.5", ...globals,
  });
}

test('Picacg uses likesCount including zero and only falls back to totalLikes in details', async () => {
  const comic = {thumb:{}, _creator:{}, updated_at:0, totalLikes:'42', likesCount:0};
  const response = async () => ({status:200, body:JSON.stringify({
    data:{comic, eps:{pages:1, docs:[]}, comics:[]},
  })});
  const p = source('picacg', 'Picacg', {get: response, sendRequest: response});
  p.buildHeaders = () => ({});
  assert.equal(p.parseComic(comic).description, '0 likes');
  assert.equal((await p.comic.loadInfo('sample')).likesCount, 0);
  assert.equal(p.likeCount({likesCount:'33',totalLikes:0}),33);
  assert.equal(p.likeCount({totalLikes:2232,likesCount:12263}),12263);
  assert.equal(p.likeCount({totalLikes:7000,likesCount:12}),12);
  assert.equal(p.likeCount({totalLikes:7},true),7);
  for (const likesCount of [-1, null, '', '1.2', undefined, false]) {
    assert.equal(p.likeCount({likesCount,totalLikes:7}),null);
  }
  assert.equal(p.parseComic({thumb:{},totalLikes:0,likesCount:0}).description, '0 likes');
});

test('Picacg returns the entire leaderboard before fetching any details', async () => {
  const fetched = [];
  const p = source('picacg', 'Picacg', {
    sendRequest: async (method, url, headers, body, extra) => {
      assert.equal(method, 'GET');
      assert.equal(body, null);
      assert.equal(extra.maskDataInLog, true);
      fetched.push(url);
      if (url.endsWith('/missing')) return {status:503};
      return {status:200, body:JSON.stringify({data:{comic:{likesCount:5800, totalLikes:5800}}})};
    },
  });
  p.buildHeaders = () => ({});
  p.isLogged = true;
  p.loadData = () => 'valid';
  const list = Array.from({length:40}, (_, i) => ({
    _id: String(i), thumb:{}, totalLikes:i === 39 ? 247 : 0,
  }));
  const cards = await p.parseComics(list);
  assert.equal(cards.length,40);
  assert.ok(cards.every(c => c.description === ''));
  assert.deepEqual(fetched, []);
  assert.equal(await p.comic.loadLikes(cards[39].id),5800);
  assert.deepEqual(fetched,['https://example.invalid/comics/39']);
  await assert.rejects(p.comic.loadLikes('missing'), /503/);
});

test('parallel card lookups share one login after a 401', async () => {
  let logins = 0, token = 'old';
  const p = source('picacg', 'Picacg', {
    sendRequest: async (_, url, headers, body, extra) => {
      assert.equal(extra.cardLookup, true);
      if (headers.token === 'old') return {status:401};
      return {status:200, body:JSON.stringify({data:{comic:{likesCount:7}}})};
    },
  });
  p.loadData = () => token;
  p.buildHeaders = () => ({token});
  p.isLogged = true;
  p.account.reLogin = async () => { logins++; await Promise.resolve(); token = 'new'; };
  assert.deepEqual(await Promise.all(['a','b'].map(id => p.comic.loadLikes(id))), [7,7]);
  assert.equal(logins, 1);
});

function cards(login, response) {
  let token = 'old';
  const calls = [];
  const p = source('picacg', 'Picacg', {
    sendRequest: async (method, url, headers, data, extra) => {
      calls.push([headers.token, extra.cardLookup, extra.maskDataInLog]);
      return response(headers.token, url);
    }
  });
  p.isLogged = true;
  p.buildHeaders = (_, path, value) => ({token:value});
  p.loadData = key => key === 'token' ? token : ['user','password'];
  p.account.login = async () => { token = await login(); };
  return {p, calls};
}

test('Picacg defers missing counts and shares a single login between cards', async () => {
  let logins = 0;
  const {p, calls} = cards(() => { logins++; return 'new'; },
    token => token === 'old' ? {status:401} :
      {status:200, body:JSON.stringify({data:{comic:{likesCount:8}}})});
  assert.equal(p.minAppVersion, '1.0.0');
  assert.equal((await p.parseComics([{thumb:{},_id:'a'}]))[0].description, '');
  assert.equal(calls.length,0);
  assert.deepEqual(await Promise.all(['a','b'].map(p.comic.loadLikes)), [8,8]);
  assert.equal(logins,1);
  assert.deepEqual(calls, ['old','old','new','new'].map(t => [t,true,true]));
});

test('Picacg reuses fresh login on a late 401 and distinguishes zero from missing', async () => {
  let finish, logins = 0;
  const delayed = new Promise(resolve => { finish = resolve; });
  const {p} = cards(() => { logins++; return 'new'; }, (token,url) => {
    const slow = url.endsWith('/slow');
    if (token === 'old') return slow ? delayed : {status:401};
    return {status:200,body:JSON.stringify({data:{comic:slow ? {} : {likesCount:0}}})};
  });
  const pending = p.comic.loadLikes('slow');
  assert.equal(await p.comic.loadLikes('fast'),0);
  finish({status:401});
  assert.equal(await pending,null);
  assert.equal(logins,1);
});

test('Picacg stops if login fails or returns an unchanged token', async () => {
  for (const login of [() => 'old', () => { throw Error('expired'); }]) {
    const {p,calls} = cards(login, () => ({status:401}));
    await assert.rejects(p.comic.loadLikes('a'));
    assert.equal(calls.length,1);
    p.isLogged = false;
    assert.equal(await p.comic.loadLikes('b'),null);
    assert.equal(calls.length,1);
  }
});

test('CopyManga refreshAppApi updates default without clobbering setting schema', async () => {
  const fetch = async () => ({
    status: 200,
    json: async () => ({results: {api: [['api.copy202601.com']]}}),
  });
  for (const file of ['copy_manga', 'copy_manga_multi_accounts']) {
    const c = source(file, 'CopyManga', {}, {fetch});
    c.afterRequest = () => {};
    Object.defineProperty(c, 'headers', {get: () => ({})});
    await c.refreshAppApi();
    assert.equal(typeof c.settings.base_url, 'object');
    assert.equal(c.settings.base_url.default, 'api.copy202601.com');
  }
});

test('anonymous authentication cannot recursively refresh or retry quota errors', async () => {
  let calls = 0;
  const reject = async () => {
    if (++calls > 3) throw Error('recursion');
    return {status:400, body:'{"code":"invalid_request_parameter"}'};
  };
  const c = source('comic_walker','ComicWalker',{get:reject, post:reject});
  await assert.rejects(c.refreshToken(),/invalid_request_parameter/);
  await assert.rejects(c.request('test',{}),/invalid_request_parameter/);
  assert.equal(calls,2);
});

test('a second 401 stops after one refresh', async () => {
  let calls = 0;
  const c = source('comic_walker','ComicWalker',{
    get: async () => {
      if (++calls > 3) throw Error('recursion');
      return {status:401,body:'{"code":"unauthorized"}'};
    },
    post: async () => {
      calls++;
      return {status:200,body:'{"resources":{"access_token":"fixture"}}'};
    },
  });
  await assert.rejects(c.request('test',{}),/unauthorized/);
  assert.equal(calls,3);
});

test('sync keeps fixes, additions, removed keys and changed local scripts', () => {
  const item = key => ({key, fileName:key+'.js',version:'1.0.0'});
  const local = ['pin','changed','removed','normal','own'].map(item);
  const incoming = ['pin','changed','normal','new','own'].map(key => ({...item(key),version:'2.0.0'}));
  const result = plan(local,incoming,[item('own')],['pin'],x=>x.key==='changed');
  assert.deepEqual(result.imports.map(x=>x.key), ['normal','new']);
  assert.deepEqual(result.held.map(x=>x.key), ['pin','changed','removed']);
  assert.equal(result.index[0].version,'1.0.0');
  assert.equal(result.index[2].version,'2.0.0');
  for (const fileName of ['../unsafe.js','pin.js','OWN.js']) {
    assert.throws(()=>plan(local,[{key:'new', fileName}],[item('own')],[],()=>false));
  }
});

test('retired sources stay out of the catalog during daily sync', () => {
  const read = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  const {excluded, pinned} = read('scripts/upstream.json');
  const local = read('index.json');
  assert.deepEqual(excluded, ['happy', 'mh1234']);
  assert.ok(local.every(item => !excluded.includes(item.key)));
  const incoming = [...local, ...excluded.map(key => ({key, fileName: key + '.js'}))];
  const result = plan(local, incoming, [], pinned, () => false, excluded);
  assert.deepEqual(result.index, local);
  assert.ok(result.imports.every(item => !excluded.includes(item.key)));
});

test('pinned source updates never point back at the upstream repository', () => {
  const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const {pinned} = JSON.parse(read('scripts/upstream.json'));
  const index = JSON.parse(read('index.json'));
  for (const key of pinned) {
    const {fileName} = index.find(item => item.key === key);
    assert.ok(read(fileName).includes('gallhall/venerav-configs@main/' + fileName), key);
  }
});

test('Baozi refuses empty chapter ids before issuing a request', async () => {
  const baozi = source('baozi', 'Baozi', {});
  await assert.rejects(baozi.comic.loadEp('book', null), /章节编号/);
});

test('Baozi public fallback keeps the configured account origin', async () => {
  const seen = [];
  const b = source('baozi','Baozi',{get: async url => {
    seen.push(url);
    return {status: seen.length === 1 ? 403 : 200, body:'{"items":[]}'};
  }});
  b.loadSetting = () => null;
  await b.categoryComics.load('all','all',['all','all'],1);
  assert.equal(b.baseUrl, 'https://cn.bzmgcn.com');
  assert.equal(seen.length,2);
  assert.ok(seen[1].startsWith('https://cn.webmota.com/api/'));
  assert.ok(seen[1].endsWith('__amp_source_origin=https://cn.webmota.com'));
  b.loadSetting = key => key === 'domains' ? 'twmanga.com' : null;
  await b.publicPage('/comic/test');
  assert.equal(seen[2], 'https://cn.twmanga.com/comic/test');
});

test('public catalog requests identify Venera-V and ask for JSON', async () => {
  const md = source('manga_dex', 'MangaDex', {}, {
    APP: {version: 'test'}, fetch: (_, options) => options.headers,
  });
  const headers = await md.publicApi('https://api.mangadex.org/manga');
  assert.match(headers['User-Agent'], /^Venera-V\/test /);
  assert.equal(headers.Accept, 'application/json');
});

test('Jump keeps large episode IDs and only returns public main pages', async () => {
  const jump = source('shonen_jump_plus', 'ShonenJumpPlus', {}, {randomInt: () => 0});
  const id = '3269632237310729754';
  const product = {isPublic: true, pageStructure: {pages: [
    {type: 'main', src: 'https://example.org/page'},
    {type: 'ad', src: 'https://example.org/banner'},
  ]}};
  jump.publicEpisode = async ep => {
    assert.equal(ep, id);
    return {product};
  };
  const pages = await jump.comic.loadEp('web_1', 'web_' + id);
  assert.deepEqual([...pages.images], ['https://example.org/page']);
  product.isPublic = false;
  await assert.rejects(jump.comic.loadEp('web_1', 'web_' + id), /免费阅读/);
});

test('Walker waits for one anonymous session on cold start and never auto-rents', async () => {
  let ready, posts = 0;
  const gate = new Promise(resolve => { ready = resolve; });
  const c = source('comic_walker', 'ComicWalker', {
    get: async url => {
      if (url.startsWith('https://itunes.')) return {status:503};
      if (url.includes('/episodes/')) return {status:200, body:'{"plans":[{"type":"paid"}]}'};
      return {status:200, body:'{"resources":[{"id":"native","title":"test"}]}'};
    },
    post: async url => {
      assert.ok(url.endsWith('/v1/users'));
      posts++;
      await gate;
      return {status:200, body:'{"resources":{"access_token":"fixture"}}'};
    },
  });
  let token;
  c.saveData = (_, value) => { token = value; };
  c.loadData = () => token;
  const loading = c.init();
  const result = c.search.load('test', [], 1).then(r => {
    assert.equal(token, 'fixture');
    return r;
  });
  await new Promise(resolve => setImmediate(resolve));
  ready();
  await loading;
  assert.equal((await result).comics[0].id, 'native');
  await assert.rejects(c.comic.loadEp('native', '1'), /免费/);
  assert.equal(posts, 1);
});

test('CCC native free reader loads page batches once and renews expired sessions', async () => {
  let sessions = 0, batches = 0, now = 100;
  const images = sequence => [{sequence, url: 'https://storage.googleapis.com/img/' + sequence}];
  const c = source('ccc', 'CCC', {
    get: async () => ({status: 200, body: JSON.stringify({
      title: 'test', chapters: [
        {legacyId: 7, title: 'paid', access: {kind: 'paid'}},
        {legacyId: 5, title: 'first', access: {kind: 'free'}},
      ],
    })}),
    post: async (url, _, body) => {
      if (url.endsWith('/session')) {
        sessions++;
        return {status: 201, body: JSON.stringify({
          chapterId: '5', ticket: 'fixture', settings: {batchSize: 1},
          pages: [{sequence: 1}, {sequence: 2}],
          batch: {images: images(1), validForMs: 120000},
        })};
      }
      assert.equal(body.start, 2);
      batches++;
      return {status: 200, body: JSON.stringify({images: images(2)})};
    },
  }, {Date: {now: () => now}});
  const info = await c.comic.loadInfo('143');
  assert.deepEqual([...info.chapters.keys()], ['web_5']);
  const {images: pages} = await c.comic.loadEp('143', 'web_5');
  assert.equal(pages.length, 2);
  const read = () => c.comic.onImageLoad(pages[1], '143', 'web_5');
  assert.equal((await Promise.all([read(), read()]))[0].url, images(2)[0].url);
  assert.equal(batches, 1);
  now += 121000;
  await read();
  assert.equal(sessions, 2);
  await assert.rejects(c.comic.loadEp('web_143', 'web_home'), /章节编号/);
});

test('Ikmmh uses a fresh chapter response header for every batch over HTTP', async t => {
  const {createServer} = await import('node:http');
  const calls = [];
  const server = createServer(async (req, res) => {
    const chapter = req.url.match(/^\/chapter\/17\/(\d+)\.html$/)?.[1];
    if (chapter) {
      res.setHeader('X-MK-CTOK', 'fixture+/' + chapter + '=');
      return res.end('<html></html>');
    }
    if (req.url.startsWith('/pages/')) {
      res.setHeader('Content-Type', 'image/gif');
      return res.end(Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'));
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    const params = new URLSearchParams(body);
    const id = params.get('id');
    const offset = Number(params.get('offset'));
    if (req.url !== '/api/comic/read/pics' || req.method !== 'POST' ||
        req.headers.referer !== base + '/chapter/17/' + id + '.html' ||
        params.get('aid') !== '17' || params.get('limit') !== '10' ||
        params.get('ctok') !== 'fixture+/' + id + '=') {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    calls.push(id + ':' + offset);
    const total = id === '21' ? 23 : 2;
    const pic = Array.from({length: Math.min(10, total - offset)}, (_, i) =>
      ({pic: '/pages/' + id + '/' + (i + offset) + '.gif?v=a%2Bb'}));
    res.end(JSON.stringify({data:{total, pic}}));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  async function request(url, headers, body) {
    const r = await fetch(url, {method: body ? 'POST' : 'GET', headers, body});
    return {status:r.status, headers:Object.fromEntries(r.headers), body:await r.text()};
  }
  const c = source('ikmmh','Ikm',{
    get: request,
    post(url, headers, body, extra) {
      assert.equal(extra.maskDataInLog, true);
      return request(url, headers, body);
    },
  });
  c.loadSetting = () => base;
  c.init();
  const book = base + '/book/17/';
  await Promise.all(['21','22'].map(async id => {
    const chapter = base + '/chapter/17/' + id + '.html';
    const {images} = await c.comic.loadEp(book, chapter);
    assert.equal(images.length, id === '21' ? 23 : 2);
    for (const [i, image] of images.entries()) {
      const config = c.comic.onImageLoad(image, book, chapter);
      assert.equal(config.url, base + '/pages/' + id + '/' + i + '.gif?v=a%2Bb');
      assert.equal(config.headers.Referer, chapter);
      const r = await fetch(config.url, {headers:config.headers});
      assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,6).toString(), 'GIF89a');
    }
  }));
  assert.deepEqual(calls.sort(), ['21:0','21:10','21:20','22:0']);
});

test('Ikmmh fails closed on a denied chapter or an incomplete second batch', async () => {
  const book = 'https://www.ikmmh.com/book/17/';
  const ep = 'https://www.ikmmh.com/chapter/17/21.html';
  let denied = true, posts = 0;
  const c = source('ikmmh','Ikm',{
    get: async () => denied ? {status:403, body:'The region has been denied.'} :
      {status:200, headers:{'X-Mk-Ctok':'test-only'}, body:'<html></html>'},
    post: async () => ++posts === 1
      ? {status:200, body:JSON.stringify({code:1, data:{total:2, pic:[{pic:'/1.jpg'}]}})}
      : {status:403, body:'Forbidden'},
  });
  await assert.rejects(c.comic.loadEp(book, ep), /地区/);
  denied = false;
  await assert.rejects(c.comic.loadEp(book, 'https://other.invalid/chapter/17/21.html'), /不一致/);
  assert.equal(posts, 0);
  await assert.rejects(c.comic.loadEp(book, ep), /403/);
  assert.equal(posts, 2);
});

test('Ikmmh still reads legacy chapters with inline images', async () => {
  const c = source('ikmmh','Ikm',{
    get: async () => ({status:200, headers:{}, body:'<html></html>'}),
  }, {HtmlDocument:class {
    querySelectorAll(selector) {
      return selector === '.reader img' ? [1,2,3,4].map(i =>
        ({attributes:{src:'/pages/' + i + '.jpg'}})) : [];
    }
  }});
  const result = await c.comic.loadEp('https://www.ikmmh.com/book/17/', 'https://www.ikmmh.com/chapter/17/21.html');
  assert.equal(result.images.length, 4);
});

test('Picacg selects deferred loading by numeric client version', async () => {
  for (const appVersion of ['3.7.5','3.7.5+1','3.7.10','3.10.0','4.0.0','3.7.4','3.6.9',undefined]) {
    const p = source('picacg','Picacg',{
      get: async () => ({status:200, body:JSON.stringify({data:{comics:[{_id:'a', thumb:{}, totalLikes:99}]}})}),
    }, {appVersion});
    p.isLogged = true;
    p.buildHeaders = () => ({});
    let calls = 0;
    p.cardLikes = async () => { calls++; return 7; };
    const {comics} = await p.explore[2].load(1);
    const legacy = !appVersion || ['3.7.4','3.6.9'].includes(appVersion);
    assert.equal(calls, legacy ? 1 : 0, appVersion);
    assert.equal(comics[0].description, legacy ? '7 likes' : '', appVersion);
    if (!legacy) assert.equal(await p.comic.loadLikes('a'), 7);
  }
});

test('Picacg legacy page caps requests, deduplicates and isolates failures', async () => {
  let active = 0, peak = 0;
  const calls = [];
  const p = source('picacg','Picacg',{
    sendRequest: async (_, url) => {
      const id = url.split('/').pop();
      calls.push(id);
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      if (id === '2') return {status:503};
      return {status:200, body:JSON.stringify({data:{comic:{likesCount:Number(id)}}})};
    },
  }, {appVersion:'3.7.4'});
  p.isLogged = true;
  p.loadData = () => 'valid';
  p.buildHeaders = () => ({});
  const list = Array.from({length:14}, (_,i) => ({_id:String(i),thumb:{},totalLikes:999}));
  const cards = await p.parseComics([{...list[0],likesCount:0},list[1],...list]);
  assert.equal(peak,3);
  assert.equal(calls.length,12);
  assert.equal(new Set(calls).size,12);
  assert.deepEqual(Array.from(cards,c=>c.description), [
    '0 likes','1 likes','0 likes','1 likes','','3 likes','4 likes','5 likes',
    '6 likes','7 likes','8 likes','9 likes','10 likes','11 likes','','',
  ]);
  calls.length = 0;
  await p.parseComics(list);
  assert.deepEqual(calls,['2','12','13']);
});

test('Picacg legacy cache respects zero, expiry, explicit counts and like changes', async () => {
  let now = 0, calls = 0;
  const p = source('picacg','Picacg',{post: async () => ({status:200})},
    {appVersion:'3.7.3',Date:{now:()=>now}});
  p.isLogged = true;
  p.buildHeaders = () => ({});
  p.cardLikes = async () => calls++;
  const card = {_id:'a',thumb:{}};
  const load = async () => (await p.parseComics([card]))[0].description;
  assert.equal(await load(),'0 likes');
  assert.equal(await load(),'0 likes');
  now += 300000;
  assert.equal(await load(),'1 likes');
  now += 300000;
  assert.equal(await load(),'1 likes');
  assert.equal((await p.parseComics([{...card,likesCount:0}]))[0].description,'0 likes');
  await p.comic.likeComic('a',true);
  assert.equal(await load(),'2 likes');
  now += 1800000;
  assert.equal(await load(),'3 likes');
});

function rankingSource(appVersion, size = 40) {
  const requests = [], details = [];
  const p = source('picacg', 'Picacg', {
    get: async url => {
      requests.push(url);
      const generation = requests.length;
      const comics = Array.from({length:size}, (_, i) => ({
        _id: generation + '-' + i, thumb:{}, totalLikes:999,
      }));
      return {status:200, body:JSON.stringify({data:{comics}})};
    },
  }, {appVersion});
  p.isLogged = true;
  p.buildHeaders = () => ({});
  p.cardLikes = async id => { details.push(id); return Number(id.split('-')[1]); };
  return {p, requests, details};
}

test('Picacg legacy charts look up only the requested 12, including a short last page', async () => {
  for (const option of ['H24','D7','D30']) {
    const {p, requests, details} = rankingSource('3.7.3');
    const load = page => p.categoryComics.ranking.load(option, page);
    for (const page of [1,2,3,4,5]) {
      const {comics,maxPage} = await load(page);
      assert.equal(maxPage,4);
      assert.equal(comics.length,[12,12,12,4,0][page-1]);
      assert.equal(details.length,Math.min(page*12,40));
      for (const [i,card] of comics.entries()) {
        const rank = (page-1)*12 + i;
        assert.equal(card.id,'1-'+rank);
        assert.equal(card.description,rank+' likes');
      }
    }
    assert.equal(requests.length,1);
    assert.ok(requests[0].endsWith('tt='+option+'&ct=VC'));
    assert.equal((await load(1)).comics[0].id,'2-0');
  }
});

test('Picacg exploration and category keep separate legacy rankings', async () => {
  const {p,requests} = rankingSource('3.7.4',24);
  const category = p.categoryComics.ranking.load;
  const first = await category('H24',1);
  assert.equal(first.maxPage,2);
  for (const chart of p.explore.slice(2,5)) await chart.load(1);
  assert.equal((await category('H24',2)).comics[0].id,'1-12');
  for (const i of [2,3,4]) {
    assert.equal((await p.explore[i].load(2)).comics[0].id,i+'-12');
  }
  assert.equal(requests.length,4);
});

test('Picacg 3.7.5 keeps full charts and defers every missing count', async () => {
  const {p,details} = rankingSource('3.7.5');
  const result = await p.categoryComics.ranking.load('H24',1);
  assert.equal(result.maxPage,1);
  assert.equal(result.comics.length,40);
  for (const chart of p.explore.slice(2,5)) {
    const page = await chart.load(1);
    assert.equal(page.comics.length,40);
    assert.equal(page.maxPage,undefined);
  }
  assert.equal(details.length,0);
  assert.equal(await p.comic.loadLikes(result.comics[39].id),39);
});
