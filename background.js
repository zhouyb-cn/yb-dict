importScripts("md5.min.js");

// ===== 内存缓存 =====
const memoryCache = {};
const CACHE_KEY = "dict_cache";

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  handle(req.word).then(sendResponse);
  return true;
});

// ===== 主逻辑 =====
async function handle(word) {
  word = normalize(word);

  if (!isValidWord(word)) return null;

  // 内存缓存
  if (memoryCache[word]) return memoryCache[word];

  // 本地缓存
  const localCache = await getLocalCache();
  if (localCache[word]) {
    memoryCache[word] = localCache[word];
    return localCache[word];
  }

  const config = await getConfig();
  if (!config.appid) {
    return { phonetic: "", pos: "", meaning: "请先配置百度API" };
  }

  const [meaning, dict] = await Promise.all([
    translate(word, config),
    getDictDetail(word)
  ]);

  const result = {
    phonetic: dict.phonetic,
    pos: dict.pos,
    meaning: dict.pos ? dict.explain : meaning
  };

  memoryCache[word] = result;
  await saveToLocalCache(word, result);

  return result;
}

// ===== 工具 =====

function normalize(word) {
  return word
    .trim()
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "");
}

function isValidWord(word) {
  if (word.length < 3) return false;
  if (!/^[a-zA-Z]+$/.test(word)) return false;
  return true;
}

function getConfig() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["appid", "secret"], resolve);
  });
}

// ===== 缓存 =====

function getLocalCache() {
  return new Promise((resolve) => {
    chrome.storage.local.get([CACHE_KEY], (res) => {
      resolve(res[CACHE_KEY] || {});
    });
  });
}

function saveToLocalCache(word, data) {
  return new Promise((resolve) => {
    chrome.storage.local.get([CACHE_KEY], (res) => {
      const cache = res[CACHE_KEY] || {};
      cache[word] = data;
      chrome.storage.local.set({ [CACHE_KEY]: cache }, resolve);
    });
  });
}

// ===== 百度翻译 =====
async function translate(word, { appid, secret }) {
  const salt = Date.now().toString();
  const sign = md5(appid + word + salt + secret);

  const url = `https://fanyi-api.baidu.com/api/trans/vip/translate?q=${encodeURIComponent(
    word
  )}&from=en&to=zh&appid=${appid}&salt=${salt}&sign=${sign}`;

  const res = await fetch(url);
  const data = await res.json();

  return data.trans_result?.[0]?.dst || "";
}

// ===== 有道词典（音标 + 词性 + 释义）=====
async function getDictDetail(word) {
  try {
    const res = await fetch(`https://dict.youdao.com/jsonapi?q=${word}`);
    const data = await res.json();

    const wordData = data.ec?.word?.[0];

    // 音标
    const phone = wordData?.usphone || wordData?.ukphone || "";

    // 词性 + 释义
    const trs = wordData?.trs || [];

    let pos = "";
    let explain = "";

    if (trs.length > 0) {
      const first = trs[0]?.tr?.[0]?.l?.i?.[0] || "";

      // 解析：adj. beautiful
      const match = first.match(/^([a-z]+\.)\s*(.*)/i);

      if (match) {
        pos = match[1];      // adj.
        explain = match[2];  // beautiful
      } else {
        explain = first;
      }
    }

    return {
      phonetic: phone ? `/${phone}/` : "",
      pos,
      explain
    };
  } catch {
    return {
      phonetic: "",
      pos: "",
      explain: ""
    };
  }
}