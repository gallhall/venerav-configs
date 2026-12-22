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
    ComicSource, Comic: Record, ComicDetails: Record, Network, ...globals,
  });
}

test('Picacg list and details agree even with zero placeholders', async () => {
  const comic = {thumb:{}, _creator:{}, updated_at:0, totalLikes:'42', likesCount:0};
  const p = source('picacg', 'Picacg', {
    get: async () => ({status:200, body:JSON.stringify({
      data:{comic, eps:{pages:1, docs:[]}, comics:[]},
    })}),
  });
  p.buildHeaders = () => ({});
  assert.equal(p.parseComic(comic).description, '42 likes');
  assert.equal((await p.comic.loadInfo('sample')).likesCount, 42);
  assert.equal(p.likeCount({likesCount:33,totalLikes:0}),33);
  assert.equal(p.likeCount({likesCount:0}),0);
  assert.equal(p.likeCount({}),null);
  assert.equal(p.parseComic({thumb:{}}).description, '');
  assert.equal(p.parseComic({thumb:{},totalLikes:0,likesCount:0}).description, '0 likes');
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
