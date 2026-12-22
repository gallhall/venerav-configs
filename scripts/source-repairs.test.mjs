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

for (const [file, name, comic, ep, url] of [
  ['ccc', 'CCC', 'web_143', 'web_home', 'https://www.creative-comic.tw/zh/comics/143'],
  ['comic_walker', 'ComicWalker', 'web_KC_3_S', 'web_KC_7_E',
    'https://comic-walker.com/detail/KC_3_S/episodes/KC_7_E'],
]) {
  test(file + ' web chapters only open the official site after confirmation', async () => {
    let buttons, opened;
    const s = source(file, name, {}, {UI: {
      showDialog: (_, __, actions) => { buttons = actions; },
      launchUrl: target => { opened = target; },
    }});
    await assert.rejects(s.comic.loadEp(comic, '../invalid'), /章节编号/);
    await assert.rejects(s.comic.loadEp('web_../invalid', ep), /作品编号/);
    await s.comic.loadEp(comic, ep);
    buttons[0].callback();
    assert.equal(opened, undefined);
    buttons[1].callback();
    assert.equal(opened, url);
  });
}
