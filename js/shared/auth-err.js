/* ============ 登录 / 找回密码的出错说明 ============
   Supabase Auth 的错误 → 词典里的说明（纯函数，不碰页面，测试见 tests/auth-err.test.mjs）。
   以前所有错误都说成「邮箱或密码不对」，没网、邮箱没确认、发信受限时会误导人反复试密码。 */
const RULES = [
  [/invalid_credentials|invalid login credentials/i, "邮箱或密码不对。试试「显示密码」核对一下，或者点「忘记密码」重设"],
  [/email_not_confirmed|email not confirmed/i, "这个邮箱还没确认：请先点注册时那封邮件里的链接"],
  [/email_address_not_authorized|not authorized/i, "邮件服务目前不能发到这个邮箱，请联系管理网站的家人"],
  [/over_email_send_rate_limit|email rate limit/i, "邮件发得太多了（每小时只能发几封），请过一小时再试"],
  [/over_request_rate_limit|rate limit|security purposes|too many/i, "操作太频繁，请过几分钟再试"],
  [/otp_expired|token has expired|expired or is invalid/i, "验证码不对或已过期，请核对最新一封邮件，或重新发送"],
  [/same_password|different from the old/i, "新密码和原来的一样：直接用它登录就行，或者换一个"],
  [/weak_password|password should/i, "密码太简单了，请换一个长一点的"],
  [/session_not_found|session missing|reauthentication/i, "登录已过期，请重新发一封找回密码的邮件"],
  [/failed to fetch|network|load failed|fetch/i, "连不上云端，请检查网络后再试"]
];
/** 返回词典 key；认不出来的错误返回 ""，由调用处带上原文显示 */
export function authErrKey(err){
  const s = err ? `${err.code || ""} ${err.name || ""} ${err.message || ""}` : "";
  const hit = RULES.find(([re]) => re.test(s));
  return hit ? hit[1] : "";
}
