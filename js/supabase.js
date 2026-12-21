// Настройки подключения к Supabase.
// В браузере используется только publishable/anon key, а не service_role key.
const SUPABASE_URL = "https://wsonnytuiaudsvsnraht.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_X1FfjnMhu_McSacTk8YPPw_veORt5af";

if (!window.supabase) {
  throw new Error("Библиотека Supabase не загрузилась. Проверьте подключение к интернету.");
}

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
