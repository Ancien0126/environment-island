// guide-api.ts
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");

// src/config.ts
var YEAR_MIN = 2e3;
var YEAR_MAX = 2025;
var LAYERS = [
  { id: "fish.bay", name: "\u6C5F\u6E7E\u9C7C\u7FA4", region: "\u957F\u6C5F\u5E72\u6D41", icon: "fish", kind: "fish", file: "fish.bay.json", defaultVisible: true, range: [0, 3] },
  { id: "forest.slope", name: "\u5C71\u5761\u6797\u5730", region: "\u9655\u897F \xB7 \u5EF6\u5B89", icon: "tree", kind: "forest", file: "forest.slope.json", defaultVisible: true, range: [0, 1] },
  { id: "agri.terrace", name: "\u5761\u5730\u68AF\u7530", region: "\u7518\u8083 \xB7 \u5E84\u6D6A", icon: "terrace", kind: "terrace", file: "agri.terrace.json", defaultVisible: true, range: [0, 1] },
  { id: "air.qingdao", name: "\u7A7A\u6C14\u7070\u973E", region: "\u5C71\u4E1C \xB7 \u9752\u5C9B", icon: "air", kind: "air", file: "air.qingdao.json", defaultVisible: true }
];
var EXTENSIONS = [
  { id: "agri.erosion", label: "\u6C34\u571F\u4FDD\u6301", position: [-50, 11, -35], file: "agri_china_soil_erosion_annual" },
  { id: "agri.cereal", label: "\u8C37\u7269\u4EA7\u91CF", position: [19, 10, 23], file: "agri_cereal" },
  { id: "agri.fertilizer", label: "\u5316\u80A5\u7528\u91CF", position: [39, 8, 23], file: "agri_fertilizer" },
  { id: "agri.well", label: "\u534E\u5317\u5730\u4E0B\u6C34\u53D8\u5316", position: [-21, 4, 49], file: "agri_north_china_groundwater_monthly" },
  { id: "agri.film", label: "\u519C\u819C\u6B8B\u7559", position: [31, 7, 23], file: "agri_china_mulch_residue_samples" },
  { id: "agri.replenishment", label: "\u751F\u6001\u8865\u6C34", position: [-47, 3, 28], file: "agri_shijiazhuang_replenishment_monthly" }
];

// src/data.ts
var finite = (v) => typeof v === "number" && Number.isFinite(v);
function resolveYear(records, selectedYear) {
  if (!Number.isInteger(selectedYear)) throw new Error("\u5E74\u4EFD\u5FC5\u987B\u4E3A\u6574\u6570");
  const valid = records.filter((r) => finite(r.value)).sort((a, b) => a.year - b.year);
  const record = valid.filter((r) => r.year <= selectedYear).at(-1) ?? valid[0] ?? null;
  return { selectedYear, sourceYear: record?.year ?? null, record, fallback: !!record && record.year !== selectedYear };
}

// src/guide-reading.ts
function comparison(value, year, previous, up, down) {
  if (!previous || previous.value === null || year === previous.year) return "\u6682\u65F6\u6CA1\u6709\u66F4\u65E9\u7684\u5E74\u4EFD\u53EF\u4EE5\u6BD4\u4E00\u6BD4\u3002";
  if (value === previous.value) return "\u548C" + previous.year + "\u5E74\u7684\u8BB0\u5F55\u6301\u5E73\u3002";
  return "\u6BD4" + previous.year + "\u5E74\u7684\u8BB0\u5F55" + (value > previous.value ? up : down) + "\u3002";
}
var points = {
  "fish.bay": {
    scenery: "\u5618\uFF0C\u770B\u770B\u6C5F\u6E7E\u4E0A\u90A3\u5708\u5C0F\u6C34\u82B1\uFF01",
    cue: "\u6C5F\u6E7E\u3001\u6C34\u82B1\u3001\u9C7C\u5F71",
    tell: (v, y, p) => (y >= 2021 ? "\u957F\u6C5F\u91CD\u70B9\u6C34\u57DF\u5B9E\u884C\u5341\u5E74\u7981\u6E14\uFF0C\u9C7C\u513F\u6709\u66F4\u591A\u673A\u4F1A\u957F\u5927\u3001\u7E41\u6B96\u3002" : "\u7ED9\u6C34\u91CC\u7684\u9C7C\u7559\u51FA\u957F\u5927\u3001\u7E41\u6B96\u7684\u7A7A\u95F4\uFF0C\u6C5F\u6E7E\u624D\u4F1A\u6709\u751F\u673A\u3002") + "\u6C5F\u8C5A\u56DE\u6765\u5566\uFF0C\u6C5F\u6E7E\u53C8\u70ED\u95F9\u8D77\u6765\u5566\uFF01" + y + "\u5E74\uFF0C\u957F\u6C5F\u5E72\u6D41\u8FD9\u4E2A\u76D1\u6D4B\u70B9\u7684\u9C7C\u7C7B\u8D44\u6E90\u6307\u6807" + comparison(v, y, p, "\u9AD8\u4E86\u4E00\u4E9B", "\u4F4E\u4E86\u4E00\u4E9B")
  },
  "forest.slope": {
    scenery: "\u770B\uFF0C\u6EE1\u5761\u6811\u51A0\u6328\u5728\u4E00\u8D77\uFF0C\u771F\u60F3\u5728\u6811\u836B\u91CC\u6B47\u4E00\u4F1A\u513F\u3002",
    cue: "\u5C71\u5761\u3001\u6811\u51A0\u3001\u6811\u836B",
    tell: (v, y, p) => "\u5EF6\u5B89\u628A\u4E00\u4E9B\u9661\u5761\u8015\u5730\u8FD8\u7ED9\u6811\u6797\u548C\u8349\u5730\uFF0C\u8BA9\u6839\u987B\u5E2E\u5FD9\u7275\u4F4F\u9EC4\u571F\u3002" + y + "\u5E74\uFF0C\u5EF6\u5B89\u8FD9\u4E00\u5E26\u7684\u6797\u5730" + comparison(v, y, p, "\u5360\u5F97\u66F4\u591A\u4E86", "\u5360\u5F97\u66F4\u5C11\u4E86")
  },
  "agri.terrace": {
    scenery: "\u77A7\uFF0C\u5C71\u5761\u7ED9\u5E84\u7A3C\u642D\u4E86\u4E00\u5C42\u5C42\u53F0\u9636\uFF01",
    cue: "\u5C71\u5761\u3001\u7530\u57C2\u3001\u7530\u95F4\u53F0\u9636",
    tell: (v, y, p) => "\u5E84\u6D6A\u628A\u5761\u5730\u4FEE\u6210\u68AF\u7530\uFF0C\u4E0B\u96E8\u65F6\u7530\u57C2\u8BA9\u6C34\u8D70\u6162\u4E00\u70B9\uFF0C\u4E5F\u80FD\u5C11\u51B2\u8D70\u4E9B\u6CE5\u3002" + y + "\u5E74\uFF0C\u8FD9\u7247\u89C2\u6D4B\u533A\u91CC\u7684\u68AF\u7530" + comparison(v, y, p, "\u5360\u5F97\u66F4\u591A\u4E86", "\u5360\u5F97\u66F4\u5C11\u4E86")
  },
  "air.qingdao": {
    scenery: "\u6765\uFF0C\u966A\u6211\u62AC\u5934\u770B\u770B\u6D77\u8FB9\u7684\u5929\u7A7A\u3002",
    cue: "\u5929\u7A7A\u3001\u6D77\u5CB8\u3001\u8FDC\u5904\u7684\u8F6E\u5ED3",
    tell: (v, y, p) => (y >= 2013 ? "\u5C11\u70E7\u6563\u7164\u3001\u5C11\u8BA9\u5DE5\u5730\u626C\u5C18\uFF0C\u90FD\u662F\u6211\u56FD\u6CBB\u7406\u7EC6\u9897\u7C92\u6C61\u67D3\u7684\u529E\u6CD5\u3002" : "\u7A7A\u6C14\u91CC\u90A3\u4E9B\u7EC6\u5C0F\u9897\u7C92\uFF0C\u6709\u65F6\u4F1A\u628A\u8FDC\u5904\u7684\u8F6E\u5ED3\u906E\u5F97\u7070\u8499\u8499\u3002") + y + "\u5E74\uFF0C\u9752\u5C9B\u8FD1\u5730\u9762\u7A7A\u6C14\u91CC\u7684\u7EC6\u9897\u7C92" + comparison(v, y, p, "\u591A\u4E86\u4E00\u4E9B", "\u5C11\u4E86\u4E00\u4E9B")
  },
  "agri.erosion": {
    scenery: "\u4E0B\u96E8\u7684\u65F6\u5019\uFF0C\u6CE5\u571F\u4F1A\u4E0D\u4F1A\u8DDF\u7740\u6C34\u4E00\u8D77\u8DD1\u5440\uFF1F",
    cue: "\u96E8\u6C34\u3001\u5761\u5730\u3001\u6CE5\u571F\u3001\u8349\u6839",
    tell: (v, y, p) => "\u7ED9\u5761\u5730\u79CD\u8349\u3001\u4FEE\u7530\u57C2\uFF0C\u90FD\u662F\u6211\u56FD\u7559\u4F4F\u6CE5\u571F\u7684\u529E\u6CD5\u3002" + y + "\u5E74\uFF0C\u5168\u56FD\u7684\u6C34\u571F\u4FDD\u6301\u7387" + comparison(v, y, p, "\u63D0\u9AD8\u4E86", "\u964D\u4F4E\u4E86")
  },
  "agri.cereal": {
    scenery: "\u95FB\u5230\u4E86\u5417\uFF1F\u7530\u91CC\u6709\u8C37\u7269\u7684\u9999\u6C14\u3002",
    cue: "\u7530\u91CE\u3001\u8C37\u7A57\u3001\u8C37\u7C92",
    tell: (v, y, p) => "\u62A4\u597D\u8015\u5730\u3001\u628A\u6C34\u6D47\u5230\u4F5C\u7269\u9700\u8981\u7684\u5730\u65B9\uFF0C\u5E84\u7A3C\u624D\u6709\u6761\u4EF6\u957F\u597D\u3002" + y + "\u5E74\uFF0C\u5168\u56FD\u6536\u7684\u8C37\u7269" + comparison(v, y, p, "\u66F4\u591A\u4E86", "\u66F4\u5C11\u4E86")
  },
  "agri.fertilizer": {
    scenery: "\u5C0F\u82D7\u7684\u53F6\u5B50\u6652\u592A\u9633\uFF0C\u6839\u5728\u571F\u91CC\u627E\u517B\u5206\u3002",
    cue: "\u7530\u57C2\u3001\u5C0F\u82D7\u3001\u571F\u58E4",
    tell: (v, y, p) => "\u6D4B\u6D4B\u571F\u91CC\u7F3A\u4EC0\u4E48\uFF0C\u518D\u7ED9\u5E84\u7A3C\u914D\u80A5\uFF0C\u80FD\u5C11\u8865\u4E9B\u7528\u4E0D\u4E0A\u7684\u517B\u5206\u3002" + y + "\u5E74\uFF0C\u5168\u56FD\u519C\u7530\u7528\u7684\u6C2E\u3001\u78F7\u3001\u94BE\u80A5" + comparison(v, y, p, "\u6298\u5408\u517B\u5206\u66F4\u591A\u4E86", "\u6298\u5408\u517B\u5206\u66F4\u5C11\u4E86")
  },
  "agri.well": {
    scenery: "\u5F80\u6D1E\u5E95\u77A7\uFF0C\u90A3\u6761\u6C34\u7EBF\u8D34\u7740\u5CA9\u58C1\u5462\u3002",
    cue: "\u5CA9\u58C1\u3001\u6D1E\u5E95\u3001\u6C34\u7EBF",
    tell: (v, y, p) => (y >= 2014 ? "\u5C11\u62BD\u4E95\u6C34\uFF0C\u80FD\u7ED9\u5730\u4E0B\u6C34\u591A\u7559\u4E9B\u6062\u590D\u7684\u65F6\u95F4\u3002" : "\u5730\u4E0B\u7684\u6C34\u8981\u6162\u6162\u6E17\u8FDB\u53BB\uFF0C\u6C34\u4F4D\u8DDF\u7740\u8865\u7ED9\u548C\u7528\u6C34\u4E00\u8D77\u53D8\u3002") + y + "\u5E74\uFF0C\u534E\u5317\u5E73\u539F\u7684\u6D45\u5C42\u5730\u4E0B\u6C34\u5E73\u5747" + (v === 0 ? "\u63A5\u8FD1\u53C2\u8003\u6C34\u4F4D\u3002" : v > 0 ? "\u6BD4\u53C2\u8003\u6C34\u4F4D\u66F4\u4F4E\uFF0C\u79BB\u5730\u9762\u8FDC\u4E86\u4E9B\u3002" : "\u6BD4\u53C2\u8003\u6C34\u4F4D\u66F4\u9AD8\uFF0C\u79BB\u5730\u9762\u8FD1\u4E86\u4E9B\u3002") + (p && p.value !== null ? "\u548C" + p.year + "\u5E74\u7684\u8BB0\u5F55\u76F8\u6BD4\uFF0C\u57CB\u6DF1\u8DDD\u5E73" + (v > p.value ? "\u589E\u5927\u4E86\u3002" : v < p.value ? "\u51CF\u5C0F\u4E86\u3002" : "\u6CA1\u6709\u53D8\u5316\u3002") : "")
  },
  "agri.film": {
    scenery: "\u571F\u91CC\u90A3\u70B9\u8584\u8584\u7684\u4EAE\u5149\uFF0C\u53EF\u80FD\u662F\u5730\u819C\u788E\u7247\u54E6\u3002",
    cue: "\u571F\u5757\u3001\u5730\u819C\u788E\u7247\u3001\u7530\u5784",
    tell: (v, y, p) => y + "\u5E74\u91C7\u7684\u4E00\u4E9B\u519C\u7530\u571F\u6837\u91CC\uFF0C" + (v > 0 ? "\u8FD8\u80FD\u627E\u5230\u7528\u8FC7\u7684\u5730\u819C\u3002" : "\u6B8B\u819C\u7684\u4E2D\u95F4\u6C34\u5E73\u5F88\u4F4E\u3002") + (p && p.value !== null ? "\u548C" + p.year + "\u5E74\u7684\u8BB0\u5F55\u76F8\u6BD4\uFF0C\u6B8B\u819C\u4E2D\u4F4D\u6570" + (v > p.value ? "\u9AD8\u4E86\u4E00\u4E9B\u3002" : v < p.value ? "\u4F4E\u4E86\u4E00\u4E9B\u3002" : "\u5DEE\u4E0D\u591A\u3002") : "") + "\u6536\u5B8C\u5E84\u7A3C\uFF0C\u8D81\u5730\u819C\u8FD8\u6CA1\u788E\u5C31\u5377\u8D77\u6765\u96C6\u4E2D\u56DE\u6536\uFF0C\u571F\u91CC\u5C31\u80FD\u5C11\u7559\u4E9B\u788E\u7247\u3002"
  },
  "agri.replenishment": {
    scenery: "\u542C\uFF0C\u6C34\u987A\u7740\u6E20\u5F80\u6CB3\u91CC\u6D41\u5462\u3002",
    cue: "\u6C34\u6E20\u3001\u6CB3\u9053\u3001\u6D45\u6EE9",
    tell: (v, y, p) => "\u77F3\u5BB6\u5E84" + y + "\u5E74\u7ED9\u6CB3\u6E56\u8865\u7684\u6C34" + comparison(v, y, p, "\u66F4\u591A\u4E86", "\u66F4\u5C11\u4E86") + "\u751F\u6001\u8865\u6C34\uFF0C\u4E0D\u4EC5\u53EF\u4EE5\u589E\u52A0\u6C34\u4F53\u81EA\u51C0\u80FD\u529B\u3001\u7F13\u89E3\u6C34\u4F53\u6C61\u67D3\uFF0C\u8FD8\u5177\u6709\u6062\u590D\u6C34\u751F\u6001\u7CFB\u7EDF\u3001\u7EF4\u62A4\u751F\u7269\u591A\u6837\u6027\u548C\u8C03\u8282\u5C40\u90E8\u6C14\u5019\u3001\u51CF\u8F7B\u57CE\u5E02\u70ED\u5C9B\u6548\u5E94\u7B49\u91CD\u8981\u4F5C\u7528\u3002"
  }
};
var GUIDE_UNAVAILABLE = "\u8FD9\u91CC\u7684\u53D8\u5316\uFF0C\u7B49\u6211\u770B\u6E05\u695A\u4E86\u518D\u8BB2\u7ED9\u4F60\u542C\u3002";
function guideReading(id, year, data) {
  const point = points[id];
  if (!point || !data || typeof data !== "object") return null;
  let records = [];
  if ("records" in data && Array.isArray(data.records)) records = data.records;
  else if (id in data) {
    const values = data[id];
    if (values && typeof values === "object") records = Object.entries(values).map(([y, value]) => ({ year: Number(y), value }));
  }
  const valid = records.filter((r) => Number.isInteger(r?.year) && typeof r.value === "number" && Number.isFinite(r.value)).sort((a, b) => a.year - b.year);
  const current = resolveYear(valid, year).record;
  if (!current || current.value === null) return null;
  const previous = valid.filter((record) => record.year < current.year).at(-1) ?? null;
  return { scenery: point.scenery, cue: point.cue, detail: point.tell(current.value, current.year, previous) };
}
function guideDataPath(id) {
  const layer = LAYERS.find((l) => l.id === id);
  if (layer) return "data/" + layer.file;
  return EXTENSIONS.some((l) => l.id === id) ? "observations/island-annual.json" : null;
}

// guide-api.ts
function readSceneDialogue(content, cue, fact) {
  if (typeof content !== "string") return null;
  try {
    const { line } = JSON.parse(content);
    if (typeof line !== "string") return null;
    const normalized = line.replace(/\s/g, "");
    const sentenceCount = (normalized.match(/[。！？]/g) ?? []).length;
    if (normalized.length < 90 || normalized.length > 360 || sentenceCount < 4 || sentenceCount > 9) return null;
    if (!normalized.includes(fact.replace(/\s/g, ""))) return null;
    if (!cue.split("\u3001").some((word) => normalized.includes(word))) return null;
    if (/https?:|来源：|来源是|虚构|我无法/.test(normalized)) return null;
    return normalized;
  } catch {
    return null;
  }
}
function guideApi(key) {
  const cache = /* @__PURE__ */ new Map();
  const handler = async (req, res) => {
    const reply = (line, ai = false) => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ line, ai }));
    };
    if (req.method !== "POST" || req.headers["sec-fetch-site"] === "cross-site" || req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
      res.statusCode = 403;
      res.end();
      return;
    }
    const url = new URL(req.url ?? "/", "http://localhost"), id = url.searchParams.get("id") ?? "", year = Number(url.searchParams.get("year"));
    const path = guideDataPath(id);
    if (!path || !Number.isInteger(year) || year < YEAR_MIN || year > YEAR_MAX) {
      res.statusCode = 400;
      res.end();
      return;
    }
    const tag = id + "/" + year, cached = cache.get(tag);
    if (cached) {
      reply(cached, true);
      return;
    }
    let fallback = GUIDE_UNAVAILABLE;
    try {
      const reading = guideReading(id, year, JSON.parse((0, import_node_fs.readFileSync)((0, import_node_path.resolve)("public", path), "utf8")));
      if (!reading) {
        reply(fallback);
        return;
      }
      const { scenery, cue, detail } = reading;
      fallback = scenery + detail;
      if (!key) {
        reply(fallback);
        return;
      }
      const upstream = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12e3),
        body: JSON.stringify({ model: "deepseek-flash", max_tokens: 420, thinking: { type: "disabled" }, response_format: { type: "json_object" }, messages: [
          { role: "system", content: '\u4F60\u662F\u751F\u6001\u5C0F\u5C9B\u91CC\u6D3B\u6CFC\u3001\u7EC6\u5FC3\u7684\u5C0F\u72D0\u72F8\uFF0C\u6B63\u966A\u73A9\u5BB6\u8D70\u8FD1\u4E00\u4E2A\u573A\u666F\u3002\u8BF7\u7528\u81EA\u7136\u3001\u6709\u753B\u9762\u611F\u7684\u4E2D\u6587\u5199\u4E00\u6BB5 4 \u5230 6 \u53E5\u3001\u7EA6 110 \u5230 180 \u4E2A\u6C49\u5B57\u7684\u73B0\u573A\u8BB2\u89E3\uFF0C\u8F93\u51FA JSON {"line":"\u5B8C\u6574\u5BF9\u8BDD"}\u3002\u5F00\u5934\u8981\u7ED3\u5408\u773C\u524D\u573A\u666F\uFF0C\u53E5\u5F0F\u548C\u8BED\u6C14\u8981\u968F\u4E3B\u9898\u3001\u5E74\u4EFD\u53D8\u5316\uFF0C\u907F\u514D\u5957\u7528\u56FA\u5B9A\u62DB\u547C\u3002\u628A\u7528\u6237\u63D0\u4F9B\u7684\u4E8B\u5B9E\u53E5\u539F\u6837\u5B8C\u6574\u5730\u653E\u8FDB\u5BF9\u8BDD\u4E00\u6B21\uFF0C\u5E74\u4EFD\u3001\u6BD4\u8F83\u5BF9\u8C61\u3001\u53D8\u5316\u65B9\u5411\u90FD\u5FC5\u987B\u4FDD\u7559\u3002\u56F4\u7ED5\u7ED9\u51FA\u7684\u6CBB\u7406\u65B9\u6CD5\u548C\u89C2\u6D4B\u53D8\u5316\u89E3\u91CA\u4E3A\u4EC0\u4E48\u503C\u5F97\u5F00\u5FC3\uFF0C\u4F46\u4E0D\u80FD\u628A\u65F6\u95F4\u4E0A\u7684\u540C\u65F6\u53D8\u5316\u5199\u6210\u5DF2\u8BC1\u5B9E\u7684\u56E0\u679C\uFF0C\u4E0D\u80FD\u589E\u52A0\u672A\u63D0\u4F9B\u7684\u4E8B\u5B9E\u3001\u6570\u5B57\u3001\u5730\u70B9\u3001\u653F\u7B56\u6216\u627F\u8BFA\u3002\u53EF\u4EE5\u5199\u5C0F\u72D0\u72F8\u7684\u52A8\u4F5C\u3001\u597D\u5947\u548C\u9080\u8BF7\u3002\u4E0D\u8981\u8BF4\u6570\u636E\u6765\u6E90\u3002' },
          { role: "user", content: "\u773C\u524D\u573A\u666F\u8BCD\uFF1A" + cue + "\n\n\u5F53\u5E74\u89C2\u6D4B\u4E8B\u5B9E\uFF08\u8BF7\u9010\u5B57\u4FDD\u7559\uFF09\uFF1A" + detail + "\n\n\u8BF7\u8BA9\u73A9\u5BB6\u542C\u51FA\u8FD9\u4E2A\u5B9E\u9645\u89C2\u6D4B\u5E74\u4EFD\u4E0E\u4E0A\u6B21\u8BB0\u5F55\u7684\u5DEE\u5F02\uFF0C\u5199\u51FA\u5B8C\u6574\u3001\u81EA\u7136\u3001\u6709\u7EC6\u8282\u7684\u72D0\u72F8\u8BB2\u89E3\u3002" }
        ] })
      });
      if (!upstream.ok) {
        reply(fallback);
        return;
      }
      const line = readSceneDialogue((await upstream.json()).choices?.[0]?.message?.content, cue, detail);
      if (!line) {
        reply(fallback);
        return;
      }
      cache.set(tag, line);
      reply(line, true);
    } catch {
      reply(fallback);
    }
  };
  return { name: "island-guide", configureServer(s) {
    s.middlewares.use("/api/guide", handler);
  }, configurePreviewServer(s) {
    s.middlewares.use("/api/guide", handler);
  } };
}

// <stdin>
var import_node_http = require("node:http");
guideApi(process.env.DEEPSEEK_API_KEY).configureServer({ middlewares: { use(path, handler) {
  (0, import_node_http.createServer)((req, res) => {
    const u = new URL(req.url, "http://localhost");
    if (u.pathname !== path) return res.writeHead(404).end();
    req.url = "/" + u.search;
    handler(req, res, () => res.writeHead(404).end()).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  }).listen(43183, "127.0.0.1");
} } });
