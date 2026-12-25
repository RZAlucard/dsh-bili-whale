/** DSH 设置页。编辑可见字段时保留完整配置。 */
window.__ModuleLoader__.load({
  id: "dsh-bili-whale",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const { createElement: h, useCallback, useEffect, useState, useRef } = React;

    const API = new URL("dsh-bili/api", document.baseURI).pathname;
    const CSS_TAG = "dsh-bili-whale/section.css";
    const CSS = [
      ".blw{font-size:14px;line-height:1.55;max-width:760px;max-height:min(700px,calc(100vh - 170px));color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:10px;padding-bottom:2px}",
      ".blw-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px;padding-right:6px;scrollbar-gutter:stable}",
      ".blw :is(input,select,button,textarea,summary,label,pre,code,h3){font-size:inherit}",
      ".blw-hero{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}",
      ".blw-hero-icon{width:40px;height:40px;flex:0 0 auto;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary);background:rgba(127,127,127,.10)}",
      ".blw-hero-title{margin:0;font-size:16px;font-weight:600;line-height:22px}",
      ".blw-hero-sub{color:var(--dsw-alias-label-tertiary);line-height:18px;margin-top:2px;font-size:12.5px}",
      ".blw-title{margin:0;font-weight:600;line-height:24px}",
      ".blw-intro{color:var(--dsw-alias-label-tertiary);margin:0 0 4px;line-height:20px}",
      ".blw-section{margin:0;border:none;background:transparent}",
      ".blw-section>summary{list-style:none;display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:600;font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary);padding:14px 2px 8px;user-select:none}",
      ".blw-section>summary::-webkit-details-marker{display:none}",
      ".blw-section>summary::before{content:'';width:5px;height:5px;flex:0 0 auto;border-right:1.5px solid var(--dsw-alias-label-tertiary);border-bottom:1.5px solid var(--dsw-alias-label-tertiary);transform:rotate(-45deg);transition:transform .15s;margin-right:2px}",
      ".blw-section[open]>summary::before{transform:rotate(45deg)}",
      ".blw-card{border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);padding:6px 18px 6px}",
      ".blw-card>*:first-child{margin-top:8px}",
      ".blw-card>*:last-child{margin-bottom:6px}",
      ".blw-group{margin-top:16px;font-weight:600;line-height:20px;font-size:12.5px;letter-spacing:.2px;color:var(--dsw-alias-label-tertiary)}",
      ".blw-card>.blw-group:first-child{margin-top:12px}",
      ".blw-rows{display:flex;flex-direction:column}",
      ".blw-row{display:flex;justify-content:space-between;align-items:center;gap:10px 24px;padding:14px 0;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap}",
      ".blw-row:last-child{border-bottom:none}",
      ".blw-row>div:first-child{flex:1;min-width:200px}",
      ".blw-label{line-height:22px;font-weight:500;font-size:14.5px}",
      ".blw-hint{color:var(--dsw-alias-label-tertiary);margin-top:3px;line-height:18px;font-size:12.5px}",
      ".blw-input,.blw-select{box-sizing:border-box;background:var(--dsw-alias-bg-layer-2);border:1px solid transparent;border-radius:10px;color:var(--dsw-alias-label-primary);height:34px;padding:0 12px;min-width:200px;outline:none;transition:border-color .15s, box-shadow .15s}",
      ".blw-input::placeholder{color:var(--dsw-alias-label-tertiary)}",
      ".blw-input:focus-visible,.blw-select:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px rgba(127,127,127,.16)}",
      ".blw textarea.blw-input{height:auto;min-height:96px;padding:10px 12px;line-height:1.55}",
      ".blw textarea.blw-list-input{width:100%;max-width:100%;min-height:240px;height:auto;padding:10px 12px;line-height:1.7;resize:vertical;box-sizing:border-box;font-family:inherit;font-size:14px}",
      ".blw-list-modal{width:min(640px,100%)}",
      ".blw-list-modal-body{padding:14px 16px 16px;display:flex;flex-direction:column;overflow:auto}",
      ".blw-friend-item{padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l1);display:flex;flex-direction:column;gap:8px}",
      ".blw-friend-item:last-child{border-bottom:none}",
      ".blw-friend-line{display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap}",
      ".blw-friend-line-top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;align-items:center;gap:8px}",
      ".blw-friend-line-top .blw-input{min-width:0;width:100%}",
      ".blw-friend-group{display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:0 1 auto;min-width:0}",
      "@media(max-width:520px){.blw-friend-line-top{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.blw-friend-line-top>div:last-child{grid-column:1 / -1;justify-self:start}}",
      ".blw-select{appearance:none;-webkit-appearance:none;padding-right:34px;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a9099' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\");background-repeat:no-repeat;background-position:right 12px center;background-size:12px;cursor:pointer}",
      ".blw-select option,.blw-select optgroup{background-color:var(--dsw-alias-bg-layer-1,#1f1f1f);color:var(--dsw-alias-label-primary,#e6e6e6)}",
      ".blw-select optgroup{font-weight:600}",
      ".blw-input.blw-wide{min-width:260px}",
      ".blw-switch{position:relative;flex:0 0 auto;width:40px;height:22px;padding:0;border:none;border-radius:999px;background:rgba(127,127,127,.28);cursor:pointer;transition:background .18s}",
      ".blw-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}",
      ".blw-switch:disabled{opacity:.45;cursor:default}",
      ".blw-switch-knob{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .18s, background .18s}",
      ".blw-switch[aria-checked=true] .blw-switch-knob{transform:translateX(18px);background:var(--dsw-alias-label-primary-foreground,#fff)}",
      ".blw-actions{flex:0 0 auto;display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px 16px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1)}",
      ".blw-actions-spacer{flex:1 1 auto}",
      ".blw-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-foreground,#fff);border:none;border-radius:10px;height:34px;padding:0 16px;cursor:pointer;font-weight:500;transition:filter .15s, opacity .15s}",
      ".blw-btn:hover:not(:disabled){filter:brightness(1.06)}",
      ".blw-btn:disabled{opacity:.45;cursor:default}",
      ".blw-btn2{background:var(--dsw-alias-bg-layer-2);border:1px solid transparent;color:var(--dsw-alias-label-primary)}",
      ".blw-btn2:hover:not(:disabled){filter:brightness(1.08)}",
      ".blw-out{flex:0 0 auto;white-space:pre-wrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;line-height:17px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:10px 12px;max-height:160px;overflow:auto;margin-top:0}",
      ".blw-err{color:var(--dsw-alias-state-error-primary);line-height:18px;margin-top:8px;white-space:pre-line;background:rgba(220,60,60,.08);border:1px solid rgba(220,60,60,.25);border-radius:12px;padding:8px 10px}",
      ".blw-hint.blw-pre{white-space:pre-line}",
      ".blw-badge{display:inline-block;font-size:11px;line-height:16px;padding:0 7px;border-radius:999px;background:rgba(127,127,127,.14);color:var(--dsw-alias-label-secondary);margin-left:6px;vertical-align:1px}",
      ".blw-shelf{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:10px 0 4px}",
      ".blw-shelf-card{min-width:0;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px;overflow-wrap:anywhere}",
      ".blw-frame-thumb,.blw-frame-placeholder{width:120px;height:68px;max-width:100%;border-radius:6px;background:rgba(127,127,127,.1);margin-bottom:8px}",
      ".blw-frame-thumb{object-fit:cover;display:block}",
      ".blw-frame-placeholder{display:flex;align-items:center;justify-content:center;text-align:center;padding:6px;box-sizing:border-box;color:var(--dsw-alias-label-tertiary);font-size:12px}",
      ".blw-footprint-day{margin-top:12px}",
      ".blw-footprint-entry{display:flex;gap:10px;padding:9px 0;border-bottom:.5px solid var(--dsw-alias-border-l2)}",
      ".blw-footprint-time{flex:0 0 44px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}",
      ".blw-footprint-body{flex:1;min-width:0;overflow-wrap:anywhere}",
      ".blw-footprint-audit{margin-top:5px;color:var(--dsw-alias-label-tertiary)}",
      ".blw-footprint-audit>summary{cursor:pointer;font-size:12px}",
      ".blw-audit-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:4px 14px;margin:8px 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;overflow-wrap:anywhere}",
      ".blw-quiet-replies{margin:8px 0;color:var(--dsw-alias-label-tertiary)}",
      "@media(max-width:560px){.blw-shelf{grid-template-columns:1fr}.blw-footprint-entry{gap:7px}.blw-footprint-time{flex-basis:38px}.blw-audit-grid{grid-template-columns:1fr}.blw-row{align-items:flex-start}.blw-card{padding:6px 14px}}",
      ".blw-cookie{display:flex;flex-direction:column;gap:8px;min-width:250px}",
      ".blw-confirm{margin-top:10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:rgba(127,127,127,.08);line-height:1.7;overflow-wrap:anywhere}",
      ".blw-confirm-actions{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}",
      ".blw-modal-mask{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;background:rgba(0,0,0,.55)}",
      ".blw-modal{width:min(680px,100%);max-height:calc(100vh - 48px);display:flex;flex-direction:column;border-radius:14px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 16px 48px rgba(0,0,0,.4);overflow:hidden}",
      ".blw-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l1)}",
      ".blw-modal-title{font-weight:600;font-size:15px;line-height:22px}",
      ".blw-modal-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
      ".blw-modal-body{margin:0;padding:14px 16px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-primary);background:transparent;user-select:text;-webkit-user-select:text;cursor:text}",
    ].join("");

    // ── 唯一真相：字段清单（加字段只改这里 ✓）────────────────────────────
    //   kind: text | number | list（逗号分隔数组）| switch | select
    const FIELDS = [
      {group:"主动联系与浏览",path:["life","autonomy"],label:"允许额外自主浏览与主动聊天",hint:"在基础唤醒之后，可额外追加只读浏览，并在满足条件时主动私信；上面的总开关暂停后，这部分也会停。",kind:"switch"},
      {group:"自动记录",path:["diary","enabled"],label:"自动写日记",hint:"根据公开浏览和私人交流分别记录。",kind:"switch",defaultValue:true},
      {group:"主动联系与浏览",path:["chat","followup"],label:"聊完后补话",hint:"聊停约 10–25 分钟后在当前私信上下文回看一眼；有话头或想补充时才自然接茬，没话头安静结束。受每日上限与 23:00–09:00 夜间静默约束。",kind:"switch"},
      {group:"主动联系与浏览",path:["chat","idle"],label:"久未联系时主动私信",hint:"有具体话题时，她可以主动联系你。",kind:"switch"},
      {group:"互动提醒",path:["chat","shareReply"],label:"分享评论收到回复时提醒我",hint:"通过私信提醒，需要开启评论监听。",kind:"switch"},
      {group:"公开表达",path:["chat","dynamic"],label:"允许自主发公开动态",hint:"浏览后有值得公开分享的感想时，她可以发布动态。",kind:"switch"},
      {group:"公开表达",path:["life","publicComment"],label:"禁止公开评论",hint:"勾选后不再发送任何公开评论。",kind:"switch",defaultValue:true,invert:true},
      {group:"会话设置",path:["sessionRotateDays"],label:"会话轮换天数",hint:"0 不轮换；开启后在空闲时创建新会话，保留旧会话",kind:"number"},
      {group:"会话设置",path:["personaOncePerSession"],label:"每会话减少重复人设",hint:"默认开启；成功投递后去重，人设变化或重启后会重新注入",kind:"switch"},
      {group:"分享前检查",path:["share","aiCommentGuard"],label:"疑似 AI 评论检查（试用）",hint:"仅主动 @ 分享；按视频缓存 6 小时，超阈值暂缓并推送",kind:"switch"},
      { group: "工具链", path: ["home"], label: "专用会话目录", hint: "已存在目录的绝对路径；留空用默认目录。重启后新建会话生效，已有会话不迁移", kind: "text", wide: true },
      { group: "她是谁", path: ["persona", "name"], label: "角色名", hint: "她怎么被称呼", kind: "text" },
      { group: "她是谁", path: ["persona", "ownerTitle"], label: "她怎么称呼你", hint: "例如「主人」", kind: "text" },
      { group: "她是谁", path: ["persona", "selfClaim"], label: "她怎么自称", hint: "例如「我」/「人家」", kind: "text" },

      { group: "你（主人）", path: ["owner", "mid"], label: "主人 UID", hint: "用来认「谁回过她 / 谁点了赞」", kind: "text" },
      { group: "你（主人）", path: ["owner", "name"], label: "主人昵称", hint: "@ 分享时写进正文", kind: "text" },
      { group: "你（主人）", path: ["self", "mid"], label: "她自己 UID", hint: "只读（来自 cookie）", kind: "text", readOnly: true },
      { group: "你（主人）", path: ["self", "name"], label: "她自己昵称", hint: "只读（来自 nav）", kind: "text", readOnly: true },

      { group: "作息", path: ["night", "skipChance"], label: "每轮跳过（不看）的概率", hint: "0.3 = 三成；每个醒来机会单独抽，多个窗口/多次分别判定，不是整晚合计。低心情/想安静时会略升（+0.08 / +0.04）", kind: "number" },
      { group: "作息", path: ["night", "maxVideos"], label: "单次醒来观看视频数量", hint: "初筛的候选数；筛完再挑 2–3 条深读", kind: "number" },

      { group: "口味", path: ["preferences", "like"], label: "爱看", hint: "每行一个（也可用逗号分隔）", kind: "list" },
      { group: "口味", path: ["preferences", "dislike"], label: "不爱看", hint: "每行一个（也可用逗号分隔）", kind: "list" },

      { group: "工具链", path: ["toolsPath"], label: "工具目录", hint: "留空 = 用插件自带的 tools/ 或开发目录", kind: "text", wide: true },
    ];

    const getPath = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
    const setPath = (obj, path, value) => {
      let cur = obj;
      for (let i = 0; i < path.length - 1; i += 1) {
        const k = path[i];
        if (cur[k] == null || typeof cur[k] !== "object") cur[k] = typeof path[i + 1] === "number" ? [] : {};
        cur = cur[k];
      }
      cur[path[path.length - 1]] = value;
    };

    function useStyleOnce() {
      useEffect(() => {
        if (typeof document === "undefined") return;
        const existing = document.getElementById(CSS_TAG);
        if (existing) {
          if (existing.textContent !== CSS) existing.textContent = CSS;
        } else {
          const el = document.createElement("style");
          el.id = CSS_TAG;
          el.textContent = CSS;
          document.head.appendChild(el);
        }
      }, []);
    }

    // DSH 风格开关（白色轨道 + 深色圆钮，跟随主题 token）；返回 vnode，不额外套组件
    function switchButton({ checked, onChange, disabled, label }) {
      return h("button", {
        type: "button", role: "switch", "aria-checked": !!checked, "aria-label": label || undefined,
        className: "blw-switch", disabled: !!disabled,
        onClick: () => { if (!disabled) onChange(!checked); },
      }, h("span", { className: "blw-switch-knob" }));
    }

    function Row({ f, cfg, set }) {
      const raw = getPath(cfg, f.path) ?? f.defaultValue;
      const common = { className: "blw-input" + (f.wide ? " blw-wide" : "") };
      // list 字段（爱看/不爱看）：行内只放一个按钮，点击弹大输入框编辑；确定后才写回配置
      const listItems = Array.isArray(raw) ? raw.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
      const [listOpen, setListOpen] = useState(false);
      const [listDraft, setListDraft] = useState("");
      let control;
      if (f.kind === "list") {
        const draftCount = listDraft.split(/[\n,，]/).map((s) => s.trim()).filter(Boolean).length;
        control = h("div", null,
          h("button", {
            type: "button", className: "blw-btn blw-btn2", disabled: !!f.readOnly,
            title: listItems.length ? listItems.join("、") : "暂无条目",
            onClick: () => { setListDraft(listItems.join("\n")); setListOpen(true); },
          }, `编辑（${listItems.length} 项）`),
          listOpen ? h("div", {
            className: "blw-modal-mask", role: "presentation",
            onClick: (e) => { if (e.target === e.currentTarget) setListOpen(false); },
          }, h("div", { className: "blw-modal blw-list-modal", role: "dialog", "aria-modal": "true", "aria-label": `${f.label}编辑` },
            h("div", { className: "blw-modal-head" },
              h("div", { className: "blw-modal-title" }, `${f.label}（每行一个，也可用逗号分隔）`),
              h("div", { className: "blw-modal-actions" },
                h("button", { type: "button", className: "blw-btn blw-btn2", onClick: () => setListOpen(false) }, "取消"),
                h("button", { type: "button", className: "blw-btn", onClick: () => {
                  const arr = listDraft.split(/[\n,，]/).map((s) => s.trim()).filter(Boolean);
                  set(f.path, arr); setListOpen(false);
                } }, "确定"))),
            h("div", { className: "blw-list-modal-body" },
              h("textarea", {
                className: "blw-input blw-list-input", rows: 12, autoFocus: true, spellCheck: false,
                placeholder: "每行一个，也可用逗号分隔", value: listDraft,
                onChange: (e) => setListDraft(e.target.value),
              }),
              h("div", { className: "blw-hint", style: { marginTop: "8px" } }, `当前 ${draftCount} 项 · 空项会自动忽略；点「确定」后记得点底部「保存」`)))) : null);
      } else if (f.kind === "number") {
        control = h("input", { ...common, type: "number", step: "any", value: raw ?? "", readOnly: !!f.readOnly,
          onChange: (e) => set(f.path, e.target.value === "" ? undefined : Number(e.target.value)) });
      } else if (f.kind === "switch") {
        control = switchButton({ label: f.label, disabled: !!f.readOnly,
          checked: f.invert ? raw === false : !!raw,
          onChange: (v) => set(f.path, f.invert ? !v : v) });
      } else if (f.kind === "select") {
        control = h("select", { className: "blw-select", value: raw ?? "", disabled: !!f.readOnly,
          onChange: (e) => set(f.path, e.target.value) },
          f.options.map((o) => h("option", { key: o, value: o }, o)));
      } else {
        control = h("input", { ...common, value: raw ?? "", readOnly: !!f.readOnly,
          onChange: (e) => set(f.path, e.target.value) });
      }
      return h("div", { className: "blw-row" },
        h("div", null,
          h("div", { className: "blw-label" }, f.label, f.readOnly ? h("span", { className: "blw-badge" }, "只读") : null),
          f.hint ? h("div", { className: "blw-hint" }, f.hint) : null),
        control);
    }

    // ── 作息窗口编辑器（2026-10-18 主人画的草图）─────────────────────────
    //   ①  07:00 – 09:00   （醒来 1 次）   [x]
    //   ②  17:00 – 18:00   （醒来 1 次）   [x]
    //   [ + 添加窗口 ]
    //   每个窗口自带"醒来几次"；保存时把总和写回 night.maxWakesPerDay（工具链读它 ✓）
    const NUMS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];
    function WindowsEditor({ cfg, set }) {
      const wins = getPath(cfg, ["night", "windows"]);
      const list = Array.isArray(wins) ? wins : [];
      const upd = (i, patch) => set(["night", "windows"], list.map((w, j) => (j === i ? { ...w, ...patch } : w)));
      const del = (i) => set(["night", "windows"], list.filter((_, j) => j !== i));
      const add = () => set(["night", "windows"], [...list, { start: "20:00", end: "22:00", wakes: 1 }]);
      const timeInput = (v, onChange) =>
        h("input", { className: "blw-input", style: { width: "86px", minWidth: "86px" }, value: v ?? "", onChange: (e) => onChange(e.target.value) });
      return h("div", null,
        h("div", { className: "blw-rows" },
          list.length === 0
            ? h("div", { className: "blw-hint" }, "（没有窗口 = 永远不醒；至少加一个）")
            : list.map((w, i) =>
                h("div", { className: "blw-row", key: i },
                  h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
                    h("span", { className: "blw-hint", style: { minWidth: "18px" } }, NUMS[i] ?? String(i + 1)),
                    timeInput(w.start, (v) => upd(i, { start: v })),
                    h("span", { className: "blw-hint" }, "–"),
                    timeInput(w.end, (v) => upd(i, { end: v })),
                    h("span", { className: "blw-hint" }, "醒来"),
                    h("input", { className: "blw-input", style: { width: "56px", minWidth: "56px" }, type: "number", min: 1,
                      value: w.wakes ?? 1, onChange: (e) => upd(i, { wakes: Number(e.target.value) || 1 }) }),
                    h("span", { className: "blw-hint" }, "次")),
                  h("button", { className: "blw-btn blw-btn2", disabled: list.length <= 1, onClick: () => del(i), title: "删掉这个窗口" }, "×"))),
        h("div", { style: { marginTop: "8px" } },
          h("button", { className: "blw-btn blw-btn2", onClick: add }, "+ 添加窗口"))));
    }

    // ── 主动活动总闸（暂停/恢复）：放在「自主活动」区块最上面，方便找到 ──
    function PauseControl() {
      const [paused, setPaused] = useState(null);
      const [busy, setBusy] = useState(false);
      const [msg, setMsg] = useState("");
      const load = useCallback(async () => {
        try {
          const r = await fetch(`${API}/life`, { headers: { accept: "application/json" } });
          const j = await r.json();
          if (r.ok && j.ok && j.state) setPaused(!!j.state.paused);
        } catch {}
      }, []);
      useEffect(() => { load(); }, [load]);
      const toggle = async () => {
        setBusy(true); setMsg("");
        try {
          const r = await fetch(`${API}/life`, {
            method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ action: "pause", value: !paused }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          if (j.state) setPaused(!!j.state.paused);
          setMsg(!paused ? "已暂停" : "已恢复");
        } catch (e) { setMsg("✗ " + e.message); }
        finally { setBusy(false); }
      };
      return h("div", { className: "blw-row" },
        h("div", null,
          h("div", { className: "blw-label" }, "主动活动总开关"),
          h("div", { className: "blw-hint" }, paused === true
            ? "暂停全部主动活动：她不会主动刷视频、发评论或私信；配置保留。"
            : "当前运行中：她会按作息自主浏览、写日记并分享。暂停后全部主动行为都会停。")),
        h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } },
          h("button", { className: "blw-btn blw-btn2", onClick: toggle, disabled: busy || paused === null },
            busy ? "处理中…" : paused ? "恢复主动活动" : "暂停主动活动"),
          msg ? h("span", { className: msg.startsWith("✗") ? "blw-err" : "blw-hint", style: { marginTop: 0 } }, msg) : null));
    }

    // ── 她用的模型：列出 DSH 当前配置的模型，可跟随默认或单独指定（只影响她）──
    function ModelPicker({ cfg, set }) {
      const [data, setData] = useState(null);
      const [msg, setMsg] = useState("");
      const [busy, setBusy] = useState(false);
      const load = useCallback(async () => {
        setBusy(true);
        try {
          const r = await fetch(`${API}/models`, { headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          setData(j); setMsg("");
        } catch (e) { setMsg("读取模型列表失败：" + e.message); }
        finally { setBusy(false); }
      }, []);
      useEffect(() => { load(); }, [load]);
      const sel = cfg.herModel && cfg.herModel.provider && cfg.herModel.model ? cfg.herModel : null;
      const value = sel ? sel.provider + "\u0000" + sel.model : "";
      const models = Array.isArray(data?.models) ? data.models : [];
      const groups = new Map();
      for (const m of models) {
        if (!m || !m.provider || !m.model) continue;
        if (!groups.has(m.provider)) groups.set(m.provider, { name: m.providerName || m.provider, items: [] });
        groups.get(m.provider).items.push(m);
      }
      if (sel && !models.some((m) => m && m.provider === sel.provider && m.model === sel.model)) {
        if (!groups.has(sel.provider)) groups.set(sel.provider, { name: sel.provider, items: [] });
        groups.get(sel.provider).items.push({ provider: sel.provider, model: sel.model, name: sel.model + "（不在当前可用列表）" });
      }
      const labelOf = (p, m) => {
        const hit = models.find((x) => x && x.provider === p && x.model === m);
        if (hit && hit.name && hit.name !== hit.model) return `${hit.name}（${hit.model}）`;
        return m;
      };
      const defaultLabel = data?.default ? `${labelOf(data.default.provider, data.default.model)} · ${data.default.provider}` : "DSH 默认";
      return h("div", null,
        h("div", { className: "blw-rows" },
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "她用的模型"),
              h("div", { className: "blw-hint" }, "写日记、心情/分享欲、记忆归纳、回响审核，以及自主浏览/回复/私信会话都用它。选「跟随 DSH 默认」时随默认模型变动；单独指定只影响她，不改你的默认模型；推理强度用该模型默认。列表实时读取 DSH 的模型目录：在 DSH「模型」里新增/编辑提供商或 API Key 后，点「刷新模型列表」即可选到它。")),
            h("select", {
              className: "blw-select", style: { maxWidth: "100%" }, value, disabled: busy || !data,
              "aria-label": "她用的模型",
              onChange: (e) => {
                const v = e.target.value;
                if (!v) { set(["herModel"], { provider: "", model: "" }); return; }
                const i = v.indexOf("\u0000");
                set(["herModel"], { provider: v.slice(0, i), model: v.slice(i + 1) });
              },
            },
              h("option", { value: "" }, `跟随 DSH 默认（${defaultLabel}）`),
              ...Array.from(groups.values()).map((g) => h("optgroup", { key: g.name, label: g.name },
                ...g.items.map((m) => h("option", { key: m.provider + "\u0000" + m.model, value: m.provider + "\u0000" + m.model }, labelOf(m.provider, m.model)))))),
          ),
        ),
        msg ? h("div", { className: "blw-err" }, msg) : null,
        h("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "8px" } },
          h("button", { className: "blw-btn blw-btn2", onClick: load, disabled: busy }, busy ? "读取中…" : "刷新模型列表"),
          data ? h("span", { className: "blw-hint", style: { marginTop: 0 } }, sel ? `当前指定：${labelOf(sel.provider, sel.model)} · ${sel.provider}` : `当前跟随 DSH 默认：${defaultLabel}`) : null));
    }

    // ── 主人：填 UID 自动识别昵称（按 UID 查 whois），也可手动点「更新昵称」──
    function OwnerEditor({ cfg, set }) {
      const owner = cfg.owner ?? {};
      const [msg, setMsg] = useState("");
      const [busy, setBusy] = useState(false);
      const lastMid = useRef("");
      const fetchName = useCallback(async (midArg) => {
        const mid = String(midArg ?? owner.mid ?? "").trim();
        if (!/^\d{1,20}$/.test(mid)) { setMsg("UID 填纯数字后会自动识别昵称"); return; }
        setBusy(true);
        try {
          const r = await fetch(`${API}/whois?mid=${encodeURIComponent(mid)}`, { headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          set(["owner", "name"], j.name || "");
          setMsg(`✓ 已识别：${j.name}`);
        } catch (e) { setMsg("✗ 识别失败：" + e.message); }
        finally { setBusy(false); }
      }, [owner.mid, set]);
      useEffect(() => {
        const mid = String(owner.mid ?? "").trim();
        if (!/^\d{1,20}$/.test(mid) || lastMid.current === mid) return;
        const t = setTimeout(() => { lastMid.current = mid; fetchName(mid); }, 600);
        return () => clearTimeout(t);
      }, [owner.mid, fetchName]);
      const selfFields = FIELDS.filter((f) => f.group === "你（主人）" && f.path[0] === "self");
      return h("div", { key: "你（主人）" },
        h("div", { className: "blw-group" }, "你（主人）"),
        h("div", { className: "blw-rows" },
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "主人 UID"),
              h("div", { className: "blw-hint" }, "你的 B 站 UID；填好会自动识别昵称")),
            h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } },
              h("input", { className: "blw-input", placeholder: "纯数字", value: owner.mid ?? "", onChange: (e) => {
                const mid = e.target.value.replace(/\D/g, "");
                set(["owner", "mid"], mid);
                if (mid !== String(owner.mid ?? "")) set(["owner", "name"], "");
              } }),
              h("button", { className: "blw-btn blw-btn2", onClick: () => fetchName(), disabled: busy || !/^\d{1,20}$/.test(String(owner.mid ?? "")) },
                busy ? "识别中…" : "更新昵称"))),
          msg ? h("div", { className: msg.startsWith("✓") ? "blw-hint" : "blw-err", style: { padding: "0 0 6px" } }, msg) : null,
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "主人昵称", h("span", { className: "blw-badge" }, "自动")),
              h("div", { className: "blw-hint" }, "分享评论开头 @ 的就是它；只能按 UID 自动获取（改 UID 会自动重查，点「更新昵称」可手动刷新），不能手改")),
            h("input", { className: "blw-input", readOnly: true, placeholder: "填好 UID 后自动获取", value: owner.name ?? "" })),
          ...selfFields.map((f) => h(Row, { key: f.path.join("."), f, cfg, set }))));
    }

    // ── 朋友名单（分享评论可以同时 @ 的人）：UID + 昵称，可增删/按 UID 查昵称 ──
    function FriendKeywordsEditor({ friend, disabled, onChange }) {
      const items = (Array.isArray(friend?.keywords) ? friend.keywords : String(friend?.keywords ?? "").split(/[,，、\n]/))
        .map((k) => String(k ?? "").trim()).filter(Boolean);
      const [open, setOpen] = useState(false);
      const [draft, setDraft] = useState("");
      const name = String(friend?.name || friend?.mid || "朋友").trim();
      const count = draft.split(/[\n,，、]/).map((s) => s.trim()).filter(Boolean).length;
      return h("div", null,
        h("button", {
          type: "button", className: "blw-btn blw-btn2", disabled,
          title: items.length ? items.join("、") : "暂无关键词",
          onClick: () => { setDraft(items.join("\n")); setOpen(true); },
        }, `关键词（${items.length} 项）`),
        open ? h("div", {
          className: "blw-modal-mask", role: "presentation",
          onClick: (e) => { if (e.target === e.currentTarget) setOpen(false); },
        }, h("div", { className: "blw-modal blw-list-modal", role: "dialog", "aria-modal": "true", "aria-label": `${name}的相关关键词编辑` },
          h("div", { className: "blw-modal-head" },
            h("div", { className: "blw-modal-title" }, `${name} 的相关关键词（每行一个，也可用逗号分隔）`),
            h("div", { className: "blw-modal-actions" },
              h("button", { type: "button", className: "blw-btn blw-btn2", onClick: () => setOpen(false) }, "取消"),
              h("button", { type: "button", className: "blw-btn", onClick: () => {
                const arr = [...new Set(draft.split(/[\n,，、]/).map((s) => s.trim()).filter(Boolean))];
                onChange(arr); setOpen(false);
              } }, "确定"))),
          h("div", { className: "blw-list-modal-body" },
            h("textarea", {
              className: "blw-input blw-list-input", rows: 12, autoFocus: true, spellCheck: false,
              placeholder: "每行一个关键词，也可用逗号或顿号分隔\n例如：\n猫\n摄影\n鬼畜\n*\n（* 表示任何视频都匹配，可和其他关键词同时存在）",
              value: draft, onChange: (e) => setDraft(e.target.value),
            }),
            h("div", { className: "blw-hint", style: { marginTop: "8px" } },
              `当前 ${count} 项 · 空项会自动忽略；这些关键词用于匹配视频内容，命中才会 @ 这位朋友；填 * 表示任何视频都匹配（可与其他关键词并存，去掉 * 后恢复原关键词匹配）；点「确定」后记得点底部「保存」`)))) : null);
    }

    function FriendsEditor({ cfg, set }) {
      const list = Array.isArray(cfg.friends) ? cfg.friends : [];
      const [msg, setMsg] = useState("");
      const [allBusy, setAllBusy] = useState(false);
      const upd = (i, patch) => set(["friends"], list.map((f, j) => (j === i ? { ...f, ...patch } : f)));
      const del = (i) => set(["friends"], list.filter((_, j) => j !== i));
      const add = () => set(["friends"], [...list, { mid: "", name: "", enabled: true }]);
      const lookup = async (i) => {
        const mid = String(list[i]?.mid ?? "").trim();
        if (!/^\d{1,20}$/.test(mid)) { setMsg("✗ UID 需为纯数字"); return; }
        setMsg("查询中…");
        try {
          const r = await fetch(`${API}/whois?mid=${encodeURIComponent(mid)}`, { headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          upd(i, { name: j.name || "" });
          setMsg(`✓ ${mid} → ${j.name}`);
        } catch (e) { setMsg("✗ " + e.message); }
      };
      // 一键更新：按 UID 逐个查询（串行 + 间隔，避免并发触发风控），每查到一个就填回该朋友
      const updateAll = async () => {
        if (allBusy) return;
        const targets = list.map((f, i) => ({ i, mid: String(f?.mid ?? "").trim() })).filter((t) => /^\d{1,20}$/.test(t.mid));
        if (!targets.length) { setMsg("✗ 没有可更新的朋友：请先填写纯数字 UID"); return; }
        setAllBusy(true); setMsg(`更新中… 0/${targets.length}`);
        const working = list.map((f) => ({ ...f }));
        let ok = 0, fail = 0;
        const fails = [];
        const skipped = list.length - targets.length;
        try {
          for (let k = 0; k < targets.length; k++) {
            const { i, mid } = targets[k];
            setMsg(`更新中… ${k + 1}/${targets.length}`);
            try {
              const r = await fetch(`${API}/whois?mid=${encodeURIComponent(mid)}`, { headers: { accept: "application/json" } });
              const j = await r.json().catch(() => ({}));
              if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
              working[i] = { ...working[i], name: j.name || "" };
              ok++;
              set(["friends"], working.map((f) => ({ ...f })));
            } catch (e) {
              fail++;
              fails.push(`${mid}：${e.message}`);
            }
            if (k < targets.length - 1) await new Promise((res) => setTimeout(res, 350));
          }
        } finally { setAllBusy(false); }
        const parts = [`✓ 已更新 ${ok} 个朋友的昵称`];
        if (fail) parts.push(`✗ ${fail} 个失败（${fails.slice(0, 3).join("；")}${fails.length > 3 ? "…" : ""}）`);
        if (skipped) parts.push(`跳过 ${skipped} 个未填有效 UID 的朋友`);
        parts.push("改完记得点「保存」");
        setMsg(parts.join("；"));
      };
      return h("div", null,
        h("div", { className: "blw-hint" }, "朋友是公开评论分享时可能 @ 的人：分享评论先 @主人，再按「相关关键词」匹配视频的标题/简介/分区等内容，只有命中的已启用朋友才会被 @（没填关键词或没命中就不 @，不会硬 @）。填 UID 可点「更新昵称」自动带出，也可以手填昵称；点「关键词」按钮会弹出大输入框，每行一个（也可用逗号或顿号分隔）；关键词填 * 表示任何视频都匹配（可与其他关键词并存）。关掉开关只是不参与匹配，名单还保留。这里只保存名单，不会自动关注或私信。"),
        h("div", { className: "blw-rows" },
          list.length === 0
            ? h("div", { className: "blw-hint" }, "（还没有朋友）")
            : list.map((f, i) =>
                h("div", { className: "blw-friend-item", key: i },
                  h("div", { className: "blw-friend-line blw-friend-line-top" },
                    h("input", { className: "blw-input", disabled: allBusy, placeholder: "UID（纯数字）", value: f.mid ?? "", onChange: (e) => upd(i, { mid: e.target.value.replace(/\D/g, "") }) }),
                    h("input", { className: "blw-input", disabled: allBusy, placeholder: "昵称（@ 时用）", value: f.name ?? "", onChange: (e) => upd(i, { name: e.target.value }) }),
                    h(FriendKeywordsEditor, { friend: f, disabled: allBusy, onChange: (arr) => upd(i, { keywords: arr }) })),
                  h("div", { className: "blw-friend-line" },
                    h("div", { className: "blw-friend-group" },
                      h("button", { className: "blw-btn blw-btn2", onClick: () => lookup(i), disabled: allBusy || !String(f.mid ?? "").trim() }, "更新昵称"),
                      h("span", { className: "blw-hint", style: { marginTop: 0 } }, f.enabled === false ? "已关闭" : "已开启"),
                      switchButton({ label: `启用朋友 ${f.name || f.mid || i + 1}`, checked: f.enabled !== false, onChange: (v) => upd(i, { enabled: v }), disabled: allBusy })),
                    h("button", { className: "blw-btn blw-btn2", onClick: () => del(i), disabled: allBusy, title: "删掉这个朋友" }, "删除"))))),
        h("div", { style: { marginTop: "8px", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } },
          h("button", { className: "blw-btn blw-btn2", onClick: updateAll, disabled: allBusy || list.length === 0, title: "按每个朋友的 UID 逐个重新查询并更新昵称（包括已关闭的朋友）" },
            allBusy ? "更新中…" : "一键更新昵称"),
          h("button", { className: "blw-btn blw-btn2", onClick: add, disabled: allBusy }, "+ 添加朋友"),
          msg ? h("span", { className: msg.startsWith("✗") ? "blw-err" : "blw-hint", style: msg.startsWith("✗") ? { marginTop: 0 } : undefined }, msg) : null));
    }

    // ── 开关行（复选框 + 说明）──────────────────────────────────────────
    function SwitchRow({ label, hint, value, onChange, disabled }) {
      return h("div", { className: "blw-row" },
        h("div", null,
          h("div", { className: "blw-label" }, label),
          hint ? h("div", { className: "blw-hint" }, hint) : null),
        switchButton({ label, checked: !!value, onChange, disabled }));
    }

    // ── 【分享评论】（主动 @ 你）· 2026-10-18 主人给的排版 ────────────────
    function shareChannelsOf(value) {
      const via = value && !Array.isArray(value) && typeof value === "object" ? value.via : value;
      const raw = Array.isArray(via) ? via : [via];
      const picked = ["dm", "comment"].filter((c) => raw.includes(c));
      return picked.length ? picked : ["dm"];
    }

    function ShareEditor({ cfg, set }) {
      const s = cfg.share ?? {};
      const daily = cfg.quota?.shareDaily ?? 3;
      const qqOn = cfg.qq?.enabled === true;
      // 分享方式可多选 —— dm = 私信给你（带视频链接），comment = 在那个视频的评论区公开评论 @ 你（不用带链接）
      const enabled = s.enabled !== false;
      const channels = shareChannelsOf(s);
      const [notice, setNotice] = useState("");
      const toggleChannel = (channel, on) => {
        const next = ["dm", "comment"].filter((c) => (c === channel ? on : channels.includes(c)));
        if (!next.length) { setNotice("分享方式至少保留一种"); return; }
        setNotice("");
        set(["share", "via"], next);
      };
      return h("div", null,
        h(SwitchRow, {label:"允许主动分享", value:enabled, onChange:v=>set(["share","enabled"],v)}),
        enabled && h("div", {className:"blw-hint", style:{ marginTop: "10px" }},
          "分享给我的方式（可多选，至少保留一种；两种都开启时，她每次分享会选一种合适的方式，同一视频不会两边重复发）"),
        enabled && h(SwitchRow, {label:qqOn ? "QQ 官方机器人单聊" : "B 站私信（需互关）", hint:qqOn ? "用 QQ 官方机器人单聊你（只发文字；不再走 B 站私信）" : "用她的账号私信你，带视频链接", value:channels.includes("dm"), onChange:v=>toggleChannel("dm", v)}),
        enabled && h(SwitchRow, {label:"公开评论 @ 我", hint:qqOn ? "在那条视频的评论区公开评论并 @你（B站要求该小号绑定手机号；未绑定会被拒绝）；朋友按相关关键词命中才会 @" : "在那条视频的评论区公开评论并 @你（视频就在评论上方，不用带链接）；朋友按相关关键词命中才会 @", value:channels.includes("comment"), onChange:v=>toggleChannel("comment", v)}),
        notice ? h("div", {className:"blw-err"}, notice) : null,
        enabled && h("div", {className:"blw-row"},
          h("label",{htmlFor:"blw-share-limit"},"每日分享上限"),
          h("input",{id:"blw-share-limit",className:"blw-input",type:"number",min:0,max:20,value:daily,onChange:e=>set(["quota","shareDaily"],Number(e.target.value))})));
    }

    function ListenEditor({ cfg, set }) {
      const L=cfg.listen ?? {}, comments=L.comment!==false;
      const toggle=(key,label,value,hint)=>h(SwitchRow,{label,value,hint,onChange:v=>set(["listen",key],v)});
      return h("div",null,
        h("section",{"aria-label":"评论区监听"},
        h("div",{className:"blw-group"},"评论区监听"),
        toggle("comment","接收评论通知",comments),
        comments && h("div",{className:"blw-row"},
          h("label",{htmlFor:"blw-listen-scope"},"接收范围"),
          h("select",{id:"blw-listen-scope",className:"blw-select",value:L.scope ?? "both",onChange:e=>set(["listen","scope"],e.target.value)},
            h("option",{value:"both"},"直接回复和 @ 提及"),h("option",{value:"reply"},"仅直接回复"))),
        comments && toggle("onlyOwner","只处理主人的评论",!!L.onlyOwner),
        comments && toggle("oncePerPerson","同一人 30 天内最多回复一次",!!L.oncePerPerson),
        comments && toggle("allDay","作息窗口外也监听评论",!!L.allDay),
        comments && toggle("mentionSummary","响应主人的 @ 总结请求",!!L.mentionSummary,"通过通知渠道发送总结。")),
        h("section",{"aria-label":"私信监听"},
          h("div",{className:"blw-group"},"私信监听"),
          toggle("dm","接收主人的私信",!!L.dm),
          cfg.qq?.enabled === true ? h("div",{className:"blw-hint"},"QQ 官方机器人已启用：这里控制 QQ 官方单聊监听（只认主人 OpenID 的私聊）；B 站私信轮询已停用。") : null));
    }

    // ── 【待审核】（2026-10-18 主人选 B 档：她的回复先给你看，你点「发」才发）──────
    function DeliveryPanel(){
      const [state,setState]=useState(null),[error,setError]=useState('');
      const load=useCallback(async()=>{
        try{const r=await fetch(API+'/status');const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'读取失败');setState({...j.delivery,scheduler:j.scheduler,qq:j.qq,today:j.today,timezone:j.timezone});setError('')}
        catch(e){setError(e.message)}
      },[]);
      useEffect(()=>{load()},[load]);
      const last=state?.lastWake;
      const labels={accepted:'宿主已接受（未验证 agent 执行）',unconfirmed:'结果未确认，本次不会重投',dispatching:'等待宿主确认',failed:'投递失败'};
      return h('div',null,h('div',{className:'blw-group'},'运行概览'),
        state&&h('p',{className:'blw-hint'},`调度日期：${state.today} · 宿主时区：${state.timezone||'未知'}`),
        state?.scheduler&&h('p',{className:'blw-hint'},`调度阶段：${state.scheduler.activeRun?.stage||state.scheduler.status||'诊断不可用'} · 最近检查：${state.scheduler.lastTickAt?new Date(state.scheduler.lastTickAt).toLocaleString():'尚未检查'}`),
        state?.qq&&state.qq.state!=='disabled'&&h('p',{className:state.qq.state==='error'?'blw-err':'blw-hint'},`QQ 官方机器人：${state.qq.state}${state.qq.detail?' · '+state.qq.detail:''}`),
        state?.scheduler?.lastError&&h('p',{className:'blw-err'},'最近调度错误：'+state.scheduler.lastError.message),
        ...(state?.scheduler?.recent??[]).map((item,i)=>h('p',{key:i,className:'blw-hint'},`${new Date(item.at).toLocaleTimeString()} · ${item.kind} · ${item.reason}${item.stage?' · '+item.stage:''}${item.error?' · '+item.error:''}`)),
        h('p',{className:'blw-hint'},last?`上次唤醒投递：${labels[last.status]||last.status} · ${new Date(last.updatedAt).toLocaleString()}`:'尚无唤醒投递记录'),
        last?.error&&h('p',{className:'blw-hint'},last.error),
        state?.unconfirmed>0&&h('p',{className:'blw-err'},`${state.unconfirmed} 条投递待核查。检查 DSH 会话是否运行；不要直接重发未确认任务。`),
        state?.consecutiveFailures>=2&&h('p',{className:'blw-err'},'已连续两次或以上未确认唤醒，请检查 DSH 会话、权限与宿主日志。'),
        error&&h('p',{className:'blw-err'},error),
        h('button',{className:'blw-btn blw-btn2',onClick:load},'刷新运行状态'));
    }

    function CorpusPanel(){
      const [status,setStatus]=useState(null),[items,setItems]=useState([]),[total,setTotal]=useState(0),[filter,setFilter]=useState('pending'),[offset,setOffset]=useState(0);
      const [error,setError]=useState(''),[busy,setBusy]=useState(false),[chosen,setChosen]=useState(null),[topic,setTopic]=useState('general'),[intent,setIntent]=useState('reaction'),[note,setNote]=useState(''),[ack,setAck]=useState(false);
      const topics={animals:'动物',remix:'鬼畜',technology:'科技数码',food:'美食','daily-life':'生活',film:'影视',games:'游戏',history:'历史',outdoors:'户外',general:'通用'};
      const intents={reaction:'反应',observation:'观察',question:'提问','technical-help':'技术说明',discussion:'讨论'};
      async function run(action='list',extra={}){
        setBusy(true);setError('');
        try{
          const r=await fetch(API+'/corpus',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,status:filter,offset,limit:10,...extra})});const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'操作失败');setStatus(j.state);
          if(action==='list'){setItems(j.result.items);setTotal(j.result.total)}
          else if(action==='export'){const url=URL.createObjectURL(new Blob([JSON.stringify(j.result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='whale-corpus-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
          else {setChosen(null);const q=await fetch(API+'/corpus',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'list',status:filter,offset,limit:10})});const z=await q.json();if(!q.ok||!z.ok)throw Error(z.error||'刷新失败');setItems(z.result.items);setTotal(z.result.total)}
        }catch(e){setError(e.message)}finally{setBusy(false)}
      }
      useEffect(()=>{run('list')},[filter,offset]);
      const button=(text,fn,disabled=false)=>h('button',{className:'blw-btn blw-btn2',disabled:busy||disabled,onClick:fn},text);
      const select=(value,set,options)=>h('select',{className:'blw-select',value,onChange:e=>set(e.target.value)},Object.entries(options).map(([id,label])=>h('option',{key:id,value:id},label)));
      return h('details',null,h('summary',{className:'blw-group'},'表达参考库与语料审核'),
        h('p',{className:'blw-hint'},'这里只审核写法，不认证作者身份、不确认视频事实、不写入主人记忆。CSV 导入命令：node tools/bili.mjs corpus import <文件或目录>。新导入内容不会自动进入参考。'),
        status&&h('p',{className:'blw-hint'},`可用 ${status.approved}（内置 ${status.seed}） · 待审 ${status.pending} · 隔离 ${status.quarantined} · 版本 ${status.version}`),
        select(filter,v=>{setFilter(v);setOffset(0);setChosen(null)},{pending:'待审核',quarantined:'隔离观察',approved:'已批准/内置',rejected:'已拒绝'}),button('刷新',()=>run('list')),button('导出',()=>run('export')),
        h('div',{className:'blw-hint'},`第 ${offset+1}–${Math.min(total,offset+items.length)} 条 / 共 ${total}`),
        ...items.map(item=>h('div',{key:item.id,className:'blw-row'},h('div',null,h('div',null,item.text),h('div',{className:'blw-hint'},JSON.stringify({id:item.id,title:item.title,bvid:item.bvid,topic:item.topic,intent:item.intent,flags:item.flags,source:item.source}))),button('查看并标注',()=>{setChosen(item);setTopic(item.topic);setIntent(item.intent);setAck(false);setNote('')}),filter==='approved'&&button('撤销',()=>run('revoke',{id:item.id})))),
        button('上一页',()=>setOffset(Math.max(0,offset-10)),offset===0),button('下一页',()=>setOffset(offset+10),offset+items.length>=total),
        chosen&&h('div',null,h('pre',{className:'blw-out'},chosen.text),select(topic,setTopic,topics),select(intent,setIntent,intents),h('input',{className:'blw-input',value:note,placeholder:'审核说明',onChange:e=>setNote(e.target.value)}),h('label',null,h('input',{type:'checkbox',checked:ack,onChange:e=>setAck(e.target.checked)}),'已查看候选标记'),
          button('批准为写法参考',()=>run('review',{id:chosen.id,review:{action:'approve',topic,intent,note,acknowledgeFlags:ack}}),filter==='approved'),button('拒绝',()=>run('review',{id:chosen.id,review:{action:'reject',note}}),filter==='approved')),
        error&&h('div',{className:'blw-err',role:'alert'},error));
    }

    function LifePanel() {
      const [state,setState]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
      const [query,setQuery]=useState(''),[result,setResult]=useState(''),[note,setNote]=useState('');
      const [proposal,setProposal]=useState('{"type":"memory","text":"","sourceIds":[],"visibility":"private"}');
      const [eventId,setEventId]=useState(''),[receipt,setReceipt]=useState(''),[verified,setVerified]=useState(false);
      const [learning,setLearning]=useState(null),[freshBusy,setFreshBusy]=useState(false);
      const [freshMessage,setFreshMessage]=useState(''),[freshError,setFreshError]=useState('');
      const freshLock=useRef(false);
      const pick=(...keys)=>{for(const key of keys){const value=learning?.freshness?.[key]??learning?.[key];if(value!==undefined&&value!==null)return value}};
      const scalar=value=>value===undefined||value===null||value===''?'—':String(value);
      const yesNo=value=>typeof value==='boolean'?(value?'已归纳':'未归纳'):'—';
      const age=value=>{
        if(value===undefined||value===null||value==='')return '—';
        if(typeof value==='string'&&!Number.isFinite(Number(value)))return value;
        const ms=Number(value);if(!Number.isFinite(ms)||ms<0)return '—';
        const minutes=Math.floor(ms/60000);if(minutes<1)return '<1 分钟';
        if(minutes<60)return minutes+' 分钟';
        const hours=Math.floor(minutes/60);if(hours<48)return hours+' 小时 '+(minutes%60)+' 分';
        return Math.floor(hours/24)+' 天 '+(hours%24)+' 小时';
      };
      const time=value=>{
        if(value===undefined||value===null||value==='')return '—';
        const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour12:false}):'—';
      };
      const workerRunning=['running','busy'].includes(learning?.worker?.status??state?.formationWorker?.status);
      async function run(action,params={}) {
        setBusy(true);setError('');
        try {
          const r=await fetch(API+'/life',action?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...params})}:{});
          const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'操作失败');
          if(j.state)setState(j.state);
          if(action==='learning-status')setLearning(j.result??null);
          if(action==='export'){
            const url=URL.createObjectURL(new Blob([JSON.stringify(j.result,null,2)],{type:'application/json'}));
            const a=document.createElement('a');a.href=url;a.download='whale-life-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
          } else if(j.result)setResult(JSON.stringify(j.result,null,2));
        } catch(e){setError(e.message)} finally{setBusy(false)}
      }
      async function loadLearning() {
        const r=await fetch(API+'/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'learning-status'})});
        const j=await r.json();if(!r.ok||!j.ok)throw Error(j.error||'记忆新鲜度读取失败');
        setLearning(j.result??null);return j.result;
      }
      async function freshNow() {
        if(freshLock.current||freshBusy||workerRunning)return;
        freshLock.current=true;setFreshBusy(true);setFreshMessage('');setFreshError('');
        try {
          const r=await fetch(API+'/learning/fresh-now',{method:'POST',headers:{'content-type':'application/json',accept:'application/json'},body:'{}'});
          const j=await r.json();
          if(!r.ok||j.ok===false){const failure=Error(j.error||'立即保鲜失败');failure.code=j.code??j.errorCode;throw failure}
          if(j.state)setState(j.state);
          if(j.result?.freshness||j.result?.worker)setLearning(j.result);
          else if(j.freshness||j.worker)setLearning(j);
          else await loadLearning();
          setFreshMessage(j.result?.message??j.message??'已提交立即保鲜');
        } catch(e){setFreshError((e.code?e.code+'：':'')+e.message)} finally{freshLock.current=false;setFreshBusy(false)}
      }
      useEffect(()=>{run();loadLearning().catch(e=>setError(e.message))},[]);
      const button=(label,action,params={},disabled=false)=>h('button',{className:'blw-btn blw-btn2',disabled:busy||disabled,onClick:()=>run(action,params)},label);
      const input=(value,set,placeholder)=>h('input',{className:'blw-input',value,placeholder,onChange:e=>set(e.target.value)});
      const row=(key,...children)=>h('div',{key,className:'blw-row'},...children);
      return h('details',null,h('summary',{className:'blw-group'},'记忆、线程与长期运行管理'),
        h('p',{className:'blw-hint'},'支持唤醒时后台归纳，普通理解经独立提取与复核形成；明确长期要求才可成为规则。推断可被纠正。导出含私密记录。'),
        h('div',{className:'blw-row','data-testid':'learning-freshness'},h('div',null,
          h('div',null,'记忆新鲜度'),
          h('div',{className:'blw-hint'},'新鲜度：最近主人消息 '+yesNo(pick('latestOwnerConsumed','latestOwnerLearned'))+' · 最新未处理 '+age(pick('newestUnprocessedAgeMs','latestUnprocessedAgeMs'))),
          h('div',{className:'blw-hint'},'待处理：主事件 '+scalar(pick('unconsumedPrimary'))+' · sent 背景 '+scalar(pick('unconsumedSent'))+' · 最老 '+age(pick('oldestUnprocessedAgeMs'))+' · 冷存储 '+scalar(pick('archivedUnprocessed'))),
          h('div',{className:'blw-hint'},'今日：成功 '+scalar(pick('todayCommitted'))+' / '+scalar(pick('todayDailyLimit'))+' · 尝试 '+scalar(pick('todayAttempts'))),
          h('div',{className:'blw-hint'},'运行：'+scalar(pick('currentStage')??learning?.worker?.stage??learning?.worker?.status??state?.formationWorker?.stage??state?.formationWorker?.status)+' · 上次成功 '+time(pick('lastSuccessAt','lastCommittedAt'))),
          h('div',{className:'blw-hint'},'最近失败码 '+scalar(pick('lastFailureCode','recentFailureCode'))+' · 下次重试 '+time(pick('nextRetryAt'))),
          h('button',{className:'blw-btn',disabled:freshBusy||workerRunning,onClick:freshNow},freshBusy?'保鲜中…':workerRunning?'归纳运行中':'立即保鲜'),
          freshMessage&&h('div',{className:'blw-hint'},freshMessage),freshError&&h('div',{className:'blw-err',role:'alert'},freshError))),
        state?.formationWorker&&h('p',{className:state.formationWorker.status==='unavailable'?'blw-err':'blw-hint'},'自动归纳：'+state.formationWorker.status+' · '+(state.formationWorker.reason??state.formationWorker.stage??'')),
        button('刷新'),state&&button(state.paused?'恢复主动活动':'暂停主动活动','pause',{value:!state.paused}),
        button('动态记忆状态','dynamic-status'),button('预览动态字段迁移','memory-migrate'),button('应用动态字段迁移','memory-migrate',{apply:true}),button('学习状态','learning-status'),button('行为轨迹','traces'),button('维护短期状态','maintain'),button('归档','archive'),h('span',{className:'blw-hint'},'冷存储整理，不等于完成归纳'),button('导出完整记录','export'),button('预览旧日记迁移','migrate'),button('应用旧日记快照迁移','migrate',{apply:true}),button('重建检索索引','rebuild-index'),button('校验恢复检查点','replay-check'),button('绑定旧日记（仅私人可读）','bind-legacy',{name:'whale-diary.md'}),button('绑定私人日记','bind-legacy',{name:'whale-diary-private.md'}),
        state&&h('div',{className:'blw-hint'},`近期事件 ${state.events} · 归档 ${state.archives} · 未确认发送 ${state.pending.length}`),
        row('search',input(query,setQuery,'搜索来源/旧经历'),button('检索（含归档）','search',{query})),
        row('note',input(note,setNote,'你的反馈原文'),button('保存主人反馈','owner-note',{text:note},!note.trim())),
        h('p',{className:'blw-hint'},'复制上方反馈返回的事件 ID 到 sourceIds。偏好：type=preference，effect=exclude/prefer，scope={scene:watch/recommend/public/private/all,field:keyword/author/bvid/mention-owner,value:对象}。expiresAt 为毫秒时间戳；baseId 可替换旧记忆。人格用 type=persona，不改核心规则。表达策略用 type=expression_policy、scope.scenes、policy.defaultBehavior 和 policy.exceptions（条件、行为、来源）；审核前核对完整例外。'),
        h('textarea',{className:'blw-input',style:{width:'100%',height:100},value:proposal,onChange:e=>setProposal(e.target.value),'aria-label':'记忆提案 JSON'}),
        h('button',{className:'blw-btn blw-btn2',disabled:busy,onClick:()=>{try{run('propose',{proposal:JSON.parse(proposal)})}catch(e){setError(e.message)}}},'提交提案'),
        ...(state?.proposals??[]).filter(p=>p.status==='pending').map(p=>row(p.id,
          h('div',null,h('strong',null,p.type+' · '+p.text),h('div',{className:'blw-hint'},JSON.stringify({id:p.id,sourceIds:p.sourceIds,scope:p.scope,visibility:p.visibility,expiresAt:p.expiresAt,baseId:p.baseId,baseVersion:p.baseVersion,policy:p.policy,derivedFrom:p.derivedFrom}))),
          button('查看来源','sources',{ids:p.sourceIds}),p.type!=='reopen'&&button('接受','accept',{id:p.id,expectedRevision:state.revision}),button('拒绝','reject',{id:p.id}))),
        ...(state?.memories??[]).filter(m=>m.active).map(m=>row(m.id,h('div',null,m.text,h('div',{className:'blw-hint'},'ID '+m.id+' · '+m.type+' · '+JSON.stringify({scope:m.scope,version:m.version,policy:m.policy,recallEnabled:m.recallEnabled,epistemic:m.epistemic,independentDays:m.independentDays,relatedEvents:m.relevance?.version===(m.version??1)?m.relevance.tags.length:0,relationNeedsReview:!!m.relevance?.reviewNeeded,behaviorLinks:m.behaviorLinks,reviewAfter:m.reviewAfter}))),button(m.recallEnabled===false?'恢复取回':'停止取回','suppress',{id:m.id,value:m.recallEnabled!==false}),button('查看动态解释','memory-explain',{id:m.id}),button('保护保存','memory-retention',{id:m.id,protect:true,reason:'主人在管理页要求保护保存'}),button('取消保护','memory-retention',{id:m.id,protect:false}),button('撤销 / 回退该变化','revoke',{id:m.id}))),
        h('p',{className:'blw-hint'},'线程恢复：先检索该线程的新收件事件，填入 ID；冷却和当日预算不会被清空。'),
        input(eventId,setEventId,'新收件事件 ID'),
        ...(state?.threads??[]).slice(-30).map(t=>row(t.key,h('div',null,`${t.key} · ${t.status} · 本段 ${t.count} / 当日 ${t.daily} · ${t.reason||''}`),button('结束','close',{thread:t.key}),button('确认新问题并恢复','reopen',{thread:t.key,eventId},!eventId))),
        h('p',{className:'blw-hint'},'未确认发送必须先到平台回读。确认未发出才解锁；确认已发出请填写平台回执 ID。'),
        h('label',null,h('input',{type:'checkbox',checked:verified,onChange:e=>setVerified(e.target.checked)}),'我已在平台核查'),input(receipt,setReceipt,'平台回执 ID'),
        ...(state?.pending??[]).map(p=>row(p.id,h('div',null,p.channel+' → '+p.target),button('确认已发出','resolve',{id:p.id,status:'sent',receipt,confirmed:verified},!verified||!receipt),button('确认未发出','resolve',{id:p.id,status:'not-sent',confirmed:verified},!verified))),
        h('details',null,h('summary',null,'议程 / 活动预算 / 人格版本'),h('pre',{className:'blw-out'},JSON.stringify({agenda:state?.agenda,leases:state?.leases,activities:state?.activities,persona:state?.memories?.filter(m=>m.type==='persona')},null,2))),
        error&&h('div',{className:'blw-err',role:'alert'},error),result&&h('pre',{className:'blw-out'},result));
    }

    function PendingEditor() {
      const [items, setItems] = useState([]);
      const [busy, setBusy] = useState("");
      const [msg, setMsg] = useState("");

      const load = useCallback(async () => {
        try { const r = await fetch(`${API}/pending`, { headers: { accept: "application/json" } }); const j = await r.json(); if(!r.ok||j.ok===false)throw Error(j.error??"草稿读取失败"); setItems(j.items ?? []) } catch { setMsg("草稿刷新失败，请检查连接或诊断记录") }
      }, []);
      useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t) }, [load]);

      const act = async (id, what) => {
        setBusy(id + what); setMsg("");
        try {
          const r = await fetch(`${API}/pending/${what}`, {
            method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ id }),
          });
          const j = await r.json().catch(() => ({}));
          setMsg(j.ok
            ? (what === "approve" ? `✓ 已发出${j.rpid ? " · rpid=" + j.rpid : ""}` : "✓ 已删掉（也记了一笔「否」✓）")
            : `✗ ${j.error ?? "失败"}`);
          await load();
        } catch (e) { setMsg("✗ " + e.message) } finally { setBusy("") }
      };

      return h("div", null,
        h("div", { className: "blw-group" }, "待审核" + (items.length ? `（${items.length} 条）` : "")),
        h("div", { className: "blw-hint", style: { marginTop: "2px" } }, "她回复别人之前，草稿先到这儿 —— 你点「发」才发 ✓（否掉也会记一笔，她会学着改 ✓）"),
        h("div", { className: "blw-rows" },
          items.length === 0
            ? h("div", { className: "blw-hint", style: { padding: "8px 0" } }, "（队列是空的 ✓）")
            : items.map((x) => h("div", { className: "blw-row", key: x.id },
              h("div", null,
                h("div", { className: "blw-label" }, `→ ${x.who || "对方"}`, h("span", { className: "blw-badge" }, String(x.at ?? "").slice(5, 16).replace("T", " "))),
                x.src ? h("div", { className: "blw-hint" }, `他说：${String(x.src).slice(0, 80)}`) : null,
                h("div", { className: "blw-hint", style: { color: "var(--dsw-alias-label-primary)", marginTop: "4px" } }, `你要回：${x.message}`)),
              h("div", { style: { display: "flex", gap: "6px" } },
                h("button", { className: "blw-btn", disabled: !!busy, onClick: () => act(x.id, "approve") }, busy === x.id + "approve" ? "发出中…" : "发"),
                h("button", { className: "blw-btn blw-btn2", disabled: !!busy, onClick: () => act(x.id, "reject") }, "删"))))),
        msg ? h("div", { className: msg.startsWith("✓") ? "blw-hint" : "blw-err" }, msg) : null);
    }

    // ── 她的足迹 / 窗台：只读生活视图，不接管 LifePanel 的运维职责 ──────
    const footprintList = value => Array.isArray(value) ? value : [];
    const footprintTime = value => {
      const numeric = Number(value);
      if (Number.isFinite(numeric) && numeric > 0) return numeric;
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const footprintDay = value => {
      const at = footprintTime(value);
      return at ? new Date(at + 8 * 3600 * 1000).toISOString().slice(0, 10) : "未知日期";
    };
    const footprintClock = value => {
      const at = footprintTime(value);
      return at ? new Date(at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Shanghai" }) : "--:--";
    };
    const safeExternal = value => {
      if (!value) return null;
      try {
        const url = new URL(String(value));
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
        return url.href;
      } catch { return null }
    };
    const validBv = value => {
      const bv = String(value ?? "");
      return /^BV[0-9A-Za-z]{10}$/.test(bv) ? bv : null;
    };
    const footprintVideoUrl = item => safeExternal(item?.url ?? item?.link)
      ?? (validBv(item?.bv) ? `https://www.bilibili.com/video/${item.bv}` : null);
    const frameAssetUrl = frame => {
      const assetId = String(frame?.assetId ?? "");
      if (!/^[a-f0-9]{16}$/.test(assetId)) return null;
      const expected = `${API}/frames/${assetId}`;
      return frame.thumbUrl == null || frame.thumbUrl === expected ? expected : null;
    };
    const auditValue = value => ["string", "number", "boolean"].includes(typeof value) ? String(value) : "—";

    function FootprintsPanel() {
      const [data, setData] = useState(null);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const [refreshedAt, setRefreshedAt] = useState(0);
      const [brokenFrames, setBrokenFrames] = useState({});
      const [openAudit, setOpenAudit] = useState(null);
      const loadLock = useRef(false);
      const load = useCallback(async () => {
        if (loadLock.current) return;
        loadLock.current = true; setBusy(true); setError("");
        try {
          const response = await fetch(`${API}/footprints?days=7`, { headers: { accept: "application/json" } });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || result.ok === false) throw Error("FOOTPRINTS_UNAVAILABLE");
          const payload = result.result ?? result;
          if (!payload || typeof payload !== "object") throw Error("FOOTPRINTS_INVALID");
          setData(payload); setRefreshedAt(Date.now()); setBrokenFrames({});
        } catch { setError("足迹暂时读不到，请稍后再试。") }
        finally { loadLock.current = false; setBusy(false) }
      }, []);
      useEffect(() => { load() }, [load]);

      const shelf = data?.shelf ?? {};
      const frames = footprintList(shelf.frames);
      const appointments = footprintList(shelf.appointments);
      const pockets = footprintList(shelf.pockets);
      const haunts = footprintList(shelf.haunts);
      const generatedAt = footprintTime(data?.generatedAt) || Date.now();
      const requestedDay = typeof data?.range?.day === "string" ? data.range.day : "";
      const today = /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) && Number.isFinite(Date.parse(`${requestedDay}T00:00:00Z`)) ? requestedDay : footprintDay(generatedAt);
      const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
      const dayLabel = day => day === today ? "今天" : day === yesterday ? "昨天" : day;
      const fuzzyAppointment = item => {
        const at = footprintTime(item.dueAt);
        if (!at) return "等她想起来的时候";
        const day = footprintDay(at);
        const hour = Number(new Date(at + 8 * 3600 * 1000).toISOString().slice(11, 13));
        const part = hour < 6 ? "凌晨" : hour < 11 ? "上午" : hour < 14 ? "中午前后" : hour < 18 ? "下午" : hour < 23 ? "晚上" : "夜里";
        return `${dayLabel(day)}${part} · ${footprintClock(at)}`;
      };
      const pocketFreshness = item => {
        if (typeof item.freshness === "string" && item.freshness) return item.freshness;
        const expiresAt = footprintTime(item.expiresAt);
        if (!expiresAt) return "还带着一点新鲜感";
        const left = expiresAt - generatedAt;
        if (left <= 0) return "新鲜感快散了";
        return left < 86400000 ? `还新鲜约 ${Math.max(1, Math.ceil(left / 3600000))} 小时` : `还新鲜约 ${Math.ceil(left / 86400000)} 天`;
      };
      const cards = [
        ...frames.map((frame, index) => {
          const key = String(frame.itemId ?? frame.assetId ?? index);
          const assetUrl = frameAssetUrl(frame);
          const videoUrl = footprintVideoUrl(frame);
          const broken = brokenFrames[key] === true;
          const media = !assetUrl || broken
            ? h("div", { className: "blw-frame-placeholder", role: "img", "aria-label": "精选帧暂时不可用" }, "这张帧暂时不在相册里")
            : h("img", { className: "blw-frame-thumb", src: assetUrl, alt: `精选帧 ${frame.bv ?? ""} ${auditValue(frame.timeSec)} 秒`, width: 120, height: 68, loading: "lazy", onError: () => setBrokenFrames(state => ({ ...state, [key]: true })) });
          const primaryUrl = videoUrl ?? assetUrl;
          return h("div", { className: "blw-shelf-card", "data-shelf-kind": "frame", key: `frame-${key}` },
            primaryUrl ? h("a", { href: primaryUrl, target: "_blank", rel: "noopener noreferrer nofollow", title: videoUrl ? "跳到当时的视频" : "查看原图" }, media) : media,
            h("div", null, String(frame.why || "她留下了一格画面")),
            h("div", { className: "blw-hint" }, `${frame.bv ?? "未记住 BV"} · P${auditValue(frame.p)} · ${auditValue(frame.timeSec)} 秒`),
            h("div", { className: "blw-hint" },
              assetUrl ? h("a", { href: assetUrl, target: "_blank", rel: "noopener noreferrer" }, "原图") : null,
              assetUrl && videoUrl ? " · " : null,
              videoUrl ? h("a", { href: videoUrl, target: "_blank", rel: "noopener noreferrer nofollow" }, "视频") : null));
        }),
        ...appointments.map((item, index) => h("div", { className: "blw-shelf-card", "data-shelf-kind": "appointment", key: `appointment-${item.itemId ?? index}` },
          h("div", { className: "blw-hint" }, fuzzyAppointment(item)),
          h("div", null, String(item.note || item.target || "给自己留了一张纸条")))),
        ...pockets.map((item, index) => h("div", { className: "blw-shelf-card", "data-shelf-kind": "pocket", key: `pocket-${item.itemId ?? index}` },
          h("div", null, `「${String(item.phrase || "一句刚捡到的话")}」`),
          item.why ? h("div", { className: "blw-hint" }, String(item.why)) : null,
          h("div", { className: "blw-hint" }, pocketFreshness(item)))),
        ...haunts.map((item, index) => h("div", { className: "blw-shelf-card", "data-shelf-kind": "haunt", key: `haunt-${item.itemId ?? index}` },
          h("div", { className: "blw-hint" }, "熟店 / 未解的小念想"),
          h("div", null, String(item.note || item.target || "还想再回来看看")))),
      ];

      const entries = [
        ...footprintList(data?.videos).map(item => ({
          ...item, kind: "video", eventId: item.eventId ?? item.id,
          verb: ["skip", "skipped", "dismissed"].includes(item.status) ? "划走了一部片" : "看了一部片",
          text: String(item.title || item.why || item.bv || "没记住标题"), url: footprintVideoUrl(item),
        })),
        ...footprintList(data?.comments).map(item => ({
          ...item, kind: "comment", eventId: item.eventId ?? item.id, rpid: item.rpid ?? item.receipt,
          verb: "留下了一条评论", text: String(item.text || "没说太多"), url: safeExternal(item.url ?? item.link),
        })),
        ...footprintList(data?.diaries).map(item => ({
          ...item, kind: "diary", eventId: item.eventId ?? item.id,
          verb: item.scope === "private" ? "写了一页私人日记" : "写了一页公开日记", text: String(item.text || "只留了一小段话"), url: null,
        })),
        ...[...footprintList(data?.echoes), ...footprintList(data?.replies)].map(item => ({
          ...item, kind: "echo", eventId: item.eventId ?? item.id, rpid: item.rpid ?? item.replyRpid ?? item.receipt,
          quiet: item.ad === true || item.silenced === true || item.muted === true || ["ad", "ignored", "silenced"].includes(item.disposition),
          verb: "收到了一条评论回声", text: String(item.reply ?? item.text ?? item.message ?? "有人回了她一句"),
          title: String(item.title ?? item.videoTitle ?? item.originalComment ?? ""), url: safeExternal(item.url ?? item.link),
        })),
      ].sort((a, b) => footprintTime(b.at) - footprintTime(a.at));
      const visibleEntries = entries.filter(item => !item.quiet);
      const quietEntries = entries.filter(item => item.quiet);
      const groups = new Map();
      for (const item of visibleEntries) {
        const day = footprintDay(item.at);
        if (!groups.has(day)) groups.set(day, []);
        groups.get(day).push(item);
      }
      const renderAudit = (item, key) => {
        const open = openAudit === key;
        return h("details", { className: "blw-footprint-audit", open },
          h("summary", { onClick: event => { event.preventDefault(); setOpenAudit(open ? null : key) } }, "审计详情"),
          open ? h("div", { className: "blw-audit-grid" },
            ...["bv", "p", "timeSec", "rpid", "visibility", "eventId", "itemId"].map(field =>
              h("div", { key: field }, `${field}=${auditValue(item[field])}`))) : null);
      };
      const renderEntry = (item, key) => h("div", { className: "blw-footprint-entry", key },
        h("div", { className: "blw-footprint-time" }, footprintClock(item.at)),
        h("div", { className: "blw-footprint-body" },
          h("div", null, item.verb),
          h("div", { className: "blw-hint" },
            item.title ? h("div", null, item.title) : null,
            item.url ? h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer nofollow" }, item.text) : item.text),
          renderAudit(item, key)));
      const sortedDays = [...groups.keys()].sort().reverse();

      return h("div", { "data-testid": "footprints-panel" },
        h("div", { className: "blw-actions", style: { borderTop: "none", marginTop: "4px", paddingTop: "0" } },
          h("button", { className: "blw-btn blw-btn2", type: "button", disabled: busy, onClick: load }, busy ? "刷新中…" : "刷新足迹"),
          refreshedAt ? h("span", { className: "blw-hint", "data-testid": "footprints-refresh-time", role: "status" },
            `最近刷新 ${new Date(refreshedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`) : null,
          h("span", { className: "blw-hint" }, "手动刷新 · 只读最近 7 天")),
        error ? h("div", { className: "blw-err", role: "alert" }, error) : null,
        h("section", { "aria-label": "窗台" },
          h("div", { className: "blw-group" }, "窗台"),
          cards.length ? h("div", { className: "blw-shelf" }, ...cards) : h("div", { className: "blw-hint" }, "窗台现在空空的")),
        h("section", { "aria-label": "今天与昨天" },
          h("div", { className: "blw-group" }, "今天与昨天"),
          h("div", { className: "blw-hint" }, "只放真实发生过的小事；审计细节默认收起。"),
          sortedDays.length ? sortedDays.map(day => h("div", { className: "blw-footprint-day", key: day },
            h("div", { className: "blw-label" }, dayLabel(day)),
            ...groups.get(day).map((item, index) => renderEntry(item, `${day}-${index}`)))) : h("div", { className: "blw-hint" }, "这几天还没有留下足迹"),
          quietEntries.length ? h("details", { className: "blw-quiet-replies", open: false },
            h("summary", null, `广告与已静默回复（${quietEntries.length}）`),
            ...quietEntries.map((item, index) => renderEntry(item, `quiet-${index}`))) : null));
    }

    // ── 【消息推送】（她看完一轮，把摘要送到哪）· 2026-10-18 主人给的排版 ──────
    function NotifyEditor({ cfg, set, save }) {
      const n = cfg.notify ?? {};
      // 旧配置里可能是 stdout / file → 界面上按「不推送」显示（不误导 ✓），选新方式时会被覆盖 ✓
      const type = ["none", "desktop", "dm", "webhook", "command"].includes(n.type) ? n.type : "none";
      const [testing, setTesting] = useState(false);
      const [testOut, setTestOut] = useState("");
      const setType = (v) => set(["notify", "type"], v);
      const test = async () => {
        setTesting(true); setTestOut("…正在保存设置（测试前先落盘 ✓）\n");
        try {
          // 2026-10-19：测试前**先保存** ✓
          //   以前测试读的是磁盘上的旧配置 → "点了别的单选、测试却还发到旧通道" ✗
          //   现在"你看到的就是你测的" ✓
          if (!await save()) { setTestOut("设置保存失败，请先检查保存提示。"); return; }
          const r = await fetch(`${API}/notify-test`, { method: "POST", headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          setTestOut((j.ok ? "✓ 已发送（设置已自动保存 ✓）\n" : "✗ 失败（设置已自动保存 ✓）\n") + (j.out || "") + (j.err ? "\n" + j.err : ""));
        } catch (e) { setTestOut("✗ " + e.message); } finally { setTesting(false); }
      };
      const box = { className: "blw-out", style: { marginTop: "8px" } };
      return h("div", null,
        h("div", { className: "blw-group" }, "消息推送"),
        h("div", { className: "blw-rows" },
          h("div", { className: "blw-row" },
            h("label", {htmlFor:"blw-notify-channel"}, "推送渠道"),
            h("select", {id:"blw-notify-channel",className:"blw-select",value:type,onChange:e=>setType(e.target.value)},
              [["none","不推送"],["desktop","桌面通知"],["dm","B 站私信"],["webhook","Webhook"],["command","自定义命令"]]
                .map(([value,label])=>h("option",{key:value,value},label)))),
          type === "webhook" ? h("div", null,
            h("div", { className: "blw-row" },
              h("div", null, h("div", { className: "blw-label" }, "Webhook 地址"),
                h("div", { className: "blw-hint" }, "飞书 / 钉钉 / 企业微信 / QQ机器人 / WorkBuddy —— 把机器人给的地址贴进来就行（报文按域名自动适配 ✓）")),
              h("input", { className: "blw-input blw-wide", style: { minWidth: "300px" }, value: n.url ?? "", placeholder: "https://open.feishu.cn/open-apis/bot/v2/hook/…", onChange: (e) => set(["notify", "url"], e.target.value) })),
            h("div", { className: "blw-row" },
              h("div", null, h("div", { className: "blw-label" }, "模板"),
                h("div", { className: "blw-hint" }, "纯文本最稳；飞书/钉钉选 markdown 会漂亮一些")),
              h("select", { className: "blw-select", value: n.template ?? "text", onChange: (e) => set(["notify", "template"], e.target.value) },
                h("option", { value: "text" }, "纯文本"),
                h("option", { value: "markdown" }, "markdown")))) : null,

          type === "command" ? h("div", { className: "blw-row" },
            h("div", null, h("div", { className: "blw-label" }, "自定义命令"),
              h("div", { className: "blw-hint" }, "cmd = 可执行文件（如 node.exe）；消息**自动作为最后一个参数**传进去 ✓"),
              h("div", { className: "blw-hint" }, "⚠️ 不再支持 $MSG（2026-10-18 弃用：走 shell 有命令注入风险 ✗）")),
            h("input", { className: "blw-input blw-wide", style: { minWidth: "300px" }, value: n.cmd ?? "", placeholder: 'C:\\path\\to\\node.exe', onChange: (e) => set(["notify", "cmd"], e.target.value) }),
            h("div", { className: "blw-hint", style: { marginTop: "6px" } }, "参数（JSON 数组，可留空；比如 [\"C:/path/to/cli.js\"]）"),
            h("input", {
              className: "blw-input blw-wide", style: { minWidth: "300px" },
              value: JSON.stringify(n.args ?? []),
              onChange: (e) => {
                try { const v = JSON.parse(e.target.value); set(["notify", "args"], Array.isArray(v) ? v : []) } catch {}
              },
              placeholder: '["C:/path/to/cli.js"]',
            })) : null),

        h("div", { className: "blw-actions", style: { borderTop: "none", marginTop: "8px", paddingTop: "0" } },
          h("button", { className: "blw-btn blw-btn2", onClick: test, disabled: testing }, testing ? "发送中…" : "发条测试"),
          type === "none" ? h("span", { className: "blw-hint" }, "（方式=不推送时，测试只验证命令能跑通）") : null),
        testOut ? h("div", box, testOut) : null);
    }

    // 设置导航里「养鱼」的图标：一只圆润的小鲸鱼（线稿，跟随主题文字色）
    function WhaleIcon({ size = 20, active }) {
      const s = Number(size) || 20;
      return h("svg", {
        width: s, height: s, viewBox: "2 1.5 20 20", fill: "none",
        stroke: "currentColor", strokeWidth: active ? 2 : 1.8,
        strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true",
        style: { display: "block", opacity: active ? 1 : 0.88 },
      },
        h("path", { d: "M3.5 13.3c0-3.2 2.9-5.7 6.5-5.7 3 0 5.4 1.5 6.6 3.7l1.8-1.5c.6-.5 1.4-.1 1.5.7l.1 2.6c0 .8-.7 1.3-1.4.9l-2-.9c-.7 2.8-3.4 4.7-6.9 4.7H9c-3 0-5.5-1.9-5.5-4.5Z" }),
        h("circle", { cx: 9, cy: 12.6, r: 1, fill: "currentColor", stroke: "none" }),
        h("circle", { cx: 14.4, cy: 5.6, r: 0.9, fill: "currentColor", stroke: "none", opacity: 0.85 }),
        h("circle", { cx: 16.4, cy: 4.3, r: 0.55, fill: "currentColor", stroke: "none", opacity: 0.6 }),
      );
    }

    // ── QQ 官方机器人（QQ 开放平台）：把「私信」的运输层换成官方单聊 API ─────
    function QQEditor({ cfg, set, save }) {
      const q = cfg.qq ?? {};
      const enabled = q.enabled === true;
      const [testing, setTesting] = useState(false);
      const [testMsg, setTestMsg] = useState("");
      const [recentBusy, setRecentBusy] = useState(false);
      const [recentMsg, setRecentMsg] = useState("");
      const setQ = (key, value) => set(["qq", key], value);
      const toggle = (on) => {
        setQ("enabled", on);
        if (on) {
          // QQ 当嘴：分享只走私信（dm 会转 QQ 官方机器人），并关掉 B 站公开评论（B站只读）
          set(["share", "via"], ["dm"]);
          set(["life", "publicComment"], false);
          set(["chat", "dynamic"], false);
          set(["listen", "comment"], false);
          setTestMsg("");
          setRecentMsg("");
        }
      };
      const test = async () => {
        setTesting(true); setTestMsg("…正在保存并测试 QQ 官方机器人连接\n");
        try {
          const saved = await save();
          if (!saved) { setTestMsg("✗ 保存失败，请先看页面顶部错误"); return; }
          const r = await fetch(`${API}/qq/test`, { method: "POST", headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          setTestMsg(j.ok ? `✓ ${j.detail ?? "QQ 官方机器人连接成功"}` : `✗ ${j.error ?? "QQ 官方机器人连接失败"}`);
        } catch (e) { setTestMsg("✗ " + e.message); } finally { setTesting(false); }
      };
      const readRecent = async () => {
        setRecentBusy(true); setRecentMsg("");
        try {
          const saved = await save();
          if (!saved) { setRecentMsg("✗ 保存失败，请先看页面顶部错误"); return; }
          const r = await fetch(`${API}/qq/recent`, { headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          const first = Array.isArray(j.items) ? j.items[0] : null;
          if (!first) { setRecentMsg(j.note || "还没有收到过 QQ 私聊；先在 QQ 里给机器人发一句，稍等再点一次"); return; }
          setQ("ownerOpenId", first.openid);
          setRecentMsg(`✓ 已填入最近私聊者的 OpenID（${String(first.openid).slice(0, 10)}…）；确认是你后点底部「保存」`);
        } catch (e) { setRecentMsg("✗ " + e.message); } finally { setRecentBusy(false); }
      };
      const inputRow = (label, hint, key, placeholder, opts = {}) => h("div", { className: "blw-row" },
        h("div", null,
          h("div", { className: "blw-label" }, label),
          h("div", { className: "blw-hint" }, hint)),
        h("input", {
          className: "blw-input", style: { minWidth: "300px" },
          type: opts.type ?? "text", autoComplete: "off", spellCheck: false,
          placeholder, value: q[key] ?? "",
          onChange: (e) => setQ(key, e.target.value),
        }));
      return h("div", null,
        h("div", { className: "blw-row" },
          h("div", null,
            h("div", { className: "blw-label" }, "启用 QQ 官方机器人（单聊）"),
            h("div", { className: "blw-hint" }, "通过 QQ 开放平台的官方机器人接入，不是普通 QQ 小号、也不需要 OneBot。启用后 dm 私信（回复、主动联系、主动分享）改走官方单聊 API；自动把分享方式设为私信、关闭 B 站公开评论/动态/评论监听（B 站只读浏览照常）。")),
          switchButton({ label: "启用 QQ 官方机器人", checked: enabled, onChange: toggle })),
        enabled ? h("div", { className: "blw-rows" },
          inputRow("AppID", "QQ 开放平台 → 机器人 → 开发设置里的 AppID", "appId", "例如 1020xxxxxx"),
          inputRow("AppSecret", "机器人密钥；只保存在本机设置里，不会回显", "appSecret", "AppSecret", { type: "password" }),
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "主人 OpenID"),
              h("div", { className: "blw-hint" }, "QQ 官方机器人拿不到你的 QQ 号，只认这个机器人下的 OpenID。先保存 AppID/AppSecret，用你的 QQ 私聊机器人一句，再点右侧「读取最近私聊」自动填入。")),
            h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } },
              h("input", { className: "blw-input", style: { minWidth: "280px" }, placeholder: "主人 OpenID", value: q.ownerOpenId ?? "", onChange: (e) => setQ("ownerOpenId", e.target.value) }),
              h("button", { className: "blw-btn blw-btn2", onClick: readRecent, disabled: recentBusy }, recentBusy ? "读取中…" : "读取最近私聊")))) : null,
        enabled ? h("div", { className: "blw-hint" }, "在 QQ 开放平台创建机器人并拿到 AppID/AppSecret，并确认机器人已开通单聊 / C2C 事件权限；把机器人加为好友/开启单聊后，用你的 QQ 给它发一句私聊。只处理主人 OpenID 的单聊；群聊/其他人忽略。官方机器人的主动消息受 QQ 平台频率和你的「允许主动发消息」开关限制。B 站只读；评论/私信仍受 B站手机号限制。") : null,
        enabled ? h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginTop: "8px" } },
          h("button", { className: "blw-btn blw-btn2", onClick: test, disabled: testing }, testing ? "测试中…" : "测试 QQ 官方机器人"),
          h("span", { className: "blw-hint", style: { marginTop: 0 } }, "测试会先保存设置，再用 AppID/AppSecret 读取机器人资料（不会发送 QQ 消息）")) : null,
        testMsg ? h("div", { className: testMsg.startsWith("✓") ? "blw-hint" : "blw-err" }, testMsg) : null,
        recentMsg ? h("div", { className: recentMsg.startsWith("✓") ? "blw-hint" : "blw-err" }, recentMsg) : null);
    }

    function BiliWhaleSection() {
      useStyleOnce();
      const [cfg, setCfg] = useState(null);
      const [savedJson, setSavedJson] = useState("");   // 2026-10-19：用来判断"有没有未保存的改动" ✓
      const [out, setOut] = useState("");
      const [err, setErr] = useState("");
      const [busy, setBusy] = useState("");
      const [copied, setCopied] = useState(false);
      const [ck, setCk] = useState({ region: "cn", cookie: "" });
      const [ckMsg, setCkMsg] = useState("");
      const [migrateConfirm, setMigrateConfirm] = useState(false);
      // 2026-10-21：她专属的人设（~/.bili-ai/persona.md）—— 只能直接编辑文件；这里只看状态/打开
      const [personaPath, setPersonaPath] = useState("");
      const [personaInfo, setPersonaInfo] = useState(null);
      const [personaConfirm, setPersonaConfirm] = useState(null);
      const [personaOpenBusy, setPersonaOpenBusy] = useState("");
      const [personaOpenMsg, setPersonaOpenMsg] = useState("");
      const load = useCallback(async () => {
        setErr("");
        try {
          const r = await fetch(`${API}/settings`, { headers: { accept: "application/json" } });
          if (!r.ok) throw new Error(`HTTP ${r.status}${r.status === 403 ? "（被信任栅栏拒绝）" : ""}`);
          const j = await r.json();
          setCfg(j.config ?? {});
          setSavedJson(JSON.stringify(j.config ?? {}));
          setCk((s) => ({ ...s, region: j.config?.self?.region === "intl" ? "intl" : "cn" }));
          // 人设单独一个文件，顺手读一下 ✓
          try {
            const pr = await fetch(`${API}/persona`, { headers: { accept: "application/json" } });
            if (pr.ok) {
              const pj = await pr.json();
              if (pj.path) setPersonaPath(pj.path);
              setPersonaInfo({ exists: pj.exists !== false, bytes: Number(pj.bytes ?? 0), updatedAt: pj.updatedAt ?? null });
            } else setPersonaInfo({ error: true });
          } catch { setPersonaInfo({ error: true }) }
        } catch (e) { setErr(`读取配置失败：${e.message}`); }
      }, []);

      useEffect(() => { load(); }, [load]);

      const set = (path, value) => setCfg((c) => {
        const next = JSON.parse(JSON.stringify(c ?? {}));
        setPath(next, path, value);
        return next;
      });

      const save = async () => {
        setBusy("save"); setErr(""); setOut("");
        try {
          const wins = cfg?.night?.windows ?? [];
          const total = Math.max(1, wins.reduce((s, w) => s + (Number(w.wakes) || 1), 0));
          const body = { ...(cfg ?? {}), night: { ...(cfg?.night ?? {}), maxWakesPerDay: total } };
          const r = await fetch(`${API}/settings`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            // 2026-10-18：宿主现在两种都收 ✓，这里显式包一层最稳（以前发裸对象 → 宿主 merge 到 {}
            body: JSON.stringify({ config: body }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
          setOut(`✓ 已保存${j.warn ? `\n⚠️ ${j.warn}` : ""}\n配置：${j.configPath ?? "~/.bili-ai/dsh-bili-whale/settings.json"}`);
          if (j.config) { setCfg(j.config); setSavedJson(JSON.stringify(j.config)); }
          return true;
        } catch (e) { setErr(`保存失败：${e.message}`); return false; } finally { setBusy(""); }
      };

      const openPersona = async (target) => {
        setPersonaOpenBusy(target); setPersonaOpenMsg("");
        try {
          const r = await fetch(`${API}/persona/open`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ target }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          if (j.path) setPersonaPath(j.path);
          if (j.exists !== undefined) setPersonaInfo({ exists: true, bytes: Number(j.bytes ?? 0), updatedAt: j.updatedAt ?? null });
          setPersonaOpenMsg(j.detail || (target === "folder" ? "✓ 已打开文件所在位置" : "✓ 已打开人设文件"));
        } catch (e) { setPersonaOpenMsg("✗ " + e.message); }
        finally { setPersonaOpenBusy(""); }
      };

      const deps = async () => {
        setBusy("deps"); setErr(""); setOut("检查中…");
        try {
          const r = await fetch(`${API}/deps`, { headers: { accept: "application/json" } });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
          const lines = (j.items ?? []).map((i) => `${i.ok ? "✓" : "✗"} ${i.name} — ${i.detail ?? ""}`);
          const schedulerOk = j.scheduler?.ok === true;
          lines.push(`${schedulerOk ? "✓" : "✗"} 生物钟 — ${j.scheduler?.reason ?? "未返回调度器状态"}`);
          if (j.error) lines.push(j.error);
          // 2026-10-19：体检后顺手重读配置 ✓ 不然「她自己 mid/昵称」那两格永远显示旧值 ✗
          if (j.self) lines.push("", `她自己：${j.self.name}（UID ${j.self.mid}）✓`);
          await load();
          setOut([...lines, "", j.ok && schedulerOk ? "全部可用 ✓" : "有项不可用 ✗"].join("\n"));
        } catch (e) { setOut(""); setErr(`依赖体检失败：${e.message}`); } finally { setBusy(""); }
      };

      const saveCookie = async () => {
        setBusy("cookie"); setErr(""); setCkMsg("");
        try {
          const r = await fetch(`${API}/cookie`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ region: ck.region, cookie: ck.cookie }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          setCkMsg(`✓ ${j.detail ?? "已写入"}` + (j.warn ? `\n${j.warn}` : ""));   // 永不回显 cookie ✓（warn 要说出来 ✗ 不然等于没查）
          setCk((s) => ({ region: s.region, cookie: "" }));
          if (j.self) updateAccount(j.self);
        } catch (e) { setCkMsg(`✗ ${e.message}`); } finally { setBusy(""); }
      };

      const migrateAccount = async () => {
        if (!ck.cookie.trim()) { setCkMsg("✗ 先粘贴新账号的 Cookie"); setMigrateConfirm(false); return; }
        setBusy("migrate"); setErr(""); setCkMsg("");
        try {
          const r = await fetch(`${API}/account/migrate`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ region: ck.region, cookie: ck.cookie }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
          setMigrateConfirm(false);
          setCk((s) => ({ region: s.region, cookie: "" }));
          const lines = [`✓ ${j.detail ?? "迁移完成"}`];
          if (j.backup?.oldDir) lines.push(`旧账号数据备份保留在：${j.backup.oldDir}`);
          if (j.backup?.replacedNewDir) lines.push(`新账号原有数据已备份到：${j.backup.replacedNewDir}`);
          if (j.warnings?.length) lines.push(`⚠️ ${j.warnings.join("；")}`);
          setCkMsg(lines.join("\n"));
          if (j.self) updateAccount(j.self);
          await load();
        } catch (e) { setCkMsg(`✗ ${e.message}`); } finally { setBusy(""); }
      };

      const updateAccount = ({ mid, name, region }) => {
        const self = { mid, name, ...(region === "intl" ? { region: "intl" } : {}) };
        setCfg((current) => ({ ...current, self }));
        setSavedJson((current) => current ? JSON.stringify({ ...JSON.parse(current), self }) : current);
      };

      if (!cfg) {
        return h("div", { className: "blw" },
          h("h3", { className: "blw-title" }, "养鱼"),
          err ? h("div", { className: "blw-err" }, err) : h("div", { className: "blw-hint" }, "读取中…"));
      }

      const personaBlock = () => {
        const fmtTime = (iso) => { if (!iso) return ""; const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleString("zh-CN", { hour12: false }) : ""; };
        const p = personaPath || "~/.bili-ai/persona.md";
        const status = !personaInfo ? "读取文件状态中…"
          : personaInfo.error ? "读取文件状态失败"
          : personaInfo.exists
            ? `当前：${personaInfo.bytes} 字节${personaInfo.updatedAt ? " · 修改于 " + fmtTime(personaInfo.updatedAt) : ""}`
            : "当前：文件不存在（确认打开时会自动创建一个空文件）";
        const ask = personaConfirm;
        return [
          h("div", { className: "blw-group" }, "她的人设（只属于她）"),
          h("div", { className: "blw-rows" },
            h("div", { className: "blw-row" },
              h("div", null,
                h("div", { className: "blw-label" }, "人设文件"),
                h("div", { className: "blw-hint" },
                  "保存在 ", h("code", { style: { wordBreak: "break-all" } }, p),
                  "。这里不提供在线编辑，请直接修改这个文件（只影响她，不影响别的会话；从下一次唤醒/回复生效）。",
                  h("br"),
                  "建议写：身份与来历 / 说话腔调 / 在意什么、怕什么 / 明确不要的行为。上限 20000 字，注入时只取前 3000 字。",
                  h("br"),
                  status)),
              h("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" } },
                h("button", { className: "blw-btn blw-btn2", onClick: () => { setPersonaOpenMsg(""); setPersonaConfirm("file"); }, disabled: !!personaOpenBusy },
                  personaOpenBusy === "file" ? "打开中…" : "查看文件"),
                h("button", { className: "blw-btn blw-btn2", onClick: () => { setPersonaOpenMsg(""); setPersonaConfirm("folder"); }, disabled: !!personaOpenBusy },
                  personaOpenBusy === "folder" ? "打开中…" : "打开文件所在位置"))),
          ),
          ask ? h("div", { className: "blw-confirm", role: "alertdialog", "aria-label": "确认打开人设文件" },
            h("div", { style: { whiteSpace: "pre-line", wordBreak: "break-all" } },
              ask === "file" ? "确认用系统默认程序打开这个人设文件？" : "确认在文件管理器中打开人设文件所在位置？",
              "\n", p,
              personaInfo && personaInfo.exists === false ? "\n文件不存在，确认后会先创建一个空文件。" : ""),
            h("div", { className: "blw-confirm-actions" },
              h("button", { className: "blw-btn", onClick: () => { const t = ask; setPersonaConfirm(null); openPersona(t); } }, "确认"),
              h("button", { className: "blw-btn blw-btn2", onClick: () => setPersonaConfirm(null) }, "取消"))) : null,
          personaOpenMsg ? h("div", { className: personaOpenMsg.startsWith("✓") ? "blw-hint" : "blw-err" }, personaOpenMsg) : null,
        ];
      };

      const rows = name => h("div", {className:"blw-rows"}, FIELDS.filter(f=>f.group===name).map(f=>h(Row,{key:f.path.join("."),f,cfg,set})));
      const group = (name) => h("div", { key: name },
        h("div", { className: "blw-group" }, name),
        name === "作息" ? h(WindowsEditor, { cfg, set }) : null,
        rows(name),
        // 2026-10-21：人设块放在这三个字段【下面】✓（主人要求）
        name === "她是谁" ? h("div", null, personaBlock()) : null);
      const section = (title, ...children) => h("details", {className:"blw-section"},
        h("summary", null, title), h("div", { className: "blw-card" }, ...children));
      const ci = { className: "blw-input" };
      const accountSection = h("details",{key:"account",className:"blw-section",open:!cfg.self?.mid},
        h("summary",null,"账号"),
        h("div", { className: "blw-card" },
        h("div", { className: "blw-group" }, "B 站登录"),
        h("div", { className: "blw-hint" }, "只支持 Cookie 导入登录，国内站与国际服都可用；写入前会先验证，失败不会覆盖旧登录态。换账号想保留原来的鱼，请用下方「一键迁移到新账号」；直接「写入凭据」只换登录，不迁移记忆/日记。"),
        h("div", { className: "blw-rows" },
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, cfg.self?.mid ? `当前账号：${cfg.self.name}（UID ${cfg.self.mid}）${cfg.self.region === "intl" ? " · 国际服" : ""}` : "连接 B 站账号"),
              h("div", { className: "blw-hint" }, "国内站账号在 www.bilibili.com 登录；国际服账号在 www.bilibili.tv 登录。")),
            h("div", null)),
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "登录站点"),
              h("div", { className: "blw-hint" }, "选择粘贴的 Cookie 属于哪个站点。")),
            h("select", { className: "blw-select", value: ck.region, onChange: (e) => setCk((s) => ({ ...s, region: e.target.value === "intl" ? "intl" : "cn" })) },
              h("option", { value: "cn" }, "国内站（bilibili.com）"),
              h("option", { value: "intl" }, "国际服（bilibili.tv）"))),
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "Cookie"),
              h("div", { className: "blw-hint" }, "浏览器 F12 → Network 里任意请求的请求头复制整段 Cookie（SESSDATA 是 HttpOnly，console 拿不到）；写入后永不回显 ✓")),
            h("div", { className: "blw-cookie" },
              h("textarea", {
                className: "blw-input", rows: 3, spellCheck: false, autoComplete: "off",
                placeholder: "SESSDATA=...; bili_jct=...; buvid3=...; DedeUserID=...",
                value: ck.cookie, onChange: (e) => setCk((s) => ({ ...s, cookie: e.target.value })),
                style: { resize: "vertical", fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace", lineHeight: "1.5" },
              }),
              h("button", { className: "blw-btn blw-btn2", title: "只保存登录态，不迁移她的记忆/日记", onClick: saveCookie, disabled: !!busy || !ck.cookie.trim() },
                busy === "cookie" ? "写入中…" : "写入凭据"),
              ckMsg ? h("div", { className: (ckMsg.startsWith("✓") ? "blw-hint blw-pre" : "blw-err") }, ckMsg) : null)),
          h("div", { className: "blw-row" },
            h("div", null,
              h("div", { className: "blw-label" }, "一键迁移到新账号"),
              h("div", { className: "blw-hint" }, "先在上面粘贴新账号的 Cookie。迁移会把她的记忆、日记、情绪和话题带到新账号；人设、作息、分享等设置不变，旧账号的 life 数据保留备份。新账号必须是独立的 B 站账号（不能和主人是同一个），并已绑定手机号、和主人互关。")),
            h("div", { className: "blw-cookie" },
              migrateConfirm
                ? h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } },
                    h("span", { className: "blw-hint", style: { marginTop: 0 } }, "确认迁移？会替换当前账号的登录"),
                    h("button", { className: "blw-btn", onClick: migrateAccount, disabled: !!busy }, busy === "migrate" ? "迁移中…" : "确认迁移"),
                    h("button", { className: "blw-btn blw-btn2", onClick: () => setMigrateConfirm(false), disabled: !!busy }, "取消"))
                : h("button", { className: "blw-btn", onClick: () => { setCkMsg(""); setMigrateConfirm(true); }, disabled: !!busy || !ck.cookie.trim() || !cfg.self?.mid }, "一键迁移到新账号")))),
        h(OwnerEditor, { cfg, set })));
      const roleSection = section("角色与人设", group("她是谁"));


      const resultText = err || out;
      const resultTitle = err ? "操作失败" : out === "检查中…" ? "依赖体检中…" : "操作结果";
      const closeResult = () => { setOut(""); setErr(""); setCopied(false); };
      const copyResult = async () => {
        if (!resultText) return;
        let ok = false;
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(resultText); ok = true; }
        } catch {}
        if (!ok) {
          try {
            const ta = document.createElement("textarea");
            ta.value = resultText; ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.select();
            ok = document.execCommand("copy"); document.body.removeChild(ta);
          } catch { ok = false; }
        }
        if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1500); }
      };
      const resultModal = resultText ? h("div", {
          className: "blw-modal-mask", role: "presentation",
          onClick: (e) => { if (e.target === e.currentTarget) closeResult(); },
        },
        h("div", { className: "blw-modal", role: "dialog", "aria-modal": "true", "aria-label": "操作结果" },
          h("div", { className: "blw-modal-head" },
            h("div", { className: "blw-modal-title" }, resultTitle),
            h("div", { className: "blw-modal-actions" },
              h("button", { className: "blw-btn blw-btn2", onClick: copyResult }, copied ? "已复制 ✓" : "复制结果"),
              h("button", { className: "blw-btn", onClick: closeResult, "aria-label": "关闭结果弹窗" }, "关闭"))),
          h("pre", { className: "blw-modal-body" }, resultText))) : null;

      return h("div", { className: "blw" },
        h("div", { className: "blw-hero" },
          h("div", { className: "blw-hero-icon" }, h(WhaleIcon, { size: 26 })),
          h("div", null,
            h("div", { className: "blw-hero-title" }, "养鱼"),
            h("div", { className: "blw-hero-sub" }, "按作息看视频、写日记、记记忆 —— 一条有日子的鱼"))),
        h("div", { className: "blw-scroll" },
          section("状态与待办", h(DeliveryPanel), h(PendingEditor), h("div", null, h("div", { className: "blw-group" }, "她的足迹 / 窗台"), h(FootprintsPanel))),
          accountSection,
          section("QQ 官方机器人", h(QQEditor, { cfg, set, save })),
          roleSection,
          section("兴趣与作息", group("口味"), group("作息")),
          section("朋友", h(FriendsEditor, { cfg, set })),
          section("分享与公开表达", h(ShareEditor, {cfg,set}), group("分享前检查"), group("公开表达"),
            cfg.life?.publicComment === false && shareChannelsOf(cfg.share).includes("comment")
              ? h("div", { className: "blw-hint", role: "note" }, "已禁止公开评论；当前公开评论分享也会被一并禁止。")
              : null),
          section("互动与通知", h(ListenEditor, { cfg, set }), group("互动提醒"), h(NotifyEditor, { cfg, set, save })),
          section("自主活动", h(PauseControl), group("主动联系与浏览"), group("自动记录")),
          section("模型与会话", h(ModelPicker, { cfg, set }), group("会话设置")),
          section("高级与数据", group("工具链"), h(LifePanel), h(CorpusPanel)),
          h("div", { className: "blw-hint" }, cfg.qq?.enabled === true
            ? "装完先点「依赖体检」：cookie / QQ 官方机器人 / ffmpeg / node / 数据目录 都 ✓ 才算可用；QQ 模式下 B 站只读，B 站手机号只影响 B 站评论/私信。"
            : "装完先点「依赖体检」：cookie / 手机号绑定 / ffmpeg / node / 数据目录 都 ✓ 才算可用。")),
        h("div", { className: "blw-actions" },
          h("button", { className: "blw-btn blw-btn2", onClick: deps, disabled: !!busy }, busy === "deps" ? "体检中…" : "依赖体检"),
          h("button", { className: "blw-btn blw-btn2", onClick: load, disabled: !!busy }, "重新读取"),
          h("span", { className: "blw-actions-spacer" }),
          cfg && savedJson && JSON.stringify(cfg) !== savedJson
            ? h("span", { style: { color: "#ffb020" } }, "有未保存的更改")
            : null,
          h("button", { className: "blw-btn", onClick: save, disabled: !!busy }, busy === "save" ? "保存中…" : "保存")),
        resultModal);
    }

    const inject = ["slots"];
    const NS = "bili-whale";
    const NAMES = { nav: "养鱼" };

    function apply(ctx) {
      ctx.effect(
        () =>
          ctx.slots.inject("settings.section", () =>
            ctx.slots.register(
              { name: "settings.section", id: NS, order: 6, label: () => NAMES.nav },
              BiliWhaleSection,
            ),
            "bili-whale: settings section",
          ),
        "bili-whale: settings section",
      );
      ctx.effect(
        () =>
          ctx.slots.inject("settings.section.icon", () =>
            ctx.slots.register({ name: "settings.section.icon", id: NS }, WhaleIcon),
            "bili-whale: settings section icon",
          ),
        "bili-whale: settings section icon",
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.BiliWhaleSection = BiliWhaleSection;
    exports.FIELDS = FIELDS;
    return module.exports;
  },
});
