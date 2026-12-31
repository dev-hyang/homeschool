import { authErrKey } from "./auth-err.js";

/* ============ 邮箱账号：登录、注册、忘记密码、改密码（四个站共用，母版在 home-pantry/shared/） ============
   忘记密码：resetPasswordForEmail 发信 → 点邮件里的链接回到本站（网址带 type=recovery）→ 设新密码。
   邮件模板里带验证码（{{ .Token }}，要先接自己的发信服务）时，也可以直接填验证码，不用点链接：
   装在手机桌面上的版本和浏览器不共用登录，点链接只会登录浏览器，所以新密码 / 验证码才是桌面版能用的办法。
   lastKey 记住这台设备上次是怎么登录的（邮箱 / 邀请码），登录失效或退出后直接给出对的那条路。
   不引用站内模块，入口先调 initAccount({ … })：
     auth()        Supabase 的 client.auth        user()   当前登录的用户或 null
     t / esc / toast                              redraw() 步骤变了，重画放表单的地方
     openReset()   打开放「设新密码」的页面 / 弹窗  lastKey  localStorage 的键
     lapsed()      （可选）这台设备登录过、现在失效了
     sendLink(email)（可选）用邮件链接登录 / 注册的站：给了它，「注册新账号」就换成「发送登录链接」
     sharedNote    （可选）设新密码时的补充说明，例如「几个站是同一个账号」 */
let o = {};
const ACC = { way: "", step: "login", email: "" };   // way: email / code；step: login / forgot / sent / reset
const el = id => document.getElementById(id);
const t = (key, params) => o.t(key, params);
const isAnon = u => !!u && (u.is_anonymous || !u.email);
const lastWay = () => { try { return JSON.parse(localStorage.getItem(o.lastKey) || "null") || {}; } catch (e) { return {}; } };
const redirectTo = () => location.origin + location.pathname;
const say = (key, err) => o.toast(authErrKey(err) ? t(authErrKey(err)) : t("{what}：{e}", { what: t(key), e: err.message || err.code || "" }));

/** 登录成功后调：记住这台设备是用邮箱还是邀请码登录的 */
function rememberAccount(){
  const u = o.user(); if (!u) return;
  try { localStorage.setItem(o.lastKey, JSON.stringify(isAnon(u) ? { way: "code" } : { way: "email", email: u.email })); } catch (e) { /* 存不了就不记 */ }
}
/** 掉线以后该怎么回来：有邮箱账号的不要再用邀请码（那会变成一个新的身份，还要家主批准） */
const lapsedHint = () => lastWay().way === "email" ? t("用原来的邮箱登录就能回来，这期间记的内容会一并上传") : t("有邮箱账号就用邮箱登录，没有就再输一次邀请码；这期间记的内容会一并上传");
/* 从「找回密码」邮件的链接来的：记在这个标签页里（sessionStorage），设好或取消才清掉。
   链接里的令牌只能用一次，页面中途自己刷新（发现新版本）也能接着设，不会登录进去就忘了这回事。 */
const PENDING = "acc-recovery";
let recovery = false;
const setPending = on => { try { if (on) sessionStorage.setItem(PENDING, "1"); else sessionStorage.removeItem(PENDING); } catch (e) { /* 存不了就只管这一次 */ } };
/** 创建 Supabase client 之前调（它会清掉网址里的 #） */
function readRecoveryLink(){
  recovery = new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";
  if (recovery) setPending(true); else try { recovery = sessionStorage.getItem(PENDING) === "1"; } catch (e) { /* 忽略 */ }
}
/** 每次 onAuthStateChange、记下当前用户之后调：是点邮件链接来的，就打开「设新密码」 */
function accountEvent(){
  if (!recovery) return;
  recovery = false;
  if (o.user()) setTimeout(startReset, 0); else setPending(false);   // 不能在 Supabase 自己的回调里再调它
}

function keepEmail(){ const i = el("sb_email"); if (i) ACC.email = i.value.trim(); return ACC.email; }
function go(step){ keepEmail(); setPending(false); ACC.step = step; o.redraw(); }
/** 链接 / 验证码通过，已经登录：打开「设新密码」 */
function startReset(){ ACC.step = "reset"; o.openReset(); }

async function login(){
  const email = keepEmail(), password = el("sb_pw")?.value || "";
  if (!email || !password) { o.toast(t("请填写邮箱和密码")); return; }
  const { error } = await o.auth().signInWithPassword({ email, password });
  if (error) say("登录失败", error); else o.toast(t("已登录"));
}
async function signup(){
  const email = keepEmail(), password = el("sb_pw")?.value || "";
  if (!email || password.length < 6) { o.toast(t("请填写邮箱和至少 6 位的密码")); return; }
  const { data, error } = await o.auth().signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
  if (error) { if (/registered/i.test(error.message)) o.toast(t("这个邮箱已注册，直接登录")); else say("注册失败", error); return; }
  // 邮箱已注册时，Supabase 不报错，而是返回一个没有 identities 的用户
  if (data.user && data.user.identities && !data.user.identities.length) { o.toast(t("这个邮箱已注册，直接登录")); return; }
  o.toast(data.session ? t("注册成功") : t("已注册。请先到邮箱点确认链接，再回来登录"));
}
const validEmail = email => { if (/^\S+@\S+$/.test(email)) return true; o.toast(t("请填写邮箱")); return false; };
async function sendLink(){
  const email = keepEmail(); if (!validEmail(email)) return;
  const { error } = await o.sendLink(email);
  if (error) say("发送失败", error);
}
async function sendReset(){
  const email = keepEmail(); if (!validEmail(email)) return;
  const { error } = await o.auth().resetPasswordForEmail(email, { redirectTo: redirectTo() });
  if (error) { say("发送失败", error); return; }
  o.toast(t("已发送")); ACC.step = "sent"; o.redraw();
}
async function verifyCode(){
  const token = (el("sb_otp")?.value || "").replace(/\s/g, "");
  if (!token) { o.toast(t("请输入邮件里的验证码")); return; }
  const { error } = await o.auth().verifyOtp({ email: ACC.email, token, type: "recovery" });
  if (error) say("验证失败", error); else startReset();
}
async function savePassword(){
  const password = el("sb_newpw")?.value || "";
  if (password.length < 6) { o.toast(t("新密码至少 6 位")); return; }
  const { error } = await o.auth().updateUser({ password });
  if (error) { say("没有保存", error); return; }
  setPending(false); ACC.step = "login"; o.toast(t("新密码已保存")); o.redraw();
}
const SUBMIT = { login, forgot: sendReset, sent: verifyCode, reset: savePassword };

/** 请求期间禁用按钮，免得连点把每小时的邮件额度用掉 */
async function busy(btn, run){
  if (btn && btn.disabled) return;
  if (btn) btn.disabled = true;
  try { await run(); } catch (e) { say("操作失败", e); } finally { if (btn) btn.disabled = false; }
}
function onSubmit(ev){
  const f = ev.target.closest("form[data-acc]"); if (!f) return;
  ev.preventDefault(); busy(f.querySelector("[type=submit]"), SUBMIT[f.dataset.acc]);
}
function onClick(ev){
  const b = ev.target.closest("[data-accway],[data-accgo]"); if (!b) return;
  if (b.dataset.accway) { keepEmail(); ACC.way = b.dataset.accway; o.redraw(); return; }
  const to = b.dataset.accgo, run = { signup, link: sendLink, resend: sendReset }[to];
  if (run) busy(b, run); else if (to === "reset") startReset(); else go(to);
}
function onChange(ev){
  if (ev.target.id !== "sb_show") return;
  ev.target.closest("form").querySelectorAll("[data-pw]").forEach(i => { i.type = ev.target.checked ? "text" : "password"; });
}
function initAccount(options){
  o = options;
  document.addEventListener("submit", onSubmit); document.addEventListener("click", onClick); document.addEventListener("change", onChange);
}

/* ---- 画法 ---- */
const emailField = () => `<div class="field"><label for="sb_email">${t("邮箱")}</label><input id="sb_email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" value="${o.esc(ACC.email || lastWay().email || "")}"></div>`;
const pwField = (id, label, auto) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" data-pw type="password" autocomplete="${auto}" autocapitalize="off" spellcheck="false"></div>
  <label class="check small acc-show"><input type="checkbox" id="sb_show"> ${t("显示密码")}</label>`;
const primary = label => `<button type="submit" class="ui-btn" data-tone="primary">${label}</button>`;
const ghost = (to, label) => `<button type="button" class="ui-btn" data-tone="ghost" data-accgo="${to}">${label}</button>`;
const foot = (text, to, label) => `<p class="small muted acc-foot">${text} <button type="button" class="chip" data-accgo="${to}">${label}</button></p>`;

function forgotHTML(){
  return `<form data-acc="forgot"><p><b>${t("找回密码")}</b></p>
    <p class="small muted">${t("我们会往你注册时用的邮箱发一封邮件，按邮件里的提示就能设新密码。家里的记录都在云端，不会丢。")}</p>
    ${emailField()}<div class="ui-acts btns">${ghost("login", t("返回登录"))}${primary(t("发送邮件"))}</div></form>`;
}
function sentHTML(){
  return `<form data-acc="sent"><p role="status"><b>${t("邮件已发送")}</b></p>
    <p class="small muted">${t("如果 {email} 注册过，几分钟内会收到邮件（也看看垃圾邮件箱）。点里面的链接，就会打开设新密码的页面。", { email: o.esc(ACC.email) })}</p>
    <p class="small muted">${t("装在手机桌面上用的话：先在浏览器里设好新密码，再回到桌面版用新密码登录。")}</p>
    <div class="field"><label for="sb_otp">${t("邮件里有验证码的话，也可以填在这里")}</label><input id="sb_otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12"></div>
    <div class="ui-acts btns">${ghost("login", t("返回登录"))}${primary(t("验证"))}</div>
    ${foot(t("没收到？"), "resend", t("重新发送"))}</form>`;
}
function loginHTML(){
  return `<form data-acc="login">${emailField()}${pwField("sb_pw", t("密码"), "current-password")}
    <div class="ui-acts btns">${ghost("forgot", t("忘记密码"))}${primary(t("登录"))}</div>
    ${o.sendLink ? foot(t("第一次用，或者还没设过密码？填好邮箱，再点"), "link", t("发送登录链接"))
      : foot(t("第一次用、要建一个新家庭？填好邮箱和密码（至少 6 位），再点"), "signup", t("注册新账号"))}</form>`;
}
/** 设新密码（忘记密码的最后一步，或者登录着直接改） */
function resetHTML(){
  const email = o.esc(o.user().email);
  return `<form data-acc="reset"><p><b>${t("设新密码")}</b></p>
    <p class="small muted">${t("账号 {email}。保存后，其他设备可能要用新密码重新登录。", { email })}${o.sharedNote ? t(o.sharedNote) : ""}</p>
    <input type="email" autocomplete="username" value="${email}" hidden>
    ${pwField("sb_newpw", t("新密码（至少 6 位）"), "new-password")}
    <div class="ui-acts btns">${ghost("login", t("取消"))}${primary(t("保存新密码"))}</div></form>`;
}
/** 邮箱这条路：登录 / 忘记密码 / 邮件已发送 */
const emailHTML = () => ACC.step === "forgot" ? forgotHTML() : ACC.step === "sent" ? sentHTML() : loginHTML();
/** 没登录时的整块（有邀请码登录的站）：两条路并排，默认打开这台设备上次用的那条 */
function signedOutHTML(joinForm){
  if (ACC.step === "forgot" || ACC.step === "sent") return emailHTML();
  const way = ACC.way || lastWay().way || "email";
  const seg = (v, label) => `<button type="button" data-accway="${v}" aria-pressed="${v === way}">${label}</button>`;
  return `${o.lapsed && o.lapsed() ? `<p class="small" style="color:var(--rose)">${t("这台设备之前加入过家庭，但登录已失效。")}${lapsedHint()}</p>` : ""}
    <div class="ui-seg" data-fill role="group" aria-label="${t("登录方式")}">${seg("email", t("邮箱登录"))}${seg("code", t("邀请码加入"))}</div>
    ${way === "email" ? emailHTML() : `<p class="small muted">${t("家人已经建好家庭？输入对方发给你的邀请码就能一起记录，不用注册。")}${t("以前用邮箱登录过的，请用「邮箱登录」，不需要邀请码。")}</p>${joinForm}`}`;
}
const changePwBtn = () => isAnon(o.user()) ? "" : ghost("reset", t("修改密码"));
const resetting = () => ACC.step === "reset" && !isAnon(o.user()) && !!o.user();

export { initAccount, rememberAccount, lapsedHint, readRecoveryLink, accountEvent, resetting, resetHTML, emailHTML, signedOutHTML, changePwBtn };
