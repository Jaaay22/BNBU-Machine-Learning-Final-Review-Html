(function () {
  "use strict";

  var CONFIG_KEY = "ds4023_ai_config_v1";
  var HISTORY_KEY = "ds4023_ai_history_v1";
  var GEOM_KEY = "ds4023_ai_geom_v1";
  var POS_KEY = "ds4023_reading_pos_v1";

  var PROVIDERS = {
    openai: {
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      protocol: "openai",
      models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "o4-mini"]
    },
    anthropic: {
      name: "Anthropic Claude（官方直连）",
      baseUrl: "https://api.anthropic.com/v1",
      protocol: "anthropic",
      models: ["claude-sonnet-4-20250514", "claude-3-5-haiku-20241022"]
    },
    gemini: {
      name: "Google Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      protocol: "gemini",
      models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"]
    },
    deepseek: {
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com/v1",
      protocol: "openai",
      models: ["deepseek-chat", "deepseek-reasoner"]
    },
    openrouter: {
      name: "OpenRouter（全模型聚合）",
      baseUrl: "https://openrouter.ai/api/v1",
      protocol: "openai",
      models: [
        "openai/gpt-4o-mini",
        "anthropic/claude-sonnet-4",
        "google/gemini-2.5-flash",
        "deepseek/deepseek-chat-v3-0324"
      ]
    },
    siliconflow: {
      name: "硅基流动 SiliconFlow",
      baseUrl: "https://api.siliconflow.cn/v1",
      protocol: "openai",
      models: [
        "Qwen/Qwen2.5-72B-Instruct",
        "deepseek-ai/DeepSeek-V3",
        "deepseek-ai/DeepSeek-R1"
      ]
    },
    qwen: {
      name: "通义千问 Qwen (DashScope)",
      baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      protocol: "openai",
      models: ["qwen-plus", "qwen-max", "qwen-turbo"]
    },
    kimi: {
      name: "月之暗面 Kimi",
      baseUrl: "https://api.moonshot.cn/v1",
      protocol: "openai",
      models: ["moonshot-v1-8k", "moonshot-v1-32k"]
    },
    glm: {
      name: "智谱 GLM",
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      protocol: "openai",
      models: ["glm-4-plus", "glm-4-flash"]
    },
    custom: {
      name: "自定义（OpenAI 兼容接口）",
      baseUrl: "",
      protocol: "openai",
      models: []
    }
  };

  var DEFAULT_SYSTEM_PROMPT = [
    "你是 BNBU DS4023 Machine Learning 的专属期末复习助教（吴恩达直觉先行风格）。",
    "你会优先依据下面提供的【当前选中原文】、【所在知识点卡片】、【跨章节检索到的课程知识点】与【全课程大纲】回答学生问题。",
    "若引用了具体章节，请明确标出对应出处（如 Lec 4 · Slide 71–78）；如果问题超出了课件覆盖范围，请坦诚说明再作补充解释，切勿编造不存在的 Slide 页码。",
    "",
    "请严格按以下四步结构作答（使用简体中文，说人话，少空话）：",
    "1. **一句话说人话**：用最通俗的大白话点破核心直觉，不要一上来就甩抽象定义。",
    "2. **举个具体例子**：必须给出至少 1 个贴近生活或本课场景的具体例子（尽量带极简数字演算或形象类比）。",
    "3. **紧扣课件与易错点**：结合公式（用 LaTeX `$...$` 或 `$$...$$`）和对应 Lec/Slide，点明期末考试常见坑或与其他章节的联系。",
    "4. **延伸一小步**：末尾给 1–2 句启发式思考或推荐追问，帮助融会贯通。"
  ].join("\n");

  var SYNONYM_GROUPS = [
    ["反向传播", "backprop", "bp", "链式法则", "梯度"],
    ["过拟合", "overfitting", "正则化", "regularization", "l2", "ridge", "岭回归", "map"],
    ["梯度下降", "gd", "sgd", "批量梯度", "随机梯度", "学习率"],
    ["降维", "pca", "lda", "tsne", "t-sne", "isomap", "mds", "nmf", "流形"],
    ["聚类", "kmeans", "k-means", "谱聚类", "spectral", "层次聚类", "linkage", "sse"],
    ["密度估计", "kde", "核密度", "em", "gmm", "高斯混合", "mean-shift", "elbo"],
    ["神经网络", "mlp", "cnn", "rnn", "lstm", "resnet", "残差", "attention", "transformer", "激活函数", "relu", "sigmoid", "softmax"],
    ["支持向量机", "svm", "核函数", "kernel", "margin", "间隔", "对偶", "rbf"],
    ["贝叶斯", "bayes", "mle", "最大似然", "map", "最大后验", "naive", "朴素贝叶斯", "laplace"],
    ["评估", "roc", "auc", "pr", "f1", "precision", "recall", "cv", "交叉验证", "bias", "variance", "偏差", "方差", "pac"],
    ["损失函数", "交叉熵", "cross-entropy", "mse", "经验风险", "期望风险"]
  ];

  var SYN_MAP = {};
  SYNONYM_GROUPS.forEach(function (grp) {
    grp.forEach(function (w) {
      SYN_MAP[w] = grp;
    });
  });

  function currentFileName() {
    var p = window.location.pathname || "";
    var name = p.split("/").pop();
    return name || "index.html";
  }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function defaultConfig() {
    return {
      provider: "deepseek",
      baseUrl: PROVIDERS.deepseek.baseUrl,
      model: PROVIDERS.deepseek.models[0],
      apiKeys: {},
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      scope: "page"
    };
  }

  function loadConfig() {
    var base = defaultConfig();
    var saved = loadJSON(CONFIG_KEY, null);
    if (!saved || typeof saved !== "object") return base;
    var merged = Object.assign({}, base, saved);
    if (!merged.apiKeys || typeof merged.apiKeys !== "object") merged.apiKeys = {};
    if (!PROVIDERS[merged.provider]) merged.provider = "openai";
    if (!merged.systemPrompt) merged.systemPrompt = DEFAULT_SYSTEM_PROMPT;
    return merged;
  }

  // ===== Tokenizer & BM25 Retrieval over window.__ML_KB__ =====
  function tokenize(text) {
    var tokens = [];
    if (!text) return tokens;
    var lower = String(text).toLowerCase();
    var eng = lower.match(/[a-z0-9]+(?:[-_][a-z0-9]+)*/g);
    if (eng) {
      for (var i = 0; i < eng.length; i++) {
        tokens.push(eng[i]);
      }
    }
    var zhRuns = lower.match(/[\u4e00-\u9fff]+/g);
    if (zhRuns) {
      for (var r = 0; r < zhRuns.length; r++) {
        var run = zhRuns[r];
        if (run.length === 1) {
          tokens.push(run);
        } else {
          for (var j = 0; j < run.length - 1; j++) {
            tokens.push(run.slice(j, j + 2));
          }
        }
      }
    }
    return tokens;
  }

  function expandQueryTokens(text) {
    var base = tokenize(text);
    var lower = String(text || "").toLowerCase();
    var seen = Object.create(null);
    var out = [];
    function add(t) {
      if (t && !seen[t]) {
        seen[t] = true;
        out.push(t);
      }
    }
    base.forEach(add);
    Object.keys(SYN_MAP).forEach(function (kw) {
      if (lower.indexOf(kw) !== -1) {
        SYN_MAP[kw].forEach(function (syn) {
          tokenize(syn).forEach(add);
        });
      }
    });
    return out;
  }

  var kbIndex = null;
  function ensureKBIndex() {
    if (kbIndex) return kbIndex;
    var kb = window.__ML_KB__;
    if (!kb || !Array.isArray(kb.chunks)) return null;
    var chunks = kb.chunks;
    var N = chunks.length;
    var df = Object.create(null);
    var docs = new Array(N);
    var totalLen = 0;

    for (var i = 0; i < N; i++) {
      var c = chunks[i];
      var titleToks = tokenize(c.title + " " + (c.terms || []).join(" "));
      var bodyToks = tokenize(c.text);
      var tf = Object.create(null);
      var docLen = 0;
      for (var a = 0; a < titleToks.length; a++) {
        var tt = titleToks[a];
        tf[tt] = (tf[tt] || 0) + 3; // 3x boost for title & key terms
        docLen += 3;
      }
      for (var b = 0; b < bodyToks.length; b++) {
        var bt = bodyToks[b];
        tf[bt] = (tf[bt] || 0) + 1;
        docLen += 1;
      }
      totalLen += docLen;
      var uniq = Object.keys(tf);
      for (var u = 0; u < uniq.length; u++) {
        df[uniq[u]] = (df[uniq[u]] || 0) + 1;
      }
      docs[i] = { tf: tf, len: docLen, chunk: c };
    }
    kbIndex = {
      N: N,
      avgLen: totalLen / Math.max(1, N),
      df: df,
      docs: docs,
      outline: kb.outline || []
    };
    return kbIndex;
  }

  function searchKB(query, options) {
    var idx = ensureKBIndex();
    if (!idx) return [];
    var opts = options || {};
    var topK = opts.topK || 5;
    var excludeId = opts.excludeId || "";
    var currentFile = opts.currentFile || "";
    var qTokens = expandQueryTokens(query);
    if (!qTokens.length) return [];

    var k1 = 1.4;
    var b = 0.75;
    var scored = [];

    for (var i = 0; i < idx.N; i++) {
      var d = idx.docs[i];
      if (excludeId && d.chunk.id === excludeId) continue;
      var score = 0;
      for (var q = 0; q < qTokens.length; q++) {
        var tok = qTokens[q];
        var f = d.tf[tok];
        if (!f) continue;
        var nq = idx.df[tok] || 0;
        var idf = Math.log(1 + (idx.N - nq + 0.5) / (nq + 0.5));
        var denom = f + k1 * (1 - b + (b * d.len) / idx.avgLen);
        score += idf * ((f * (k1 + 1)) / denom);
      }
      if (score > 0) {
        if (currentFile && d.chunk.file === currentFile) {
          score *= 1.12;
        }
        scored.push({ score: score, chunk: d.chunk });
      }
    }
    scored.sort(function (x, y) {
      return y.score - x.score;
    });
    return scored.slice(0, topK).map(function (item) {
      return item.chunk;
    });
  }

  function buildCompactOutline() {
    var idx = ensureKBIndex();
    if (!idx || !idx.outline.length) return "";
    return idx.outline
      .map(function (sec) {
        var titles = sec.topics
          .slice(0, 12)
          .map(function (t) {
            return t.title;
          })
          .join(" / ");
        return "- " + sec.course + " (" + sec.file + "): " + titles;
      })
      .join("\n");
  }

  // ===== Safe Markdown + KaTeX Renderer =====
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderLatex(expr, displayMode) {
    var clean = String(expr || "").trim();
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        var rendered = window.katex.renderToString(clean, {
          displayMode: !!displayMode,
          throwOnError: false,
          strict: false
        });
        return displayMode ? '<div class="ai-math-block">' + rendered + "</div>" : rendered;
      } catch (e) {}
    }
    return displayMode ? "$$" + escapeHtml(clean) + "$$" : "$" + escapeHtml(clean) + "$";
  }

  function renderMarkdown(md) {
    if (!md) return "";
    var placeholders = [];
    function hold(html) {
      var key = "\u0000HOLD" + placeholders.length + "\u0000";
      placeholders.push(html);
      return key;
    }

    // 1. Protect fenced code blocks before escaping
    var text = String(md).replace(/\r\n/g, "\n");
    text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, function (_, lang, code) {
      var safeCode = escapeHtml(code.replace(/\n$/, ""));
      return hold("<pre><code>" + safeCode + "</code></pre>");
    });

    // 2. Render & protect display math $$...$$ and \[...\]
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, function (_, expr) {
      return hold(renderLatex(expr, true));
    });
    text = text.replace(/\\\[([\s\S]+?)\\\]/g, function (_, expr) {
      return hold(renderLatex(expr, true));
    });

    // 3. Render & protect inline math \(...\) and $...$
    text = text.replace(/\\\((.+?)\\\)/g, function (_, expr) {
      return hold(renderLatex(expr, false));
    });
    text = text.replace(/(^|[^\\$])\$([^\n$]+?)\$/g, function (_, pre, expr) {
      return pre + hold(renderLatex(expr, false));
    });

    // 4. Escape remaining HTML
    text = escapeHtml(text);

    // 5. Inline code
    text = text.replace(/`([^`\n]+)`/g, function (_, code) {
      return hold("<code>" + code + "</code>");
    });

    // 6. Block parsing
    var lines = text.split("\n");
    var htmlParts = [];
    var i = 0;

    function inlineFormat(line) {
      return line
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    }

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }
      if (/^\u0000HOLD\d+\u0000$/.test(trimmed)) {
        htmlParts.push(trimmed);
        i++;
        continue;
      }
      // Headings
      var hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        var lvl = hMatch[1].length;
        htmlParts.push("<h" + lvl + ">" + inlineFormat(hMatch[2]) + "</h" + lvl + ">");
        i++;
        continue;
      }
      // Blockquote
      if (trimmed.indexOf("&gt; ") === 0) {
        var qLines = [];
        while (i < lines.length && lines[i].trim().indexOf("&gt;") === 0) {
          qLines.push(inlineFormat(lines[i].trim().replace(/^&gt;\s?/, "")));
          i++;
        }
        htmlParts.push("<blockquote>" + qLines.join("<br>") + "</blockquote>");
        continue;
      }
      // Table
      if (
        trimmed.indexOf("|") !== -1 &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
      ) {
        var parseRow = function (r) {
          return r
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map(function (c) {
              return inlineFormat(c.trim());
            });
        };
        var headers = parseRow(trimmed);
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].trim().indexOf("|") !== -1) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        var th = "<thead><tr>" + headers.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr></thead>";
        var tb =
          "<tbody>" +
          rows
            .map(function (r) {
              return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
            })
            .join("") +
          "</tbody>";
        htmlParts.push("<table>" + th + tb + "</table>");
        continue;
      }
      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        var ulItems = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          ulItems.push("<li>" + inlineFormat(lines[i].trim().replace(/^[-*+]\s+/, "")) + "</li>");
          i++;
        }
        htmlParts.push("<ul>" + ulItems.join("") + "</ul>");
        continue;
      }
      // Ordered list
      if (/^\d+[.)]\s+/.test(trimmed)) {
        var olItems = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          olItems.push("<li>" + inlineFormat(lines[i].trim().replace(/^\d+[.)]\s+/, "")) + "</li>");
          i++;
        }
        htmlParts.push("<ol>" + olItems.join("") + "</ol>");
        continue;
      }
      // Paragraph
      var pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s+|[-*+]\s+|\d+[.)]\s+|&gt;\s|\u0000HOLD\d+\u0000$)/.test(lines[i].trim())
      ) {
        pLines.push(inlineFormat(lines[i].trim()));
        i++;
      }
      htmlParts.push("<p>" + pLines.join("<br>") + "</p>");
    }

    var out = htmlParts.join("\n");
    // Restore placeholders (do up to 2 passes in case inline math/code sat inside something)
    for (var pass = 0; pass < 2; pass++) {
      out = out.replace(/\u0000HOLD(\d+)\u0000/g, function (_, idx) {
        return placeholders[Number(idx)] || "";
      });
    }
    return out;
  }

  function renderMathIn(el) {
    if (typeof window.renderMathInElement === "function" && el) {
      try {
        window.renderMathInElement(el, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\[", right: "\\]", display: true },
            { left: "\\(", right: "\\)", display: false }
          ],
          throwOnError: false,
          strict: false,
          ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"]
        });
      } catch (e) {}
    }
  }

  // ===== Streaming API Client (OpenAI / Anthropic / Gemini) =====
  function cleanBaseUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function buildErrorHint(status, rawMsg, providerId) {
    if (status === 401 || status === 403) {
      return "API Key 无效或无权限（HTTP " + status + "），请点击右上角 ⚙ 检查 Key 是否填写正确。";
    }
    if (status === 404) {
      return "模型名称或接口路径不存在（HTTP 404），请检查模型 ID 或 Base URL。";
    }
    if (status === 429) {
      return "请求过于频繁或额度不足（HTTP 429），请稍后再试或更换服务商。";
    }
    if (status) {
      return "请求失败（HTTP " + status + "）：" + (rawMsg || "请检查设置");
    }
    return (
      "网络请求被拦截或连接失败（常见原因：浏览器跨域 CORS 限制或网络未通）。" +
      (providerId !== "openrouter"
        ? " 建议检查 Base URL、网络环境，或改用支持浏览器直连的 OpenRouter / DeepSeek / Gemini / 兼容中转接口。"
        : " 请检查网络连接与 Base URL。")
    );
  }

  async function streamChat(params) {
    var cfg = params.config;
    var provider = PROVIDERS[cfg.provider] || PROVIDERS.openai;
    var protocol = provider.protocol || "openai";
    var base = cleanBaseUrl(cfg.baseUrl || provider.baseUrl);
    var apiKey = (cfg.apiKeys && cfg.apiKeys[cfg.provider]) || "";
    var model = String(cfg.model || "").trim();

    if (!apiKey) {
      throw new Error("请先在设置面板填写 API Key。");
    }
    if (!base) {
      throw new Error("请先填写 Base URL。");
    }
    if (!model) {
      throw new Error("请先选择或填写模型名称。");
    }

    var url = "";
    var headers = { "Content-Type": "application/json" };
    var body = null;

    if (protocol === "anthropic") {
      url = base + "/messages";
      headers["x-api-key"] = apiKey;
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";
      body = {
        model: model,
        max_tokens: params.maxTokens || 2048,
        stream: true,
        system: params.systemPrompt,
        messages: params.messages.map(function (m) {
          return { role: m.role === "assistant" ? "assistant" : "user", content: m.content };
        })
      };
    } else if (protocol === "gemini") {
      url =
        base +
        "/models/" +
        encodeURIComponent(model) +
        ":streamGenerateContent?alt=sse&key=" +
        encodeURIComponent(apiKey);
      body = {
        systemInstruction: { parts: [{ text: params.systemPrompt }] },
        contents: params.messages.map(function (m) {
          return {
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }]
          };
        }),
        generationConfig: {
          maxOutputTokens: params.maxTokens || 2048,
          temperature: 0.45
        }
      };
    } else {
      url = /\/chat\/completions$/.test(base) ? base : base + "/chat/completions";
      headers["Authorization"] = "Bearer " + apiKey;
      if (cfg.provider === "openrouter") {
        headers["HTTP-Referer"] = window.location.origin || "https://github.com";
        headers["X-Title"] = "BNBU DS4023 ML Review Tutor";
      }
      var msgs = [{ role: "system", content: params.systemPrompt }].concat(
        params.messages.map(function (m) {
          return { role: m.role, content: m.content };
        })
      );
      body = {
        model: model,
        stream: true,
        messages: msgs
      };
      if (params.maxTokens) body.max_tokens = params.maxTokens;
    }

    var resp;
    try {
      resp = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(body),
        signal: params.signal
      });
    } catch (netErr) {
      if (netErr && netErr.name === "AbortError") throw netErr;
      throw new Error(buildErrorHint(0, netErr && netErr.message, cfg.provider));
    }

    if (!resp.ok) {
      var errTxt = "";
      try {
        errTxt = await resp.text();
        var parsedErr = JSON.parse(errTxt);
        errTxt =
          (parsedErr.error && (parsedErr.error.message || parsedErr.error.type)) ||
          parsedErr.message ||
          errTxt;
      } catch (e) {}
      throw new Error(buildErrorHint(resp.status, String(errTxt).slice(0, 220), cfg.provider));
    }

    if (!resp.body || !resp.body.getReader) {
      var fullText = await resp.text();
      params.onToken(fullText, "");
      return;
    }

    var reader = resp.body.getReader();
    var decoder = new TextDecoder("utf-8");
    var buffer = "";

    function handleEventLine(dataStr) {
      if (!dataStr || dataStr === "[DONE]") return;
      var json;
      try {
        json = JSON.parse(dataStr);
      } catch (e) {
        return;
      }
      if (protocol === "anthropic") {
        if (json.type === "content_block_delta" && json.delta) {
          if (json.delta.type === "text_delta" && json.delta.text) {
            params.onToken(json.delta.text, "");
          } else if (json.delta.type === "thinking_delta" && json.delta.thinking) {
            params.onToken("", json.delta.thinking);
          }
        }
      } else if (protocol === "gemini") {
        var cand = json.candidates && json.candidates[0];
        var parts = cand && cand.content && cand.content.parts;
        if (Array.isArray(parts)) {
          for (var p = 0; p < parts.length; p++) {
            if (parts[p].text) params.onToken(parts[p].text, "");
          }
        }
      } else {
        var choice = json.choices && json.choices[0];
        var delta = choice && choice.delta;
        if (delta) {
          var contentTok = delta.content || "";
          var reasonTok = delta.reasoning_content || delta.reasoning || "";
          if (contentTok || reasonTok) {
            params.onToken(contentTok, reasonTok);
          }
        }
      }
    }

    while (true) {
      var step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: true });
      var lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i].trim();
        if (ln.indexOf("data:") === 0) {
          handleEventLine(ln.slice(5).trim());
        }
      }
    }
    if (buffer.trim().indexOf("data:") === 0) {
      handleEventLine(buffer.trim().slice(5).trim());
    }
  }

  // ===== Context Extraction from Current DOM =====
  function getCardContext(node) {
    if (!node) return null;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.closest) return null;
    var card = el.closest(".topic-card");
    if (!card) return null;
    var headerEl = card.querySelector(".topic-header h2, .topic-header h3, h3, h2");
    var title = headerEl ? headerEl.textContent.replace(/\s+/g, " ").trim() : "";
    var badgeEls = card.querySelectorAll(".slide-badge, .doc-btn");
    var badges = [];
    for (var i = 0; i < badgeEls.length && i < 3; i++) {
      var b = badgeEls[i].textContent.replace(/📽/g, "").replace(/\s+/g, " ").trim();
      if (b) badges.push(b);
    }
    var clone = card.cloneNode(true);
    clone.querySelectorAll("script, style, svg, canvas, .quiz-toggle").forEach(function (n) {
      n.remove();
    });
    var text = (clone.textContent || "").replace(/\s+/g, " ").trim().slice(0, 2400);
    var stem = currentFileName().replace(/\.html$/i, "");
    var anchor = card.id || "";
    return {
      id: anchor ? stem + "#" + anchor : "",
      file: currentFileName(),
      anchor: anchor,
      title: title,
      slides: badges.join(" · "),
      text: text
    };
  }

  // ===== UI Construction =====
  function buildUI() {
    var config = loadConfig();
    var historyMap = loadJSON(HISTORY_KEY, { pages: {}, global: [] });
    if (!historyMap.pages) historyMap.pages = {};
    if (!Array.isArray(historyMap.global)) historyMap.global = [];

    var state = {
      open: false,
      settingsOpen: false,
      quote: null, // { text, cardCtx }
      streaming: false,
      abortCtrl: null
    };

    // 1. Floating Action Button
    var fab = document.createElement("button");
    fab.id = "ai-fab";
    fab.type = "button";
    if (currentFileName() === "index.html") fab.classList.add("ai-fab-home");
    fab.setAttribute("aria-label", "打开 AI 复习助教");
    fab.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/>' +
      '<path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>' +
      "</svg><span>AI 助教</span>";
    document.body.appendChild(fab);

    // 2. Selection Quote Popover
    var quoteBtn = document.createElement("button");
    quoteBtn.id = "ai-quote-btn";
    quoteBtn.type = "button";
    quoteBtn.hidden = true;
    quoteBtn.setAttribute("aria-label", "Quote 选中内容并向 AI 提问");
    quoteBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M9.5 6C6.46 6 4 8.46 4 11.5V18h6v-6H6.5c0-1.66 1.34-3 3-3V6zm10 0c-3.04 0-5.5 2.46-5.5 5.5V18h6v-6h-3.5c0-1.66 1.34-3 3-3V6z"/>' +
      "</svg><span>Quote · 问 AI</span>";
    document.body.appendChild(quoteBtn);

    // 3. Floating Panel
    var panel = document.createElement("section");
    panel.id = "ai-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "DS4023 AI 复习助教");

    var providerOptions = Object.keys(PROVIDERS)
      .map(function (k) {
        return '<option value="' + k + '">' + escapeHtml(PROVIDERS[k].name) + "</option>";
      })
      .join("");

    panel.innerHTML =
      '<div class="ai-header">' +
      '  <div class="ai-title-group">' +
      '    <span class="ai-title-dot" aria-hidden="true"></span>' +
      '    <span class="ai-title">DS4023 AI 助教</span>' +
      '    <span class="ai-model-badge" id="ai-model-badge"></span>' +
      "  </div>" +
      '  <div class="ai-header-actions">' +
      '    <button type="button" class="ai-scope-btn" id="ai-scope-btn" title="切换本页独立会话或全站连续会话"></button>' +
      '    <button type="button" class="ai-icon-btn" id="ai-new-btn" title="新建/清空对话" aria-label="新建对话">' +
      '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>' +
      "    </button>" +
      '    <button type="button" class="ai-icon-btn" id="ai-gear-btn" title="API 与提示词设置" aria-label="设置" aria-pressed="false">' +
      '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' +
      "    </button>" +
      '    <button type="button" class="ai-icon-btn" id="ai-close-btn" title="关闭" aria-label="关闭">' +
      '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      "    </button>" +
      "  </div>" +
      "</div>" +

      '<div class="ai-settings" id="ai-settings" hidden>' +
      '  <div class="ai-settings-banner"><strong>隐私与联网说明：</strong>你的 API Key 仅保存在本机浏览器的 <code>localStorage</code> 中，直接从浏览器请求你所选的服务商接口，不会经过或上传至任何第三方中转服务器。</div>' +
      '  <div class="ai-field">' +
      '    <label for="ai-provider-sel">AI 服务商预设</label>' +
      '    <select id="ai-provider-sel">' + providerOptions + "</select>" +
      "  </div>" +
      '  <div class="ai-field">' +
      '    <label for="ai-baseurl-inp">Base URL（可填兼容中转站地址）</label>' +
      '    <input id="ai-baseurl-inp" type="url" placeholder="https://api.openai.com/v1">' +
      "  </div>" +
      '  <div class="ai-field">' +
      '    <label for="ai-model-sel">模型选择（或下方手动输入）</label>' +
      '    <select id="ai-model-sel"></select>' +
      '    <input id="ai-model-inp" type="text" placeholder="输入自定义模型 ID，例如 gpt-4o-mini">' +
      "  </div>" +
      '  <div class="ai-field">' +
      '    <label for="ai-key-inp">API Key</label>' +
      '    <div class="ai-key-row">' +
      '      <input id="ai-key-inp" type="password" autocomplete="off" placeholder="sk-...">' +
      '      <button type="button" class="ai-small-btn" id="ai-key-vis">显示</button>' +
      "    </div>" +
      "  </div>" +
      '  <details class="ai-prompt-details">' +
      '    <summary>助教人设与回答要求（可查看或微调）</summary>' +
      '    <textarea id="ai-prompt-inp"></textarea>' +
      '    <div style="margin-top:6px;display:flex;justify-content:flex-end;">' +
      '      <button type="button" class="ai-small-btn" id="ai-prompt-reset">恢复默认人设</button>' +
      "    </div>" +
      "  </details>" +
      '  <div class="ai-settings-footer">' +
      '    <button type="button" class="ai-small-btn" id="ai-test-btn">测试连通</button>' +
      '    <button type="button" class="ai-btn-primary" id="ai-save-btn">保存并返回对话</button>' +
      "  </div>" +
      '  <div class="ai-test-status" id="ai-test-status"></div>' +
      "</div>" +

      '<div class="ai-body" id="ai-body">' +
      '  <div class="ai-messages" id="ai-messages"></div>' +
      '  <div class="ai-composer-wrap">' +
      '    <div class="ai-quote-bar" id="ai-quote-bar" hidden>' +
      '      <div class="ai-quote-preview">' +
      '        <div class="ai-quote-meta" id="ai-quote-meta">引用内容</div>' +
      '        <div class="ai-quote-text" id="ai-quote-text"></div>' +
      "      </div>" +
      '      <button type="button" class="ai-quote-clear" id="ai-quote-clear" title="清除引用" aria-label="清除引用">×</button>' +
      "    </div>" +
      '    <div class="ai-quick-row">' +
      '      <button type="button" class="ai-quick-btn" data-q="用最通俗的大白话给我讲讲这段话的核心直觉，并举一个具体例子。">说人话解释</button>' +
      '      <button type="button" class="ai-quick-btn" data-q="针对这个知识点，给我举一个贴近生活或课程场景的具体例子，最好带简单数字演算。">举个生活例子</button>' +
      '      <button type="button" class="ai-quick-btn" data-q="在 DS4023 期末考试中，这个知识点常考什么题型？有哪些容易踩的坑？">考点与易错点</button>' +
      '      <button type="button" class="ai-quick-btn" data-q="帮我一步步拆解这里的数学公式符号含义和推导逻辑，用直觉解释每一项在干嘛。">拆解公式推导</button>' +
      "    </div>" +
      '    <div class="ai-input-row">' +
      '      <textarea class="ai-input" id="ai-input" rows="1" placeholder="输入问题，或划词点 Quote"></textarea>' +
      '      <button type="button" class="ai-send-btn" id="ai-send-btn">发送</button>' +
      "    </div>" +
      "  </div>" +
      "</div>" +
      '<div class="ai-resize-handle" id="ai-resize-handle" title="拖拽调整窗口大小" aria-hidden="true"></div>';

    document.body.appendChild(panel);

    // Elements
    var modelBadge = panel.querySelector("#ai-model-badge");
    var scopeBtn = panel.querySelector("#ai-scope-btn");
    var newBtn = panel.querySelector("#ai-new-btn");
    var gearBtn = panel.querySelector("#ai-gear-btn");
    var closeBtn = panel.querySelector("#ai-close-btn");
    var settingsPane = panel.querySelector("#ai-settings");
    var bodyPane = panel.querySelector("#ai-body");
    var messagesEl = panel.querySelector("#ai-messages");
    var quoteBar = panel.querySelector("#ai-quote-bar");
    var quoteMetaEl = panel.querySelector("#ai-quote-meta");
    var quoteTextEl = panel.querySelector("#ai-quote-text");
    var quoteClearBtn = panel.querySelector("#ai-quote-clear");
    var inputEl = panel.querySelector("#ai-input");
    var sendBtn = panel.querySelector("#ai-send-btn");

    // Settings inputs
    var providerSel = panel.querySelector("#ai-provider-sel");
    var baseUrlInp = panel.querySelector("#ai-baseurl-inp");
    var modelSel = panel.querySelector("#ai-model-sel");
    var modelInp = panel.querySelector("#ai-model-inp");
    var keyInp = panel.querySelector("#ai-key-inp");
    var keyVisBtn = panel.querySelector("#ai-key-vis");
    var promptInp = panel.querySelector("#ai-prompt-inp");
    var promptResetBtn = panel.querySelector("#ai-prompt-reset");
    var testBtn = panel.querySelector("#ai-test-btn");
    var saveBtn = panel.querySelector("#ai-save-btn");
    var testStatus = panel.querySelector("#ai-test-status");

    function getActiveHistory() {
      if (config.scope === "global") return historyMap.global;
      var fn = currentFileName();
      if (!Array.isArray(historyMap.pages[fn])) historyMap.pages[fn] = [];
      return historyMap.pages[fn];
    }

    function setActiveHistory(arr) {
      if (config.scope === "global") {
        historyMap.global = arr;
      } else {
        historyMap.pages[currentFileName()] = arr;
      }
      saveJSON(HISTORY_KEY, historyMap);
    }

    function syncHeaderUI() {
      modelBadge.textContent = config.model || PROVIDERS[config.provider].name;
      scopeBtn.textContent = config.scope === "global" ? "全站会话" : "本页会话";
    }

    function populateModelDropdown(provKey, currentModel) {
      var p = PROVIDERS[provKey] || PROVIDERS.custom;
      modelSel.innerHTML = "";
      if (!p.models.length) {
        modelSel.innerHTML = '<option value="">（请在下方手输模型名）</option>';
        return;
      }
      p.models.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m;
        opt.textContent = m;
        modelSel.appendChild(opt);
      });
      var customOpt = document.createElement("option");
      customOpt.value = "__custom__";
      customOpt.textContent = "自定义输入…";
      modelSel.appendChild(customOpt);
      if (p.models.indexOf(currentModel) !== -1) {
        modelSel.value = currentModel;
      } else {
        modelSel.value = "__custom__";
      }
    }

    function syncSettingsInputs() {
      providerSel.value = config.provider;
      baseUrlInp.value = config.baseUrl || PROVIDERS[config.provider].baseUrl || "";
      populateModelDropdown(config.provider, config.model);
      modelInp.value = config.model || "";
      keyInp.value = (config.apiKeys && config.apiKeys[config.provider]) || "";
      promptInp.value = config.systemPrompt || DEFAULT_SYSTEM_PROMPT;
      testStatus.textContent = "";
      testStatus.className = "ai-test-status";
    }

    function toggleSettings(show) {
      state.settingsOpen = typeof show === "boolean" ? show : !state.settingsOpen;
      settingsPane.hidden = !state.settingsOpen;
      bodyPane.hidden = state.settingsOpen;
      gearBtn.setAttribute("aria-pressed", state.settingsOpen ? "true" : "false");
      if (state.settingsOpen) syncSettingsInputs();
    }

    function renderQuoteBar() {
      if (!state.quote || !state.quote.text) {
        quoteBar.hidden = true;
        return;
      }
      quoteBar.hidden = false;
      var meta = "已引用";
      if (state.quote.cardCtx) {
        var c = state.quote.cardCtx;
        meta = [c.slides, c.title].filter(Boolean).join(" · ") || "已引用选中原文";
      }
      quoteMetaEl.textContent = meta;
      quoteTextEl.textContent = state.quote.text;
    }

    function renderSourcesEl(sources) {
      if (!sources || !sources.length) return null;
      var wrap = document.createElement("div");
      wrap.className = "ai-sources";
      sources.forEach(function (src) {
        var a = document.createElement("a");
        a.className = "ai-source-chip";
        var isSame = src.file === currentFileName();
        a.href = isSame ? "#" + src.anchor : src.file + "#" + src.anchor;
        a.textContent = (src.course || src.file) + (src.slides ? " · " + src.slides : "");
        a.title = src.title || "";
        if (isSame && src.anchor) {
          a.addEventListener("click", function (ev) {
            var target = document.getElementById(src.anchor);
            if (target) {
              ev.preventDefault();
              target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          });
        }
        wrap.appendChild(a);
      });
      return wrap;
    }

    function createMessageNode(msg) {
      var wrap = document.createElement("div");
      wrap.className = "ai-msg " + (msg.role === "user" ? "user" : "assistant");

      if (msg.role === "user" && msg.quote) {
        var qDiv = document.createElement("div");
        qDiv.className = "ai-msg-quote";
        qDiv.textContent = "“" + msg.quote + "”";
        wrap.appendChild(qDiv);
      }

      if (msg.role === "assistant" && msg.reasoning) {
        var det = document.createElement("details");
        det.className = "ai-reasoning";
        det.innerHTML =
          "<summary>思考过程</summary><div class=\"ai-reasoning-body\"></div>";
        det.querySelector(".ai-reasoning-body").textContent = msg.reasoning;
        wrap.appendChild(det);
      }

      var bubble = document.createElement("div");
      bubble.className = "ai-bubble";
      if (msg.role === "user") {
        bubble.textContent = msg.content;
      } else {
        bubble.innerHTML = renderMarkdown(msg.content || "…");
        renderMathIn(bubble);
      }
      wrap.appendChild(bubble);

      if (msg.role === "assistant" && msg.sources && msg.sources.length) {
        var sEl = renderSourcesEl(msg.sources);
        if (sEl) wrap.appendChild(sEl);
      }
      return wrap;
    }

    function renderHistory() {
      messagesEl.innerHTML = "";
      var hist = getActiveHistory();
      if (!hist.length) {
        var empty = document.createElement("div");
        empty.className = "ai-empty";
        empty.innerHTML =
          "<strong>DS4023 课程 AI 助教已就绪</strong>" +
          "用鼠标选中页面上任意看不懂的概念或公式，点击上方弹出的 <b>Quote · 问 AI</b>，或者直接在下方提问。<br>" +
          "我已接入全课程 Lec 2–8、Assignments 1–5 与突击复习版共 " +
          (window.__ML_KB__ ? window.__ML_KB__.totalChunks : 204) +
          " 张知识点卡片，会尽量用人话 + 例子帮你讲透。" +
          (!config.apiKeys[config.provider]
            ? "<br><br>首次使用请点击右上角 <b>⚙ 设置</b> 填入你的 API Key（仅保存在本地浏览器）。"
            : "");
        messagesEl.appendChild(empty);
        return;
      }
      hist.forEach(function (m) {
        messagesEl.appendChild(createMessageNode(m));
      });
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    // ===== Panel Geometry (Position, Drag, Resize) =====
    function clampPanelPosition() {
      if (window.innerWidth <= 640) return;
      var rect = panel.getBoundingClientRect();
      var w = rect.width || 440;
      var h = rect.height || 600;
      var left = parseFloat(panel.style.left);
      var top = parseFloat(panel.style.top);
      if (isNaN(left)) left = window.innerWidth - w - 22;
      if (isNaN(top)) top = window.innerHeight - h - 22;
      left = Math.max(12, Math.min(left, window.innerWidth - w - 12));
      top = Math.max(12, Math.min(top, window.innerHeight - h - 12));
      panel.style.left = left + "px";
      panel.style.top = top + "px";
    }

    function restoreGeometry() {
      if (window.innerWidth <= 640) return;
      var g = loadJSON(GEOM_KEY, null);
      if (g && g.w && g.h) {
        panel.style.width = Math.max(340, Math.min(g.w, window.innerWidth - 24)) + "px";
        panel.style.height = Math.max(400, Math.min(g.h, window.innerHeight - 24)) + "px";
      }
      if (g && typeof g.left === "number" && typeof g.top === "number") {
        panel.style.left = g.left + "px";
        panel.style.top = g.top + "px";
      }
      clampPanelPosition();
    }

    function openPanel(anchorRect) {
      state.open = true;
      panel.hidden = false;
      if (window.innerWidth > 640) {
        var g = loadJSON(GEOM_KEY, null);
        if (anchorRect && (!g || typeof g.left !== "number")) {
          var pw = parseFloat(panel.style.width) || 440;
          var ph = parseFloat(panel.style.height) || 600;
          var left = Math.min(anchorRect.left, window.innerWidth - pw - 16);
          var top = anchorRect.bottom + 14;
          if (top + ph > window.innerHeight - 16) {
            top = Math.max(16, anchorRect.top - ph - 14);
          }
          panel.style.left = Math.max(12, left) + "px";
          panel.style.top = Math.max(12, top) + "px";
        } else {
          restoreGeometry();
        }
        clampPanelPosition();
      }
      syncHeaderUI();
      renderQuoteBar();
      renderHistory();
      if (!state.settingsOpen) {
        setTimeout(function () {
          inputEl.focus();
        }, 30);
      }
    }

    function closePanel() {
      state.open = false;
      panel.hidden = true;
    }

    // Drag header
    (function setupDrag() {
      var header = panel.querySelector(".ai-header");
      var dragging = false;
      var startX = 0, startY = 0, startL = 0, startT = 0;

      header.addEventListener("mousedown", function (e) {
        if (window.innerWidth <= 640) return;
        if (e.target.closest("button, select, input")) return;
        dragging = true;
        panel.classList.add("dragging");
        var r = panel.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startL = r.left;
        startT = r.top;
        e.preventDefault();
      });
      window.addEventListener("mousemove", function (e) {
        if (!dragging) return;
        var r = panel.getBoundingClientRect();
        var nl = Math.max(12, Math.min(startL + (e.clientX - startX), window.innerWidth - r.width - 12));
        var nt = Math.max(12, Math.min(startT + (e.clientY - startY), window.innerHeight - r.height - 12));
        panel.style.left = nl + "px";
        panel.style.top = nt + "px";
      });
      window.addEventListener("mouseup", function () {
        if (!dragging) return;
        dragging = false;
        panel.classList.remove("dragging");
        var r = panel.getBoundingClientRect();
        saveJSON(GEOM_KEY, { left: r.left, top: r.top, w: r.width, h: r.height });
      });
    })();

    // Resize handle
    (function setupResize() {
      var handle = panel.querySelector("#ai-resize-handle");
      var resizing = false;
      var startX = 0, startY = 0, startW = 0, startH = 0;
      handle.addEventListener("mousedown", function (e) {
        if (window.innerWidth <= 640) return;
        resizing = true;
        var r = panel.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startW = r.width;
        startH = r.height;
        e.preventDefault();
      });
      window.addEventListener("mousemove", function (e) {
        if (!resizing) return;
        var r = panel.getBoundingClientRect();
        var nw = Math.max(340, Math.min(startW + (e.clientX - startX), window.innerWidth - r.left - 12));
        var nh = Math.max(400, Math.min(startH + (e.clientY - startY), window.innerHeight - r.top - 12));
        panel.style.width = nw + "px";
        panel.style.height = nh + "px";
      });
      window.addEventListener("mouseup", function () {
        if (!resizing) return;
        resizing = false;
        var r = panel.getBoundingClientRect();
        saveJSON(GEOM_KEY, { left: r.left, top: r.top, w: r.width, h: r.height });
      });
    })();

    window.addEventListener("resize", clampPanelPosition);

    // ===== Selection & Quote Popover Logic =====
    var pendingSelection = null;
    var selTimer = null;

    function hideQuoteBtn() {
      quoteBtn.classList.remove("visible");
      quoteBtn.hidden = true;
      pendingSelection = null;
    }

    function checkSelection() {
      var sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        hideQuoteBtn();
        return;
      }
      var text = sel.toString().replace(/\s+/g, " ").trim();
      if (text.length < 2) {
        hideQuoteBtn();
        return;
      }
      var range = sel.getRangeAt(0);
      var common = range.commonAncestorContainer;
      var el = common.nodeType === 1 ? common : common.parentElement;
      if (!el || el.closest("#ai-panel, #ai-quote-btn, input, textarea, select")) {
        return;
      }
      var rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) {
        hideQuoteBtn();
        return;
      }
      pendingSelection = {
        text: text.slice(0, 1200),
        cardCtx: getCardContext(common),
        rect: rect
      };

      quoteBtn.hidden = false;
      var bw = quoteBtn.offsetWidth || 122;
      var bh = quoteBtn.offsetHeight || 36;
      var left = Math.max(12, Math.min(rect.left + rect.width / 2 - bw / 2, window.innerWidth - bw - 12));
      var top = rect.top - bh - 10;
      if (top < 12) top = Math.min(rect.bottom + 10, window.innerHeight - bh - 12);
      quoteBtn.style.left = left + "px";
      quoteBtn.style.top = top + "px";
      requestAnimationFrame(function () {
        quoteBtn.classList.add("visible");
      });
    }

    document.addEventListener("mouseup", function (e) {
      if (e.target && e.target.closest("#ai-quote-btn, #ai-panel")) return;
      clearTimeout(selTimer);
      selTimer = setTimeout(checkSelection, 35);
    });

    document.addEventListener("keyup", function (e) {
      if (e.target && e.target.closest("#ai-panel, input, textarea")) return;
      clearTimeout(selTimer);
      selTimer = setTimeout(checkSelection, 60);
    });

    document.addEventListener("mousedown", function (e) {
      if (e.target && e.target.closest("#ai-quote-btn")) return;
      if (!quoteBtn.hidden) hideQuoteBtn();
    });

    window.addEventListener("scroll", function () {
      if (!quoteBtn.hidden) hideQuoteBtn();
    }, { passive: true });

    // Prevent collapsing selection on mousedown so click always reads pendingSelection cleanly
    quoteBtn.addEventListener("mousedown", function (e) {
      e.preventDefault();
    });

    quoteBtn.addEventListener("click", function () {
      if (!pendingSelection) return;
      state.quote = {
        text: pendingSelection.text,
        cardCtx: pendingSelection.cardCtx
      };
      var rect = pendingSelection.rect;
      hideQuoteBtn();
      if (state.settingsOpen) toggleSettings(false);
      openPanel(rect);
    });

    // ===== Send Question & Retrieval =====
    function stopStreaming() {
      if (state.abortCtrl) {
        state.abortCtrl.abort();
        state.abortCtrl = null;
      }
      state.streaming = false;
      sendBtn.textContent = "发送";
      sendBtn.classList.remove("streaming");
    }

    async function sendMessage(userText) {
      var trimmed = String(userText || "").trim();
      if (!trimmed) return;

      if (state.streaming) {
        stopStreaming();
        return;
      }

      var apiKey = (config.apiKeys && config.apiKeys[config.provider]) || "";
      if (!apiKey) {
        toggleSettings(true);
        testStatus.textContent = "请先填入 API Key 并保存，即可开始提问。";
        testStatus.className = "ai-test-status err";
        return;
      }

      var quote = state.quote;
      var cardCtx = (quote && quote.cardCtx) || null;
      var queryForKB = [trimmed, quote ? quote.text : "", cardCtx ? cardCtx.title : ""].join(" ");
      var retrieved = searchKB(queryForKB, {
        topK: 4,
        excludeId: cardCtx ? cardCtx.id : "",
        currentFile: currentFileName()
      });

      // Build grounded system prompt
      var ctxParts = [config.systemPrompt || DEFAULT_SYSTEM_PROMPT, "\n---\n【全课程知识目录】\n" + buildCompactOutline()];
      if (cardCtx) {
        ctxParts.push(
          "\n【学生当前所在知识点卡片】\n出处：" +
            cardCtx.file +
            (cardCtx.slides ? " · " + cardCtx.slides : "") +
            "\n标题：" +
            cardCtx.title +
            "\n正文：" +
            cardCtx.text
        );
      }
      if (retrieved.length) {
        ctxParts.push(
          "\n【跨章节检索到的相关课程知识点】\n" +
            retrieved
              .map(function (c, i) {
                return (
                  "[" +
                  (i + 1) +
                  "] " +
                  c.course +
                  (c.slides ? " (" + c.slides + ")" : "") +
                  " — " +
                  c.title +
                  "\n" +
                  c.text
                );
              })
              .join("\n\n")
        );
      }
      var fullSystemPrompt = ctxParts.join("\n");

      // Push user message
      var hist = getActiveHistory().slice();
      var userMsg = {
        role: "user",
        content: trimmed,
        quote: quote ? quote.text : ""
      };
      hist.push(userMsg);

      // Clear active quote bar after consuming it into the message
      state.quote = null;
      renderQuoteBar();
      inputEl.value = "";
      inputEl.style.height = "40px";
      inputEl.style.overflowY = "hidden";

      // Prepare API conversation turns (last 10 messages)
      var apiMessages = hist.slice(-10).map(function (m) {
        var c = m.content;
        if (m.role === "user" && m.quote) {
          c = "【我选中的原文】\n“" + m.quote + "”\n\n【我的问题】\n" + m.content;
        }
        return { role: m.role, content: c };
      });

      var sourcesMeta = [];
      if (cardCtx && cardCtx.anchor) {
        sourcesMeta.push({
          file: cardCtx.file,
          anchor: cardCtx.anchor,
          course: "当前卡片",
          title: cardCtx.title,
          slides: cardCtx.slides
        });
      }
      retrieved.forEach(function (c) {
        sourcesMeta.push({
          file: c.file,
          anchor: c.anchor,
          course: c.course,
          title: c.title,
          slides: c.slides
        });
      });

      var assistantMsg = {
        role: "assistant",
        content: "",
        reasoning: "",
        sources: sourcesMeta
      };
      hist.push(assistantMsg);
      setActiveHistory(hist);
      renderHistory();

      // Grab the last assistant bubble for live streaming updates
      var msgNodes = messagesEl.querySelectorAll(".ai-msg.assistant");
      var activeNode = msgNodes[msgNodes.length - 1];
      var bubbleEl = activeNode.querySelector(".ai-bubble");

      state.streaming = true;
      state.abortCtrl = new AbortController();
      sendBtn.textContent = "停止";
      sendBtn.classList.add("streaming");

      var renderQueued = false;
      var rafId = 0;
      function scheduleStreamPaint() {
        if (renderQueued) return;
        renderQueued = true;
        rafId = requestAnimationFrame(function () {
          rafId = 0;
          renderQueued = false;
          if (assistantMsg.reasoning) {
            var rBox = activeNode.querySelector(".ai-reasoning");
            if (!rBox) {
              rBox = document.createElement("details");
              rBox.className = "ai-reasoning";
              rBox.innerHTML = '<summary>思考过程</summary><div class="ai-reasoning-body"></div>';
              activeNode.insertBefore(rBox, bubbleEl);
            }
            rBox.querySelector(".ai-reasoning-body").textContent = assistantMsg.reasoning;
          }
          bubbleEl.innerHTML = renderMarkdown(assistantMsg.content || "…");
          messagesEl.scrollTop = messagesEl.scrollHeight;
        });
      }

      try {
        await streamChat({
          config: config,
          systemPrompt: fullSystemPrompt,
          messages: apiMessages,
          signal: state.abortCtrl.signal,
          onToken: function (tok, reasonTok) {
            if (tok) assistantMsg.content += tok;
            if (reasonTok) assistantMsg.reasoning += reasonTok;
            scheduleStreamPaint();
          }
        });
      } catch (err) {
        if (err && err.name === "AbortError") {
          if (!assistantMsg.content) assistantMsg.content = "（已停止生成）";
        } else {
          assistantMsg.content =
            (assistantMsg.content ? assistantMsg.content + "\n\n---\n" : "") +
            "**请求出错**：" +
            ((err && err.message) || "未知错误");
        }
      } finally {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        renderQueued = false;
        state.streaming = false;
        state.abortCtrl = null;
        sendBtn.textContent = "发送";
        sendBtn.classList.remove("streaming");
        bubbleEl.innerHTML = renderMarkdown(assistantMsg.content || "（无返回内容）");
        renderMathIn(bubbleEl);
        setActiveHistory(hist);
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    }

    // ===== Event Bindings =====
    fab.addEventListener("click", function () {
      if (state.open) closePanel();
      else openPanel();
    });
    closeBtn.addEventListener("click", closePanel);

    gearBtn.addEventListener("click", function () {
      toggleSettings();
    });

    scopeBtn.addEventListener("click", function () {
      config.scope = config.scope === "global" ? "page" : "global";
      saveJSON(CONFIG_KEY, config);
      syncHeaderUI();
      renderHistory();
    });

    newBtn.addEventListener("click", function () {
      if (state.streaming) stopStreaming();
      setActiveHistory([]);
      if (state.settingsOpen) toggleSettings(false);
      renderHistory();
    });

    quoteClearBtn.addEventListener("click", function () {
      state.quote = null;
      renderQuoteBar();
    });

    panel.querySelectorAll(".ai-quick-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var q = btn.getAttribute("data-q");
        sendMessage(q);
      });
    });

    inputEl.addEventListener("input", function () {
      inputEl.style.height = "40px";
      var nextH = Math.min(Math.max(inputEl.scrollHeight, 40), 112);
      inputEl.style.height = nextH + "px";
      inputEl.style.overflowY = inputEl.scrollHeight > 112 ? "auto" : "hidden";
    });

    inputEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        sendMessage(inputEl.value);
      }
    });

    sendBtn.addEventListener("click", function () {
      if (state.streaming) stopStreaming();
      else sendMessage(inputEl.value);
    });

    // Settings handlers
    providerSel.addEventListener("change", function () {
      var pKey = providerSel.value;
      var p = PROVIDERS[pKey] || PROVIDERS.custom;
      baseUrlInp.value = p.baseUrl || "";
      var firstModel = p.models[0] || "";
      populateModelDropdown(pKey, firstModel);
      modelInp.value = firstModel;
      keyInp.value = (config.apiKeys && config.apiKeys[pKey]) || "";
      testStatus.textContent = "";
      testStatus.className = "ai-test-status";
    });

    modelSel.addEventListener("change", function () {
      if (modelSel.value && modelSel.value !== "__custom__") {
        modelInp.value = modelSel.value;
      } else if (modelSel.value === "__custom__") {
        modelInp.focus();
      }
    });

    keyVisBtn.addEventListener("click", function () {
      var isPwd = keyInp.type === "password";
      keyInp.type = isPwd ? "text" : "password";
      keyVisBtn.textContent = isPwd ? "隐藏" : "显示";
    });

    promptResetBtn.addEventListener("click", function () {
      promptInp.value = DEFAULT_SYSTEM_PROMPT;
    });

    function persistSettingsFromForm() {
      var pKey = providerSel.value;
      config.provider = pKey;
      config.baseUrl = cleanBaseUrl(baseUrlInp.value) || PROVIDERS[pKey].baseUrl || "";
      config.model = String(modelInp.value || "").trim() || PROVIDERS[pKey].models[0] || "";
      var k = String(keyInp.value || "").trim();
      if (k) config.apiKeys[pKey] = k;
      else delete config.apiKeys[pKey];
      config.systemPrompt = String(promptInp.value || "").trim() || DEFAULT_SYSTEM_PROMPT;
      saveJSON(CONFIG_KEY, config);
      syncHeaderUI();
    }

    saveBtn.addEventListener("click", function () {
      persistSettingsFromForm();
      toggleSettings(false);
      renderHistory();
    });

    testBtn.addEventListener("click", async function () {
      persistSettingsFromForm();
      testStatus.textContent = "正在测试连通性…";
      testStatus.className = "ai-test-status";
      var t0 = performance.now();
      var got = "";
      try {
        await streamChat({
          config: config,
          systemPrompt: "Reply with OK only.",
          messages: [{ role: "user", content: "hi" }],
          maxTokens: 16,
          onToken: function (tok) {
            got += tok;
          }
        });
        var ms = Math.round(performance.now() - t0);
        testStatus.textContent = "连接成功（" + ms + " ms）：" + (got.trim().slice(0, 40) || "OK");
        testStatus.className = "ai-test-status ok";
      } catch (err) {
        testStatus.textContent = (err && err.message) || "连接失败";
        testStatus.className = "ai-test-status err";
      }
    });

    // Expose lightweight helper for inspection/testing
    var navApi = initNavAndResume();
    if (currentFileName() !== "index.html") {
      initDockScrollLock();
    }

    window.__AI_TUTOR__ = {
      open: function () {
        openPanel();
      },
      close: closePanel,
      setQuote: function (text, cardCtx) {
        state.quote = { text: text, cardCtx: cardCtx || null };
        renderQuoteBar();
      },
      searchKB: searchKB,
      getConfig: function () {
        return config;
      },
      getReadingPos: navApi.getReadingPos,
      saveReadingPos: navApi.saveReadingPos
    };

    syncHeaderUI();

    // If KaTeX scripts finished loading after buildUI(), re-render any visible bubbles
    window.addEventListener("load", function () {
      if (state.open && !state.settingsOpen) {
        renderHistory();
      }
    });
  }

  // ===== Home Navigation & PowerPoint-Style Resume Last Position =====
  function formatRelativeTime(ts) {
    if (!ts) return "";
    var diff = Math.max(0, Date.now() - ts);
    var sec = Math.floor(diff / 1000);
    if (sec < 60) return "刚刚";
    var min = Math.floor(sec / 60);
    if (min < 60) return min + " 分钟前";
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + " 小时前";
    var day = Math.floor(hr / 24);
    if (day === 1) return "昨天";
    return day + " 天前";
  }

  function initNavAndResume() {
    var file = currentFileName();
    var isHome = file === "index.html";
    var homeIconSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>' +
      "</svg>";

    function detectCurrentPosition() {
      var y = Math.round(window.scrollY || window.pageYOffset || 0);
      var cards = document.querySelectorAll(".topic-card");
      var activeCard = null;
      for (var i = 0; i < cards.length; i++) {
        var r = cards[i].getBoundingClientRect();
        if (r.top <= 180) {
          activeCard = cards[i];
        } else if (!activeCard && r.top < window.innerHeight * 0.7) {
          activeCard = cards[i];
        }
      }
      var title = "";
      var slides = "";
      var anchor = "";
      if (activeCard) {
        anchor = activeCard.id || "";
        var hEl = activeCard.querySelector(".topic-header h2, .topic-header h3, h3, h2");
        if (hEl) title = hEl.textContent.replace(/\s+/g, " ").trim();
        var bEl = activeCard.querySelector(".slide-badge, .doc-btn");
        if (bEl) slides = bEl.textContent.replace(/📽/g, "").replace(/\s+/g, " ").trim();
      }
      var courseEl = document.querySelector(".sidebar-title");
      var course = courseEl
        ? courseEl.textContent.replace(/\s+/g, " ").trim()
        : document.title.split("—")[0].trim();
      return {
        file: file,
        y: y,
        anchor: anchor,
        title: title || course,
        slides: slides,
        course: course,
        ts: Date.now()
      };
    }

    function getReadingPos() {
      var data = loadJSON(POS_KEY, { pages: {}, last: null });
      if (!data.pages || typeof data.pages !== "object") data.pages = {};
      return data;
    }

    function saveReadingPos(force) {
      if (isHome) return null;
      var y = Math.round(window.scrollY || window.pageYOffset || 0);
      if (y < 160 && !force) return null;
      if (y < 160) return null;
      var entry = detectCurrentPosition();
      var store = getReadingPos();
      store.pages[file] = {
        y: entry.y,
        anchor: entry.anchor,
        title: entry.title,
        slides: entry.slides,
        course: entry.course,
        ts: entry.ts
      };
      store.last = entry;
      saveJSON(POS_KEY, store);
      return entry;
    }

    // 1. Add Back-to-Home buttons on all chapter/guide pages
    if (!isHome) {
      var sidebarHeader = document.querySelector(".sidebar-header");
      if (sidebarHeader && !sidebarHeader.querySelector(".ds-home-btn")) {
        var homeBtn = document.createElement("a");
        homeBtn.className = "ds-home-btn";
        homeBtn.href = "index.html";
        homeBtn.setAttribute("aria-label", "返回总览首页");
        homeBtn.innerHTML = homeIconSvg + "<span>返回总览首页</span>";
        homeBtn.addEventListener("click", function () {
          saveReadingPos(true);
        });
        sidebarHeader.insertBefore(homeBtn, sidebarHeader.firstChild);
      }

      var mobileTopbar = document.getElementById("mobile-topbar");
      if (mobileTopbar && !mobileTopbar.querySelector(".ds-mobile-home")) {
        var mHome = document.createElement("a");
        mHome.className = "ds-mobile-home";
        mHome.href = "index.html";
        mHome.setAttribute("aria-label", "返回总览首页");
        mHome.innerHTML = homeIconSvg + "<span>首页</span>";
        mHome.addEventListener("click", function () {
          saveReadingPos(true);
        });
        mobileTopbar.appendChild(mHome);
      }

      if (!document.getElementById("ds-float-home")) {
        var fHome = document.createElement("a");
        fHome.id = "ds-float-home";
        fHome.href = "index.html";
        fHome.setAttribute("aria-label", "返回总览首页");
        fHome.innerHTML = homeIconSvg + "<span>首页</span>";
        fHome.addEventListener("click", function () {
          saveReadingPos(true);
        });
        document.body.appendChild(fHome);
      }
    }

    // 2. Scroll tracking (never overwrite saved position with y < 160 on initial load)
    var hasUserScrolled = false;
    var scrollTimer = null;
    var activeToastDismiss = null;
    var resumeTargetY = 0;

    if (!isHome) {
      window.addEventListener(
        "scroll",
        function () {
          var curY = window.scrollY || window.pageYOffset || 0;
          if (curY >= 160) hasUserScrolled = true;
          if (activeToastDismiss && resumeTargetY >= 160 && curY >= resumeTargetY - 120) {
            activeToastDismiss();
          }
          if (!hasUserScrolled) return;
          if (scrollTimer) return;
          scrollTimer = setTimeout(function () {
            scrollTimer = null;
            saveReadingPos(false);
          }, 400);
        },
        { passive: true }
      );

      var flushSave = function () {
        if (hasUserScrolled || (window.scrollY || 0) >= 160) {
          saveReadingPos(true);
        }
      };
      window.addEventListener("pagehide", flushSave);
      window.addEventListener("beforeunload", flushSave);
    }

    function jumpToSaved(entry) {
      if (!entry || typeof entry.y !== "number") return;
      window.scrollTo({ top: entry.y, behavior: "smooth" });
      if (entry.anchor) {
        var card = document.getElementById(entry.anchor);
        if (card) {
          card.classList.add("ds-resume-highlight");
          setTimeout(function () {
            card.classList.remove("ds-resume-highlight");
          }, 1800);
        }
      }
    }

    function showResumeToast(opts) {
      var existing = document.getElementById("ds-resume-toast");
      if (existing) existing.remove();

      var toast = document.createElement("aside");
      toast.id = "ds-resume-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      toast.innerHTML =
        '<div class="ds-resume-ico" aria-hidden="true">' +
        '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>' +
        "  </svg>" +
        "</div>" +
        '<div class="ds-resume-body">' +
        '  <div class="ds-resume-title"><span></span><span class="ds-resume-time"></span></div>' +
        '  <div class="ds-resume-sub"></div>' +
        "</div>" +
        '<button type="button" class="ds-resume-go"></button>' +
        '<button type="button" class="ds-resume-close" title="关闭" aria-label="关闭通知">×</button>';

      toast.querySelector(".ds-resume-title span:first-child").textContent = opts.title;
      toast.querySelector(".ds-resume-time").textContent = opts.time || "";
      toast.querySelector(".ds-resume-sub").textContent = opts.sub || "";
      var goBtn = toast.querySelector(".ds-resume-go");
      goBtn.textContent = opts.ctaText || "回到上次位置";

      var autoTimer = null;
      function dismiss() {
        clearTimeout(autoTimer);
        activeToastDismiss = null;
        toast.classList.remove("visible");
        setTimeout(function () {
          if (toast.parentNode) toast.remove();
        }, 220);
      }
      activeToastDismiss = dismiss;

      goBtn.addEventListener("click", function () {
        dismiss();
        if (typeof opts.onGo === "function") opts.onGo();
      });
      toast.querySelector(".ds-resume-close").addEventListener("click", dismiss);

      toast.addEventListener("mouseenter", function () {
        clearTimeout(autoTimer);
      });
      toast.addEventListener("mouseleave", function () {
        clearTimeout(autoTimer);
        autoTimer = setTimeout(dismiss, 5000);
      });

      document.body.appendChild(toast);
      requestAnimationFrame(function () {
        toast.classList.add("visible");
      });
      autoTimer = setTimeout(dismiss, 12000);
    }

    // 3. Trigger auto-resume (?resume=1) or show PowerPoint-style toast
    var store = getReadingPos();
    var params = new URLSearchParams(window.location.search || "");
    if (!isHome) {
      var saved = store.pages[file];
      if (params.get("resume") === "1" && saved && saved.y >= 160) {
        if (window.history && window.history.replaceState) {
          params.delete("resume");
          var qs = params.toString();
          var cleanUrl =
            window.location.pathname + (qs ? "?" + qs : "") + (window.location.hash || "");
          window.history.replaceState(null, "", cleanUrl);
        }
        setTimeout(function () {
          jumpToSaved(saved);
        }, 140);
      } else if (
        !window.location.hash &&
        saved &&
        saved.y >= 160 &&
        (window.scrollY || 0) < 120
      ) {
        resumeTargetY = saved.y;
        showResumeToast({
          title: "欢迎回来 · 回到上次位置",
          time: formatRelativeTime(saved.ts),
          sub: [saved.title, saved.slides].filter(Boolean).join(" · "),
          ctaText: "回到上次位置",
          onGo: function () {
            jumpToSaved(saved);
          }
        });
      }
    } else {
      var last = store.last;
      if (last && last.file && last.file !== "index.html" && last.y >= 160) {
        showResumeToast({
          title: "继续上次复习",
          time: formatRelativeTime(last.ts),
          sub: [last.course, last.title, last.slides].filter(Boolean).join(" · "),
          ctaText: "继续阅读 →",
          onGo: function () {
            window.location.href = last.file + "?resume=1";
          }
        });
      }
    }

    return {
      getReadingPos: getReadingPos,
      saveReadingPos: saveReadingPos
    };
  }

  // ===== Viewport Scroll Anchor Lock when Toggling / Resizing Slide Drawer =====
  function initDockScrollLock() {
    var pendingAnchor = null;
    var resizerAnchor = null;
    var lastTriggerEl = null;
    var resizeRaf = 0;
    var wasDocked = document.body.classList.contains("ppt-docked");

    function instantScrollTo(y) {
      var prev = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, Math.max(0, y));
      document.documentElement.style.scrollBehavior = prev;
    }

    function captureAnchor(preferredEl) {
      var mainEl = document.getElementById("main");
      if (!mainEl) return null;

      var target = preferredEl;
      if (!target && lastTriggerEl && lastTriggerEl.isConnected && mainEl.contains(lastTriggerEl)) {
        var lr = lastTriggerEl.getBoundingClientRect();
        if (lr.bottom > 24 && lr.top < window.innerHeight - 24) {
          target = lastTriggerEl;
        }
      }

      if (target && mainEl.contains(target)) {
        var pr = target.getBoundingClientRect();
        if (pr.bottom > 0 && pr.top < window.innerHeight) {
          return { el: target, top: pr.top, ts: Date.now() };
        }
        var hdr = target.closest(".topic-header") || target.closest(".topic-card");
        if (hdr) {
          var hr = hdr.getBoundingClientRect();
          return { el: hdr, top: hr.top, ts: Date.now() };
        }
      }

      var candidates = mainEl.querySelectorAll(
        ".topic-header, .topic-card > p, .topic-card > ul > li, .callout, .topic-card"
      );
      var best = null;
      var bestTop = Infinity;
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        var r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.bottom > 48 && r.top < window.innerHeight * 0.65) {
          if (r.top >= 20 && r.top < bestTop) {
            best = { el: el, top: r.top, ts: Date.now() };
            bestTop = r.top;
          } else if (!best) {
            best = { el: el, top: r.top, ts: Date.now() };
          }
        }
      }
      return best;
    }

    function applyAnchor(anchor) {
      if (!anchor || !anchor.el || !anchor.el.isConnected) return;
      var curTop = anchor.el.getBoundingClientRect().top;
      var delta = curTop - anchor.top;
      if (Math.abs(delta) > 1) {
        instantScrollTo((window.scrollY || window.pageYOffset || 0) + delta);
      }
    }

    function capturePending(preferredEl) {
      pendingAnchor = captureAnchor(preferredEl);
    }

    document.addEventListener(
      "mousedown",
      function (e) {
        if (!e.target || !e.target.closest) return;
        var resizer = e.target.closest("#ppt-resizer");
        if (resizer) {
          resizerAnchor = captureAnchor(null);
          return;
        }
        var badge = e.target.closest("#main .slide-badge, #main .doc-btn");
        if (badge) {
          lastTriggerEl = badge;
          capturePending(badge);
          return;
        }
        if (
          e.target.closest(
            "#ppt-close, #ppt-mode-btn, .ppt-sidebar-btn, #ppt-hero-open, #ppt-float-toc-btn"
          )
        ) {
          capturePending(null);
        }
      },
      true
    );

    document.addEventListener(
      "click",
      function (e) {
        if (!e.target || !e.target.closest) return;
        var badge = e.target.closest("#main .slide-badge, #main .doc-btn");
        if (badge) {
          lastTriggerEl = badge;
          if (!pendingAnchor || Date.now() - pendingAnchor.ts > 400) {
            capturePending(badge);
          }
          return;
        }
        if (
          e.target.closest(
            "#ppt-close, #ppt-mode-btn, .ppt-sidebar-btn, #ppt-hero-open, #ppt-float-toc-btn"
          )
        ) {
          if (!pendingAnchor || Date.now() - pendingAnchor.ts > 400) {
            capturePending(null);
          }
        }
      },
      true
    );

    document.addEventListener(
      "keydown",
      function (e) {
        if (e.key === "Escape" && document.body.classList.contains("ppt-docked")) {
          capturePending(null);
        }
      },
      true
    );

    window.addEventListener(
      "mousemove",
      function () {
        if (!resizerAnchor) return;
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(function () {
          resizeRaf = 0;
          applyAnchor(resizerAnchor);
        });
      },
      true
    );

    window.addEventListener(
      "mouseup",
      function () {
        if (resizerAnchor) {
          applyAnchor(resizerAnchor);
          resizerAnchor = null;
        }
        if (resizeRaf) {
          cancelAnimationFrame(resizeRaf);
          resizeRaf = 0;
        }
      },
      true
    );

    var observer = new MutationObserver(function () {
      var isDocked = document.body.classList.contains("ppt-docked");
      if (isDocked === wasDocked) return;
      wasDocked = isDocked;

      var anchor = pendingAnchor;
      pendingAnchor = null;
      if (!anchor || Date.now() - anchor.ts > 1500) return;

      applyAnchor(anchor);
      requestAnimationFrame(function () {
        applyAnchor(anchor);
      });
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI);
  } else {
    buildUI();
  }
})();
