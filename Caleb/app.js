"use strict";
const spotifyRoot="https://open.spotify.com/track/", ytRoot="https://music.youtube.com/watch?v=";
const releases=[
 ["Empty Pockets","WheresCaleb? & KayMX","2:29","5tpmJVUrz4caZua9CsH446","3ajc0ZjbAgk"],
 ["Dope Lean","WheresCaleb?, KayMX & Lit da Mood","2:47","38M9f9RYVKDal06Ok71z6H","3WV4o_lQaCs"],
 ["Gave My Heart (KayMx Version)","WheresCaleb?","2:14","0r1epc60bdZBE11lzFI34F","-HHL05zlOLM"],
 ["Kaapstad Kings","WheresCaleb? & KayMX","2:00","6zklUGpkYHM4mbPqz2RALy","kZq2kXWryrQ"],
 ["Gave My Heart","WheresCaleb? & KayMX","2:14","4pIDTnxhr1hUZsOPyAchWa","IxPemid3qCw"],
 ["Grateful","WheresCaleb?","",null,null],
 ["Drip Basix","WheresCaleb?","2:33",null,null],
 ["The Dime","WheresCaleb? & KayMX","1:47","6Ukc9atJo4gyxtFMIqKSL0","DWNTH2HP9HA"]
];
const trackList=document.querySelector("#tracks"), dialog=document.querySelector("#listen"), root=document.documentElement;
releases.forEach((r,i)=>{const b=document.createElement("button");b.type="button";b.className="track";b.dataset.release=i;b.setAttribute("aria-haspopup","dialog");b.setAttribute("aria-label","Listen to "+r[0]);b.innerHTML='<span class="micro">'+String(i+1).padStart(2,"0")+'</span><span><strong></strong><small></small></span><span class="micro time"></span><span class="play" aria-hidden="true">▶</span>';b.querySelector("strong").textContent=r[0];b.querySelector("small").textContent=r[1];b.querySelector(".time").textContent=r[2]||"—";trackList.appendChild(b);});
let previousFocus;
function select(i){const r=releases[i];if(!r)return;previousFocus=document.activeElement;document.querySelector("#listen-title").textContent=r[0];document.querySelector("#listen-credit").textContent=r[1];const query=encodeURIComponent("WheresCaleb? "+r[0]);document.querySelector("#spotify").href=r[3]?spotifyRoot+r[3]:"https://open.spotify.com/search/"+query;document.querySelector("#youtube").href=r[4]?ytRoot+r[4]:"https://music.youtube.com/search?q="+query;document.querySelector("#link-note").hidden=!!(r[3]&&r[4]);dialog.showModal();}
document.addEventListener("click",e=>{const b=e.target.closest("[data-release]");if(b)select(Number(b.dataset.release));});
dialog.querySelector(".close").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener("close",()=>previousFocus?.focus());
const menu=document.querySelector(".menu"),nav=document.querySelector("nav");
function menuSet(open){menu.setAttribute("aria-expanded",String(open));menu.querySelector("span").textContent=open?"−":"＋";nav.classList.toggle("open",open)}
menu.addEventListener("click",()=>menuSet(menu.getAttribute("aria-expanded")!=="true"));nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>menuSet(false)));document.addEventListener("keydown",e=>{if(e.key==="Escape")menuSet(false)});
const fx=document.querySelector("#motion");let still=matchMedia("(prefers-reduced-motion: reduce)").matches;try{const stored=localStorage.getItem("wc-motion");if(stored!==null)still=stored==="off"}catch{}
function motion(){root.classList.toggle("still",still);fx.setAttribute("aria-pressed",String(!still));fx.textContent=still?"▥ FX OFF":"▥ FX ON";}
motion();root.classList.add("js");fx.addEventListener("click",()=>{still=!still;motion();try{localStorage.setItem("wc-motion",still?"off":"on")}catch{}});
if("IntersectionObserver" in window){const io=new IntersectionObserver(items=>items.forEach(e=>{if(e.isIntersecting){e.target.classList.add("visible");io.unobserve(e.target)}}),{threshold:.08});document.querySelectorAll("[data-reveal]").forEach(e=>io.observe(e))}else document.querySelectorAll("[data-reveal]").forEach(e=>e.classList.add("visible"));
