// ═══════════════════════════════════════════════
//  KONFIGURASI
// ═══════════════════════════════════════════════
const SB_URL  = "https://huwpiqxqgezdfygeqpxi.supabase.co";
const SB_KEY  = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh1d3BpcXhxZ2V6ZGZ5Z2VxcHhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5NDE0OTAsImV4cCI6MjA5MjUxNzQ5MH0.IoVZzzFAUN0a85rWfr4lX7ONDp0_sHfD6hXRM0EZFMo";
const TABLE   = "Pelacakan_Alumni";
const PER_PAGE = 50;

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";
const sb = createClient(SB_URL, SB_KEY);

// ─── STATE ───
let page          = 1;
let totalCount    = 0;
let sortCol       = "Nama_Lulusan";
let sortDir       = "asc";
let searchQ       = "";
let fTahun        = "";
let fFakultas     = "";
let fStatus       = "";
let filtersLoaded = false;
let allTahun      = [];
let allFakultas   = [];
let allStatus     = [];
const rowCache    = {};
let searchTimer;

// ─── EXPOSE ke HTML ───
window.switchTab      = switchTab;
window.doLogin        = doLogin;
window.doRegister     = doRegister;
window.doLogout       = doLogout;
window.addAlumni      = addAlumni;
window.toggleAddForm  = toggleAddForm;
window.editAlumni     = editAlumni;
window.deleteAlumni   = deleteAlumni;
window.saveEdit       = saveEdit;
window.closeEdit      = closeEdit;
window.onSearch       = onSearch;
window.onFilter       = onFilter;
window.doSort         = doSort;
window.gotoPage       = gotoPage;
window.doJump         = doJump;
window.reloadData     = reloadData;

// ═══════════════ AUTH ═══════════════

function switchTab(t) {
  const isL = t === "login";
  document.getElementById("tLogin").className = "tab-btn" + (isL ? " on" : "");
  document.getElementById("tReg").className   = "tab-btn" + (!isL ? " on" : "");
  document.getElementById("fLogin").style.display = isL ? "" : "none";
  document.getElementById("fReg").style.display   = isL ? "none" : "";
}

async function doLogin() {
  const email = document.getElementById("lEmail").value.trim();
  const pw    = document.getElementById("lPass").value;
  const err   = document.getElementById("lErr");
  err.style.color = ""; err.textContent = "";
  if (!email || !pw) { err.textContent = "Isi email dan password!"; return; }
  const btn = document.getElementById("lBtn");
  btn.disabled = true; btn.textContent = "Memproses...";
  const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
  btn.disabled = false; btn.textContent = "Masuk ke Dashboard";
  if (error) {
    err.textContent = error.message.includes("Invalid login") || error.message.includes("invalid_credentials")
      ? "Email atau password salah!"
      : error.message.includes("Email not confirmed")
        ? "Email belum dikonfirmasi. Cek kotak masuk email Anda."
        : error.message;
    return;
  }
  showApp(email);
}

async function doRegister() {
  const email = document.getElementById("rEmail").value.trim();
  const pw    = document.getElementById("rPass").value;
  const err   = document.getElementById("rErr");
  err.style.color = ""; err.textContent = "";
  if (!email || !pw) { err.textContent = "Isi email dan password!"; return; }
  if (pw.length < 6) { err.textContent = "Password minimal 6 karakter!"; return; }
  const btn = document.getElementById("rBtn");
  btn.disabled = true; btn.textContent = "Mendaftar...";
  const { data, error } = await sb.auth.signUp({ email, password: pw });
  btn.disabled = false; btn.textContent = "Buat Akun";
  if (error) { err.textContent = error.message; return; }

  if (data?.session) {
    toast("✅ Akun berhasil dibuat! Selamat datang.", "ok");
    showApp(email);
  } else {
    toast("✅ Registrasi berhasil! Silakan login.", "ok");
    switchTab("login");
    document.getElementById("lEmail").value = email;
    document.getElementById("lPass").value  = "";
    document.getElementById("lPass").focus();
    const lErr = document.getElementById("lErr");
    lErr.style.color = "#34d399";
    lErr.textContent = "Akun berhasil dibuat. Masukkan password untuk melanjutkan.";
    setTimeout(() => { lErr.style.color = ""; lErr.textContent = ""; }, 5000);
  }
}

async function doLogout() {
  await sb.auth.signOut();
  document.getElementById("appWrap").style.display  = "none";
  document.getElementById("authWrap").style.display = "flex";
  page = 1; totalCount = 0; filtersLoaded = false;
  searchQ = ""; fTahun = ""; fFakultas = ""; fStatus = "";
}

function showApp(email) {
  document.getElementById("authWrap").style.display = "none";
  document.getElementById("appWrap").style.display  = "flex";
  document.getElementById("navUser").textContent    = email;
  page = 1;
  loadFiltersOnce().then(() => { loadCount(); loadPage(); });
}

// ═══════════════ SERVER-SIDE DATA ═══════════════

function applyServerFilters(q) {
  if (fTahun)    q = q.eq("Tahun_Masuk", parseInt(fTahun));
  if (fFakultas) q = q.eq("Fakultas", fFakultas);
  if (fStatus)   q = q.eq("Status", fStatus);
  if (searchQ) {
    const s = searchQ.replace(/'/g, "''");
    q = q.or(
      `Nama_Lulusan.ilike.%${s}%,NIM.ilike.%${s}%,Fakultas.ilike.%${s}%,` +
      `Program_Studi.ilike.%${s}%,Status.ilike.%${s}%`
    );
  }
  return q;
}

async function loadCount() {
  let q = sb.from(TABLE).select("*", { count: "exact", head: true });
  q = applyServerFilters(q);
  const { count, error } = await q;
  if (error) {
    console.error("loadCount error:", error);
    toast("❌ Error: " + error.message + " (kode: " + error.code + ")", "err");
    return;
  }
  totalCount = count || 0;
  document.getElementById("sTotal").textContent    = totalCount.toLocaleString("id");
  document.getElementById("sFiltered").textContent = totalCount.toLocaleString("id");
  renderPag();
}

async function loadFiltersOnce() {
  if (filtersLoaded) return;
  const [td, fd, sd] = await Promise.all([
    sb.from(TABLE).select("Tahun_Masuk").not("Tahun_Masuk","is",null).order("Tahun_Masuk",{ascending:false}),
    sb.from(TABLE).select("Fakultas").not("Fakultas","is",null).order("Fakultas",{ascending:true}),
    sb.from(TABLE).select("Status").not("Status","is",null).order("Status",{ascending:true}),
  ]);
  allTahun    = [...new Set((td.data||[]).map(r=>r.Tahun_Masuk))].filter(Boolean).sort((a,b)=>b-a);
  allFakultas = [...new Set((fd.data||[]).map(r=>r.Fakultas))].filter(Boolean).sort();
  allStatus   = [...new Set((sd.data||[]).map(r=>r.Status))].filter(Boolean).sort();
  buildFilters();
  filtersLoaded = true;
}

async function loadPage() {
  setLoading(true);
  showProg(true, "Mengambil data...", 50);
  const from = (page - 1) * PER_PAGE;
  const to   = from + PER_PAGE - 1;
  let q = sb.from(TABLE)
    .select("*", { count: "exact" })
    .order(sortCol || "Nama_Lulusan", { ascending: sortDir === "asc" })
    .range(from, to);
  q = applyServerFilters(q);
  const { data, count, error } = await q;
  showProg(false); setLoading(false);
  if (error) {
    console.error("loadPage error:", error);
    const msg = error.code === "42501" || error.message.includes("policy")
      ? "❌ Akses ditolak! Aktifkan RLS Policy di Supabase (lihat console untuk detail)"
      : "❌ Gagal memuat data: " + error.message + " [" + error.code + "]";
    toast(msg, "err");
    document.getElementById("tBody").innerHTML =
      `<tr class="tr-empty"><td colspan="8">${esc(msg)}</td></tr>`;
    return;
  }
  console.log("Data loaded:", data?.length, "rows, total:", count);
  totalCount = count || 0;
  document.getElementById("sTotal").textContent    = totalCount.toLocaleString("id");
  document.getElementById("sFiltered").textContent = totalCount.toLocaleString("id");
  (data||[]).forEach(r => { rowCache[String(r.id)] = r; });
  renderTable(data||[], from);
  renderPag();
}

async function reloadData() {
  filtersLoaded = false;
  page = 1; searchQ = ""; fTahun = ""; fFakultas = ""; fStatus = "";
  document.getElementById("srchInput").value    = "";
  document.getElementById("selTahun").value     = "";
  document.getElementById("selFakultas").value  = "";
  document.getElementById("selStatus").value    = "";
  await loadFiltersOnce(); await loadCount(); await loadPage();
}

function showProg(on, txt="", pct=0) {
  const w=document.getElementById("progWrap"),f=document.getElementById("progFill"),t=document.getElementById("progTxt");
  if(on){w.classList.add("vis");f.style.width=pct+"%";t.textContent=txt;}else{w.classList.remove("vis");}
}
function setLoading(on) {
  if(on) document.getElementById("tBody").innerHTML=
    `<tr class="tr-loading"><td colspan="8"><span class="spin"></span> Memuat data dari Supabase...</td></tr>`;
}

// ═══════════════ FILTERS ═══════════════

function buildFilters() {
  const sy=document.getElementById("selTahun"), svY=sy.value;
  sy.innerHTML='<option value="">Semua Tahun Masuk</option>'+allTahun.map(y=>`<option value="${y}">${y}</option>`).join("");
  if(svY) sy.value=svY;

  const sf=document.getElementById("selFakultas"), svF=sf.value;
  sf.innerHTML='<option value="">Semua Fakultas</option>'+allFakultas.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join("");
  if(svF) sf.value=svF;

  const ss=document.getElementById("selStatus"), svS=ss.value;
  ss.innerHTML='<option value="">Semua Status</option>'+allStatus.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join("");
  if(svS) ss.value=svS;
}

// ═══════════════ BADGE COLOR ═══════════════

const BADGE_POOL=[
  "rgba(37,99,235,.18):#60a5fa","rgba(5,150,105,.18):#34d399",
  "rgba(217,119,6,.18):#fbbf24","rgba(124,58,237,.18):#c084fc",
  "rgba(225,29,72,.18):#fb7185","rgba(14,165,233,.18):#38bdf8"
];
const bmap={}; let bidx=0;
function getBadge(j){
  if(!j) return "rgba(255,255,255,.06):#8b949e";
  if(!bmap[j]) bmap[j]=BADGE_POOL[bidx++%BADGE_POOL.length];
  return bmap[j];
}

function statusBadge(s) {
  if(!s) return `<span style="color:var(--txt3);font-size:11px">—</span>`;
  const lc = s.toLowerCase();
  let bg="#1e293b", clr="#94a3b8";
  if(lc.includes("aktif") || lc.includes("lulus")) { bg="rgba(5,150,105,.2)"; clr="#34d399"; }
  else if(lc.includes("cuti"))  { bg="rgba(217,119,6,.2)";  clr="#fbbf24"; }
  else if(lc.includes("drop") || lc.includes("keluar")) { bg="rgba(225,29,72,.2)"; clr="#fb7185"; }
  return `<span class="badge" style="background:${bg};color:${clr}">${esc(s)}</span>`;
}

// ═══════════════ RENDER TABLE ═══════════════

function renderTable(slice, from) {
  const pagInfo=document.getElementById("pagInfo");
  if(!slice.length) {
    pagInfo.textContent="Tidak ada data";
    document.getElementById("tBody").innerHTML=
      `<tr class="tr-empty"><td colspan="8">😕 Tidak ada data yang cocok dengan pencarian</td></tr>`;
    return;
  }
  const to=from+slice.length;
  pagInfo.textContent=`Menampilkan ${(from+1).toLocaleString("id")} – ${to.toLocaleString("id")} dari ${totalCount.toLocaleString("id")} data`;

  document.getElementById("tBody").innerHTML=slice.map((a,i)=>{
    const no=from+i+1;
    const [bg,clr]=getBadge(a.Fakultas).split(":");
    const hi=t=>hl(esc(t||""));

    const tglLulus = a.Tanggal_Lulus
      ? new Date(a.Tanggal_Lulus).toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})
      : "—";

    return `<tr>
      <td class="td-no">${no.toLocaleString("id")}</td>
      <td class="td-name">${hi(a.Nama_Lulusan||"—")}</td>
      <td class="td-nim">${hi(a.NIM||"—")}</td>
      <td><span class="badge" style="background:${bg};color:${clr}">${hi(a.Fakultas||"—")}</span></td>
      <td style="font-size:12px;color:var(--txt2)">${hi(a.Program_Studi||"—")}</td>
      <td style="font-family:var(--mono);font-size:12px">${a.Tahun_Masuk||"—"}</td>
      <td style="font-size:12px">${tglLulus}</td>
      <td>${statusBadge(a.Status)}</td>
      <td>
        <div class="act-row">
          <button class="btn-sm btn-edit-sm" onclick="editAlumni('${a.id}')">✏️</button>
          <button class="btn-sm btn-del-sm"  onclick="deleteAlumni('${a.id}','${esc(a.Nama_Lulusan||"")}')">🗑</button>
        </div>
      </td>
    </tr>`;
  }).join("");
}

// ═══════════════ PAGINATION ═══════════════

function renderPag() {
  const tp=Math.ceil(totalCount/PER_PAGE)||1;
  document.getElementById("sPage").textContent=`${page} / ${tp}`;
  document.getElementById("jumpInput").value=page;
  document.getElementById("jumpInput").max=tp;
  let h=`<button class="pbtn" onclick="gotoPage(${page-1})" ${page<=1?"disabled":""}>‹</button>`;
  const near=new Set([1,tp]);
  for(let i=Math.max(1,page-2);i<=Math.min(tp,page+2);i++) near.add(i);
  let prev=null;
  for(const p of [...near].sort((a,b)=>a-b)){
    if(prev!==null&&p-prev>1) h+=`<span class="pellip">…</span>`;
    h+=`<button class="pbtn ${p===page?"on":""}" onclick="gotoPage(${p})">${p}</button>`;
    prev=p;
  }
  h+=`<button class="pbtn" onclick="gotoPage(${page+1})" ${page>=tp?"disabled":""}>›</button>`;
  document.getElementById("pagBtns").innerHTML=h;
}

function gotoPage(p) {
  const tp=Math.ceil(totalCount/PER_PAGE)||1;
  if(p<1||p>tp) return;
  page=p; loadPage(); window.scrollTo({top:0,behavior:"smooth"});
}
function doJump() {
  const v=parseInt(document.getElementById("jumpInput").value);
  if(!isNaN(v)) gotoPage(v);
}

// ═══════════════ SEARCH / FILTER / SORT ═══════════════

function onSearch() {
  searchQ=document.getElementById("srchInput").value.trim();
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{page=1;loadCount();loadPage();},400);
}
function onFilter() {
  fTahun   =document.getElementById("selTahun").value;
  fFakultas=document.getElementById("selFakultas").value;
  fStatus  =document.getElementById("selStatus").value;
  page=1; loadCount(); loadPage();
}
function doSort(col) {
  document.querySelectorAll("th.sort").forEach(t=>t.classList.remove("asc","desc"));
  if(sortCol===col) sortDir=sortDir==="asc"?"desc":"asc";
  else{sortCol=col;sortDir="asc";}
  const th=document.getElementById("th-"+col);
  if(th) th.classList.add(sortDir);
  page=1; loadPage();
}

// ═══════════════ CRUD ═══════════════

function toggleAddForm() {
  const w=document.getElementById("addFormWrap"),btn=document.getElementById("toggleAddBtn");
  const on=w.style.display==="none";
  w.style.display=on?"":"none";
  btn.textContent=on?"Sembunyikan Form":"Tampilkan Form";
}

async function addAlumni() {
  const nama=document.getElementById("aNama").value.trim();
  const nim =document.getElementById("aNim").value.trim();
  if(!nama||!nim){toast("Nama dan NIM wajib diisi!","err");return;}
  const row={
    Nama_Lulusan: nama,
    NIM:          nim,
    Tahun_Masuk:  parseInt(document.getElementById("aTahun").value)||null,
    Tanggal_Lulus:document.getElementById("aTglLulus").value||null,
    Fakultas:     document.getElementById("aFakultas").value.trim(),
    Program_Studi:document.getElementById("aProdi").value.trim(),
    Status:       document.getElementById("aStatus").value.trim(),
  };
  const{error}=await sb.from(TABLE).insert([row]);
  if(error){toast("Gagal: "+error.message,"err");return;}
  ["aNama","aNim","aTahun","aTglLulus","aFakultas","aProdi","aStatus"]
    .forEach(id=>document.getElementById(id).value="");
  toast("✅ Data berhasil ditambahkan!","ok");
  page=1; await loadCount(); await loadPage();
}

async function editAlumni(id) {
  let a=rowCache[String(id)];
  if(!a){
    const{data}=await sb.from(TABLE).select("*").eq("id",id).single();
    if(data){a=data;rowCache[String(id)]=a;}
  }
  if(!a){toast("Data tidak ditemukan","err");return;}
  document.getElementById("eId").value          = a.id||"";
  document.getElementById("eNama").value        = a.Nama_Lulusan||"";
  document.getElementById("eNim").value         = a.NIM||"";
  document.getElementById("eTahun").value       = a.Tahun_Masuk||"";
  document.getElementById("eTglLulus").value    = a.Tanggal_Lulus||"";
  document.getElementById("eFakultas").value    = a.Fakultas||"";
  document.getElementById("eProdi").value       = a.Program_Studi||"";
  document.getElementById("eStatus").value      = a.Status||"";
  document.getElementById("editOverlay").classList.add("on");
}

async function saveEdit() {
  const id=document.getElementById("eId").value;
  const u={
    Nama_Lulusan: document.getElementById("eNama").value.trim(),
    NIM:          document.getElementById("eNim").value.trim(),
    Tahun_Masuk:  parseInt(document.getElementById("eTahun").value)||null,
    Tanggal_Lulus:document.getElementById("eTglLulus").value||null,
    Fakultas:     document.getElementById("eFakultas").value.trim(),
    Program_Studi:document.getElementById("eProdi").value.trim(),
    Status:       document.getElementById("eStatus").value.trim(),
  };
  const{error}=await sb.from(TABLE).update(u).eq("id",id);
  if(error){toast("Gagal update: "+error.message,"err");return;}
  if(rowCache[String(id)]) rowCache[String(id)]={...rowCache[String(id)],...u};
  closeEdit(); toast("✅ Data berhasil diperbarui!","ok");
  await loadPage();
}

function closeEdit(){document.getElementById("editOverlay").classList.remove("on");}

async function deleteAlumni(id,nama){
  if(!confirm(`Hapus data "${nama}"?\nTindakan ini tidak dapat dibatalkan.`)) return;
  const{error}=await sb.from(TABLE).delete().eq("id",id);
  if(error){toast("Gagal hapus: "+error.message,"err");return;}
  delete rowCache[String(id)];
  toast("🗑 Data dihapus.","ok");
  const tp=Math.ceil((totalCount-1)/PER_PAGE)||1;
  if(page>tp) page=tp;
  await loadCount(); await loadPage();
}

// Close modal on overlay click
document.getElementById("editOverlay").addEventListener("click",e=>{
  if(e.target===document.getElementById("editOverlay")) closeEdit();
});

// ═══════════════ HELPERS ═══════════════

function esc(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function hl(s){
  if(!searchQ) return s;
  const re=new RegExp(`(${esc(searchQ).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")})`,"gi");
  return s.replace(re,"<mark>$1</mark>");
}
function toast(msg,type="ok"){
  const t=document.getElementById("toastEl");
  t.textContent=msg; t.className=`toast ${type} on`;
  setTimeout(()=>t.classList.remove("on"),3500);
}

// ═══════════════ SESSION ═══════════════
// Selalu paksa ke halaman login saat halaman dibuka (clear session lama)
(async()=>{
  document.getElementById("authWrap").style.display = "flex";
  document.getElementById("appWrap").style.display  = "none";
  try {
    await sb.auth.signOut(); // Hapus sesi lama agar selalu mulai dari login
  } catch(e) {
    console.warn("SignOut on load error:", e);
  }
})();

sb.auth.onAuthStateChange((event, session)=>{
  if(event === "SIGNED_IN" && session){
    showApp(session.user.email);
  }
  if(event === "SIGNED_OUT"){
    document.getElementById("appWrap").style.display  = "none";
    document.getElementById("authWrap").style.display = "flex";
  }
});
