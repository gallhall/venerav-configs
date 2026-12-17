// Run with node --test scripts/comment-emotes.test.cjs
const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const vm = require("node:vm")

function parser(name) {
    const code = fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8")
    const className = code.match(/class (\w+) extends ComicSource/)[1]
    const Source = vm.runInNewContext(code + ";" + className, { ComicSource: class {} })
    return Object.assign(Object.create(Source.prototype), { baseUrl: "https://example.org" })
}

// Match the HtmlElement children/nodes API without a browser or network.
function element(localName, attributes, ...parts) {
    return {
        localName, attributes,
        children: parts.filter(p => typeof p !== "string"),
        nodes: parts.map(p => typeof p === "string" ? { type: "text", text: p } : { type: "element" }),
    }
}

for (const name of ["hanime1", "hanime1_comics"]) {
    const source = parser(name)
    test(name + " preserves inline order, distinct stickers and photo attachments", () => {
        const body = source.commentBody(element("div", {},
            "A", element("img", { src: "/emoji/1.png", alt: "cat" }),
            element("br", {}), element("b", {}, "B",
                element("img", { "data-src": "//example.org/sticker/2.gif", alt: "cat" })),
            element("img", { src: "/photo.jpg" })))
        assert.equal(body.content, 'A[cat]\nB[表情1]<img src="https://example.org/photo.jpg">')
        assert.equal(body.emotes["[cat]"].url, "https://example.org/emoji/1.png")
        assert.equal(body.emotes["[表情1]"].size, 44)
    })

    test(name + " ignores scripts and preserves labels for broken images", () => {
        const body = source.commentBody(element("div", {},
            element("script", {}, "bad"), element("img", { src: "file:///bad", alt: "[cat]" })))
        assert.equal(body.content, "[cat]")
        assert.equal(Object.keys(body.emotes).length, 0)
    })
}

test("Pixiv keeps unknown codes, identifiers and stamp-only comments", () => {
    const source = parser("pixiv_token")
    const row = source.mapPixivComment({ id: 5, comment: "(heart)(cry)(unknown)", has_replies: true })
    assert.equal(row.id, "5")
    assert.equal(row.replyCount, 1)
    assert.equal(row.content, "(heart)(cry)(unknown)")
    assert.match(row.emotes["(heart)"], /\/501\.png$/)
    assert.match(row.emotes["(cry)"], /\/108\.png$/)
    assert.equal(row.emotes["(unknown)"], undefined)
    const stamp = source.mapPixivComment({ stamp: { stamp_url: "https://example.org/cat.png" } })
    assert.match(stamp.content, /data-emote="\[贴纸\]".*src="https:\/\/example.org\/cat.png"/)
    assert.equal(source.mapPixivComment({ stampLink: "file:///bad" }).content, "[表情]")
})
