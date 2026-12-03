import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
const config={apiKey:"AIzaSyCYWxRW7_0qoOuosHTlSucdRUnpTEY_d0s",authDomain:"donut-971cb.firebaseapp.com",projectId:"donut-971cb",storageBucket:"donut-971cb.firebasestorage.app",messagingSenderId:"837787238556",appId:"1:837787238556:web:dcc464a5c73b7343a36d59"};
const db=getFirestore(initializeApp(config));
const $=id=>document.getElementById(id);
function safeUrl(type,value){
  const raw=String(value||"").trim();if(!raw)return "";
  if(/^https?:\/\//i.test(raw)){try{const u=new URL(raw);return ["http:","https:"].includes(u.protocol)?u.href:"";}catch{return "";}}
  const v=raw.replace(/^@/,"");
  if(type==="facebook")return `https://www.facebook.com/${encodeURIComponent(v)}`;
  if(type==="instagram")return `https://www.instagram.com/${encodeURIComponent(v)}/`;
  if(type==="line")return `https://line.me/R/ti/p/${encodeURIComponent(raw.startsWith("@")?raw:"@"+raw)}`;
  return "";
}
function addContact(parent,label,type,value,icon){
  if(!value)return;const a=document.createElement("a");a.className=`contact-link ${type}`;a.href=safeUrl(type,value);a.target="_blank";a.rel="noopener noreferrer";
  const i=document.createElement("i");i.className=`bx ${icon}`;const s=document.createElement("span");s.textContent=`${label} · ${value}`;a.append(i,s);parent.append(a);
}
async function load(){
 const uid=new URLSearchParams(location.search).get("u");
 if(!uid){$("publicLoading").classList.add("hidden");$("publicError").classList.remove("hidden");return;}
 try{
  const snap=await getDoc(doc(db,"publicProfiles",uid));
  if(!snap.exists()||snap.data().isPublic!==true)throw new Error("not-public");
  const p=snap.data();$("publicName").textContent=p.displayName||"สมาชิก DONUT";$("publicBio").textContent=p.bio||"";
  if(p.avatarUrl){$("publicAvatar").src=p.avatarUrl;}else{$("publicAvatar").classList.add("no-image");$("publicAvatar").src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Crect width='100%25' height='100%25' fill='%23352a50'/%3E%3Ctext x='50%25' y='55%25' text-anchor='middle' fill='white' font-size='54'%3ED%3C/text%3E%3C/svg%3E";}
  if(p.coverUrl)$("publicCover").style.backgroundImage=`linear-gradient(0deg,rgba(5,5,15,.18),rgba(5,5,15,.08)),url("${p.coverUrl}")`;
  const portfolio=$("publicPortfolio");
  (Array.isArray(p.portfolio)?p.portfolio:[]).forEach(item=>{const card=document.createElement("article");card.className="portfolio-item";const h=document.createElement("h3");h.textContent=item.title||"ผลงาน";const d=document.createElement("p");d.textContent=item.description||"";card.append(h,d);portfolio.append(card);});
  if(!portfolio.children.length){const empty=document.createElement("p");empty.className="muted";empty.textContent="ยังไม่มีผลงานที่เผยแพร่";portfolio.append(empty);}
  const contacts=p.contacts||{};addContact($("publicContacts"),"Facebook","facebook",contacts.facebook,"bxl-facebook-circle");addContact($("publicContacts"),"LINE","line",contacts.line,"bxl-line");addContact($("publicContacts"),"Instagram","instagram",contacts.instagram,"bxl-instagram");
  if(p.showPayment&&p.payment){
   $("publicPaymentSection").classList.remove("hidden");
   const pay=p.payment;[["ธนาคาร / ผู้ให้บริการ",pay.bank],["ชื่อบัญชี",pay.name],["เลขบัญชี / PromptPay",pay.number],["หมายเหตุ",pay.note]].forEach(([label,value])=>{if(!value)return;const row=document.createElement("div");row.className="public-payment-row";const l=document.createElement("span");l.textContent=label;const v=document.createElement("strong");v.textContent=value;row.append(l,v);$("publicPayment").append(row);});
  }
  $("publicLoading").classList.add("hidden");$("publicProfile").classList.remove("hidden");
 }catch(e){console.error(e);$("publicLoading").classList.add("hidden");$("publicError").classList.remove("hidden");}
}
load();