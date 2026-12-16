import { t } from "./core/i18n.js";
import { ageMonths } from "./core/state.js";
import { treeHTML, watchTree } from "./shared/ui-tree.js";
import { TOPICS } from "./data/growth-topics.js";

/* ============ 宽屏（≥ 1100px，shell-wide.css）左侧导航栏里的子页面树 ============
   放在当前页签下面：和各页签首页的入口行是同一批页面，点一项 = 去那一页（data-tab，events.js 处理）。
   从 views.js 的 PARENT（子页 → 上一层）推出来，不另存一份清单；窄屏由 CSS 藏起来。 */
const SKIP = new Set(["gr-lab"]);   // 化验单项页要带项目，不能直接打开
const topicOrder = Object.keys(TOPICS);
/** 只有某个年龄段才用得上的主题（如厕、夜间干爽），孩子不在那个年龄就不列；正停在那一页时照列 */
const inAge = (id, cur) => { const r = TOPICS[id] && TOPICS[id].ages, m = ageMonths(); return id === cur || !r || m == null || (m >= r[0] && m < r[1]); };

function sideNodes(top, cur, PARENT, labelOf){
  const kids = p => { const ks = Object.keys(PARENT).filter(k => PARENT[k] === p && !SKIP.has(k) && inAge(k, cur)); return p === "growth" ? ks.sort((a, b) => topicOrder.indexOf(a) - topicOrder.indexOf(b)) : ks; };
  const mk = k => { const ch = kids(k).map(mk); return { label: labelOf(k), attrs: `data-tab="${k}"`, on: k === cur, children: ch.length ? ch : null }; };
  return kids(top).map(mk);
}

/* 内容没变就不重画：后台同步会触发 render，不能把展开状态和焦点冲掉 */
let sideHtml = null;
export function syncSideTree(top, cur, PARENT, labelOf){
  const tab = document.querySelector(`nav.tabs .in > [data-tab="${top}"]`); if (!tab) return;
  let box = document.getElementById("sideTree");
  if (!box) { box = document.createElement("div"); box.id = "sideTree"; box.className = "side-tree"; watchTree(); }
  const nodes = sideNodes(top, cur, PARENT, labelOf);
  const html = nodes.length ? treeHTML(nodes, { label: "子页面", t }).replaceAll(' role="menuitem"', "") : "";   // 不在菜单里，是普通导航
  if (html !== sideHtml) { box.innerHTML = html; sideHtml = html; }
  box.hidden = !html;
  if (tab.nextElementSibling !== box) tab.after(box);
}
