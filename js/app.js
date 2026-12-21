let data={products:[],history:[]}, currentUser=null, isAdmin=false, scanner=null, activeCategory="Все";
const $=id=>document.getElementById(id);
function notify(t){$("toast").textContent=t;$("toast").classList.add("show");clearTimeout(notify.timer);notify.timer=setTimeout(()=>$("toast").classList.remove("show"),4000)}
function setConnection(t,error=false){$("connection").textContent=t;$("connection").classList.toggle("error",error)}
function safe(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function status(p){return p.qty===0?["Нет в наличии","out"]:p.qty<=p.min?["Мало","low"]:["В наличии","ok"]}
function applyTheme(theme){document.documentElement.dataset.theme=theme;try{localStorage.setItem("warehouse-theme",theme)}catch(e){}$("themeToggle").textContent=theme==="dark"?"☀️ Светлая тема":"🌙 Тёмная тема"}
function showLogin(){$("login").hidden=false;$("app").hidden=true;$("userbar").hidden=true}
function showApp(){$("login").hidden=true;$("app").hidden=false;$("userbar").hidden=false;$("who").textContent=currentUser.email;$("roleLabel").textContent=isAdmin?"АДМИНИСТРАТОР":"ПОЛЬЗОВАТЕЛЬ";$("addOpen").hidden=!isAdmin}
async function checkSession(){
 const {data:sd,error}=await db.auth.getSession();if(error)throw error;
 if(!sd.session){currentUser=null;showLogin();setConnection("● Ожидается вход");return}
 currentUser=sd.session.user;
 const {data:profile,error:pe}=await db.from("profiles").select("role").eq("id",currentUser.id).maybeSingle();
 if(pe)throw pe;
 isAdmin=profile?.role==="admin";showApp();await loadData();
}
function renderCategories(){
 const names=[...new Set(data.products.map(p=>p.category.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"ru"));
 if(activeCategory!=="Все"&&!names.includes(activeCategory))activeCategory="Все";
 const counts={"Все":data.products.length};names.forEach(n=>counts[n]=data.products.filter(p=>p.category.trim()===n).length);
 $("categoryBar").innerHTML=[`Все`,...names].map(n=>`<button type="button" class="category-btn ${activeCategory===n?"active":""}" data-category="${safe(n)}">${safe(n)}<span class="category-count">${counts[n]}</span></button>`).join("");
 $("categoryOptions").innerHTML=names.map(n=>`<option value="${safe(n)}"></option>`).join("");
}
function render(){
 renderCategories();
 const q=$("search").value.toLowerCase().trim();
 const list=data.products.filter(p=>(activeCategory==="Все"||p.category.trim()===activeCategory)&&(p.name+" "+p.category+" "+p.id).toLowerCase().includes(q));
 $("products").innerHTML=list.map(p=>{const s=status(p);const actions=isAdmin?`<button class="secondary small" data-op="receipt" data-id="${safe(p.id)}" title="Поступление">＋</button> <button class="secondary small" data-op="writeoff" data-id="${safe(p.id)}" title="Списание">−</button> <button class="red small" data-delete="${safe(p.id)}">Удалить</button>`:`<span class="muted">Только просмотр</span>`;return `<tr><td><b>${safe(p.name)}</b><div class="muted">${safe(p.id)}</div></td><td>${safe(p.category)}</td><td><b>${p.qty} шт.</b></td><td><span class="badge ${s[1]}">${s[0]}</span></td><td>${actions}</td></tr>`}).join("");
 $("empty").hidden=!!list.length;
 $("countProducts").textContent=data.products.length;$("countUnits").textContent=data.products.reduce((a,p)=>a+p.qty,0);$("countLow").textContent=data.products.filter(p=>p.qty<=p.min).length;
 const today=new Date().toDateString();$("countOps").textContent=data.history.filter(h=>new Date(h.date).toDateString()===today).length;
 $("history").innerHTML=data.history.slice(0,8).map(h=>`<div class="history-item"><div><b>${safe(h.name)}</b><div class="muted">${h.type==="receipt"?"Поступление":"Списание"} · ${new Date(h.date).toLocaleString("ru-RU")}</div></div><b style="color:${h.type==="receipt"?"#13845b":"#c74747"}">${h.type==="receipt"?"+":"−"}${h.qty}</b></div>`).join("")||'<p class="muted">Операций пока нет.</p>';
}
async function loadData(){
 try{
  const [pr,op]=await Promise.all([
   db.from("products").select("*").eq("is_deleted",false).order("created_at",{ascending:true}),
   db.from("operations").select("id,product_id,operation_type,quantity,created_at,products(name,qr_code)").order("created_at",{ascending:false}).limit(100)
  ]);
  if(pr.error)throw pr.error;if(op.error)throw op.error;
  data.products=(pr.data||[]).map(p=>({dbid:p.id,id:p.qr_code,name:p.name,category:p.category||"",qty:Number(p.quantity),min:Number(p.min_stock??5)}));
  data.history=(op.data||[]).map(o=>({name:o.products?.name||"Удалённый товар",type:o.operation_type,qty:Number(o.quantity),date:o.created_at}));
  render();setConnection("● Общая база подключена");
 }catch(e){console.error(e);setConnection("Ошибка базы данных",true);notify("Ошибка загрузки: "+e.message)}
}
function openOperation(p,type){if(!isAdmin)return notify("Недостаточно прав для изменения склада.");$("opCode").value=p.id;$("opProduct").textContent=`${p.name} (${p.id}), остаток: ${p.qty} шт.`;$("opType").value=type;$("opQty").value=1;$("opTitle").textContent=type==="receipt"?"Поступление товара":"Списание товара";$("operationModal").showModal()}
function lookup(code){
 code=code.trim();if(!code)return notify("Введите QR-идентификатор.");
 let parsed=code;try{const j=JSON.parse(code);if(j.product_id)parsed=String(j.product_id)}catch{}
 const p=data.products.find(x=>x.id.toLowerCase()===parsed.toLowerCase());
 if(!p)return notify("Товар с таким QR-кодом не найден.");
 $("qrInput").value=p.id;if(isAdmin)openOperation(p,"receipt");else notify(`${p.name} · ${p.qty} шт. · ${p.category||"Без категории"}`);
}
$("themeToggle").onclick=()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
applyTheme(document.documentElement.dataset.theme==="dark"?"dark":"light");
$("loginForm").onsubmit=async e=>{
 e.preventDefault();$("loginError").textContent="";$("loginBtn").disabled=true;
 const {error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
 $("loginBtn").disabled=false;
 if(error){$("loginError").textContent="Не удалось войти: "+error.message;return}
 try{await checkSession()}catch(err){$("loginError").textContent="Ошибка профиля/базы: "+err.message;await db.auth.signOut()}
};
$("logout").onclick=async()=>{if(scanner){try{await scanner.stop();scanner.clear()}catch{}scanner=null}$("reader").hidden=true;await db.auth.signOut();data={products:[],history:[]};showLogin();setConnection("● Вы вышли из системы")};
$("addOpen").onclick=()=>{if(!isAdmin)return;$("productForm").reset();$("productModal").showModal()};
$("productForm").onsubmit=async e=>{
 e.preventDefault();if(!isAdmin)return notify("Недостаточно прав.");
 const p={qr_code:$("pCode").value.trim(),name:$("pName").value.trim(),category:$("pCategory").value.trim(),quantity:Number($("pQty").value),min_stock:Number($("pMin").value),is_deleted:false};
 if(data.products.some(x=>x.id.toLowerCase()===p.qr_code.toLowerCase()))return notify("Такой QR-идентификатор уже существует.");
 if(!Number.isInteger(p.quantity)||p.quantity<0||!Number.isInteger(p.min_stock)||p.min_stock<0)return notify("Проверьте количество и минимальный остаток.");
 const {error}=await db.from("products").insert(p);if(error)return notify("Не удалось добавить товар: "+error.message);
 $("productModal").close();await loadData();notify("Товар добавлен.");
};
$("categoryBar").onclick=e=>{const b=e.target.closest("button[data-category]");if(!b)return;activeCategory=b.dataset.category;render()};
$("products").onclick=async e=>{
 const del=e.target.closest("button[data-delete]");
 if(del){
  if(!isAdmin)return notify("Недостаточно прав.");
  const p=data.products.find(x=>x.id===del.dataset.delete);if(!p)return;
  if(!confirm(`Скрыть товар «${p.name}» (${p.id}) из каталога? История операций сохранится.`))return;
  del.disabled=true;
  const {error}=await db.from("products").update({is_deleted:true,updated_at:new Date().toISOString()}).eq("qr_code",p.id);
  if(error){del.disabled=false;notify("Не удалось удалить товар: "+error.message);return}
  await loadData();notify("Товар удалён из каталога. История сохранена.");return;
 }
 const b=e.target.closest("button[data-op]");if(!b)return;
 if(!isAdmin)return notify("Недостаточно прав.");
 const p=data.products.find(x=>x.id===b.dataset.id);if(p)openOperation(p,b.dataset.op);
};
$("operationForm").onsubmit=async e=>{
 e.preventDefault();if(!isAdmin)return notify("Недостаточно прав.");
 const p=data.products.find(x=>x.id===$("opCode").value),type=$("opType").value,n=Number($("opQty").value);
 if(!p||!Number.isInteger(n)||n<=0)return notify("Проверьте количество.");
 if(type==="writeoff"&&n>p.qty)return notify("Недостаточно товара для списания.");
 const newQty=p.qty+(type==="receipt"?n:-n);
 const {data:updated,error:updateError}=await db.from("products").update({quantity:newQty,updated_at:new Date().toISOString()}).eq("qr_code",p.id).eq("quantity",p.qty).eq("is_deleted",false).select("id").maybeSingle();
 if(updateError)return notify("Ошибка изменения остатка: "+updateError.message);
 if(!updated){await loadData();return notify("Остаток изменился на другом устройстве. Обновите данные и повторите.");}
 const {error:opError}=await db.from("operations").insert({product_id:p.dbid,operation_type:type,quantity:n});
 if(opError){await loadData();return notify("Остаток изменён, но история не записалась: "+opError.message);}
 $("operationModal").close();await loadData();notify("Операция сохранена.");
};
$("opType").onchange=()=>{$("opTitle").textContent=$("opType").value==="receipt"?"Поступление товара":"Списание товара"};
$("find").onclick=()=>lookup($("qrInput").value);$("qrInput").onkeydown=e=>{if(e.key==="Enter")lookup(e.target.value)};
$("search").oninput=render;$("resetSearch").onclick=()=>{$("search").value="";activeCategory="Все";render()};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$("scanStart").onclick=async()=>{
 if(!window.Html5Qrcode)return notify("Библиотека сканирования не загрузилась.");
 $("reader").hidden=false;
 try{scanner=new Html5Qrcode("reader");await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:220,height:220}},async text=>{await scanner.stop();scanner.clear();scanner=null;$("reader").hidden=true;$("qrInput").value=text;lookup(text)},()=>{})}
 catch(err){$("reader").hidden=true;notify("Камера недоступна. Разрешите доступ или введите код вручную.")}
};
db.auth.onAuthStateChange((_event,_session)=>{});
(async()=>{try{await checkSession()}catch(e){console.error(e);setConnection("Ошибка настройки базы",true);showLogin();$("loginError").textContent="Проверьте SQL-настройки Supabase: "+e.message}})();
setInterval(()=>{if(currentUser)loadData()},15000);
