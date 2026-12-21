// @ts-nocheck
// Generated from marketing/clinic-training/web/page.src.html by web/framer/build-component.mjs.
// Edit the page source and regenerate rather than editing this file by hand.
import { useEffect, useRef } from "react"
import { addPropertyControls, ControlType } from "framer"

const CSS = ".sgt{color-scheme:light;--bg:#F8F9FC;--card:#FFFFFF;--ink:#030213;--body:#5A5568;--muted:#717182;--line:#E0E0E6;--soft:#F4F6FD;--blue:#3291FF;--lilac:#A59DFF;--navy:#000C28;--err:#C62828;--ok:#1B7F4B;--grad:linear-gradient(120deg,#3291FF 0.92%,#A59DFF 103.39%)}.sgt,.sgt *{box-sizing:border-box;min-width:0}.sgt{background:var(--bg);color:var(--ink);font:500 16px/1.55 Poppins,system-ui,-apple-system,\"Segoe UI\",sans-serif;overflow-x:clip}.sgt .wrap{max-width:1240px;margin:0 auto}.sgt .band{padding-left:max(4vw,16px);padding-right:max(4vw,16px)}.sgt .top{background:var(--navy);color:#fff;padding-top:clamp(22px,3vw,36px);padding-bottom:clamp(96px,11vw,150px)}.sgt .brand{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.sgt .logos{display:flex;align-items:center;gap:clamp(14px,2vw,22px)}.sgt .brand svg{width:150px;height:auto;display:block}.sgt .logos .x{width:1px;align-self:stretch;min-height:44px;background:rgba(255,255,255,.28)}.sgt .logos .scg{width:clamp(100px,10vw,118px);height:auto;display:block}.sgt .pill{font-size:13px;font-weight:700;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.1);color:#DCE6FF;white-space:nowrap}.sgt .pill i{font-style:normal;display:inline-block;width:7px;height:7px;border-radius:50%;background:#FFB547;margin-right:8px;vertical-align:1px}.sgt h1{font-size:clamp(30px,4.2vw,48px);line-height:1.08;letter-spacing:-.02em;font-weight:800;margin:clamp(22px,3vw,34px) 0 6px;text-wrap:balance}.sgt .sub{margin:0;font-size:clamp(17px,1.8vw,21px);font-weight:600;color:#C9D2EE;max-width:60ch}.sgt .stage{margin-top:clamp(28px,4vw,44px);display:grid;grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:20px;align-items:start}.sgt .player{position:relative;background:#000;border-radius:16px;overflow:hidden;box-shadow:0 18px 50px rgba(0,12,40,.28);aspect-ratio:16/9}.sgt video{display:block;width:100%;height:100%;background:#000}.sgt .gate{position:absolute;inset:0;display:grid;place-items:center;padding:16px;background:radial-gradient(120% 120% at 0% 0%,#14224F 0%,#000C28 60%)}.sgt .gate[hidden]{display:none}.sgt .gcard{width:min(460px,100%);background:var(--card);color:var(--ink);border-radius:14px;padding:22px 22px 18px;box-shadow:0 20px 50px rgba(0,0,0,.35)}.sgt .gcard h2{font-size:20px;line-height:1.25;margin:0 0 4px;font-weight:800}.sgt .gcard>p{margin:0 0 14px;font-size:14px;color:var(--body)}.sgt .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sgt label{display:block;font-size:13px;font-weight:600;margin:0 0 10px}.sgt input{display:block;width:100%;margin-top:4px;font:500 15px Poppins,sans-serif;color:var(--ink);background:#fff;border:1.6px solid var(--line);border-radius:10px;padding:10px 12px;min-height:44px}.sgt select{display:block;width:100%;margin-top:4px;font:500 15px Poppins,sans-serif;color:var(--ink);background:#fff;border:1.6px solid var(--line);border-radius:10px;padding:10px 12px;min-height:44px}.sgt select:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(50,145,255,.18)}.sgt select[aria-invalid=true]{border-color:var(--err)}.sgt label[hidden]{display:none}.sgt input:focus{outline:none;border-color:var(--blue);box-shadow:0 0 0 3px rgba(50,145,255,.18)}.sgt input[aria-invalid=true]{border-color:var(--err)}.sgt .gerr{color:var(--err);font-size:13px;min-height:1.3em;margin:2px 0 6px}.sgt .fine{font-size:12px;color:var(--muted);margin:10px 0 0;line-height:1.45}.sgt .panel{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 14px 12px}.sgt .panel h2{font-size:18px;margin:0 6px 8px;font-weight:700}.sgt .chap{list-style:none;margin:0;padding:0;position:relative}.sgt .chap::before{content:\"\";position:absolute;left:24px;top:14px;bottom:14px;width:2px;background:var(--line)}.sgt .chap button{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;min-height:44px;padding:7px 10px 7px 15px;border-radius:10px;position:relative}.sgt .chap button:hover{background:var(--soft)}.sgt .chap button:focus-visible{outline:2px solid var(--blue);outline-offset:1px}.sgt .chap button[aria-disabled=true]{cursor:default}.sgt .chap button[aria-disabled=true]:hover{background:none}.sgt .lock{display:flex;gap:8px;align-items:flex-start;margin:0 6px 10px;padding:9px 11px;border-radius:10px;background:var(--soft);font-size:13px;line-height:1.4;color:var(--body)}.sgt .lock svg{width:15px;height:15px;flex:none;margin-top:1px;color:var(--blue)}.sgt .lock[hidden]{display:none}.sgt .dot{width:12px;height:12px;border-radius:50%;background:var(--card);border:2px solid var(--muted);justify-self:center}.sgt .chap .t{font-size:15px;font-weight:600;line-height:1.3}.sgt .chap .who{display:block;font-size:13px;font-weight:500;color:var(--muted)}.sgt .chap time{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}.sgt .chap .done .dot{background:var(--blue);border-color:var(--blue)}.sgt .chap .now{background:var(--soft)}.sgt .chap .now .dot{background:var(--card);border:4px solid var(--blue)}.sgt .chap .now .t{color:var(--blue)}.sgt .prog{margin:12px 6px 4px;padding-top:12px;border-top:1px solid var(--line);font-size:13px;color:var(--body)}.sgt .bar{height:8px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:6px}.sgt .bar i{display:block;height:100%;width:0;background:var(--grad);transition:width .4s}.sgt .prog b{color:var(--ink)}.sgt .prog .ok{color:var(--ok);font-weight:700}.sgt .prog button,.sgt .gap button{all:unset;cursor:pointer;color:var(--blue);font-weight:700;text-decoration:underline;text-underline-offset:2px}.sgt .dl{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:20px}.sgt .dl[hidden]{display:none}.sgt .btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:46px;padding:12px 22px;border-radius:12px;font-weight:600;font-size:15px;line-height:1;text-decoration:none}.sgt .btn svg{width:18px;height:18px;flex:none}.sgt .btn.pri{background:var(--grad);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}.sgt .btn.pri:hover{filter:brightness(1.06)}.sgt .btn.sec{background:var(--card);color:var(--ink);border:1.6px solid var(--line)}.sgt .btn.sec:hover{border-color:var(--blue)}.sgt .btn:focus-visible{outline:2px solid var(--blue);outline-offset:2px}.sgt .btn[disabled]{opacity:.6;cursor:progress}.sgt .gcard .btn{width:100%;margin-top:4px}.sgt .who-line{font-size:14px;color:var(--body)}.sgt .who-line button{all:unset;cursor:pointer;color:var(--blue);font-weight:600;text-decoration:underline;text-underline-offset:2px}.sgt .gap{margin-top:10px;font-size:14px;color:var(--body)}.sgt .gap[hidden]{display:none}.sgt .kicker{display:block;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--blue);margin-bottom:6px}.sgt .sec2{margin-top:clamp(28px,4vw,44px)}.sgt .sec2[hidden]{display:none}.sgt .sec2 h2,.sgt .how h2{font-size:clamp(24px,2.6vw,32px);letter-spacing:-.015em;line-height:1.15;margin:0 0 6px;font-weight:800}.sgt .sec2 .intro,.sgt .howcard>p{margin:0 0 20px;color:var(--body);max-width:70ch}.sgt .how{margin-top:calc(-1 * clamp(78px,9vw,126px))}.sgt .howcard{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:clamp(20px,2.6vw,30px);box-shadow:0 18px 50px rgba(0,12,40,.16)}.sgt .howcard .card{background:var(--soft);border-color:transparent}.sgt .benefits{margin-top:clamp(40px,5vw,64px);padding-bottom:clamp(36px,5vw,64px)}.sgt .benefits h2{font-size:clamp(24px,2.6vw,32px);letter-spacing:-.015em;line-height:1.15;margin:0 0 6px;font-weight:800}.sgt .benefits>p{margin:0 0 20px;color:var(--body);max-width:70ch}.sgt .ic{display:inline-flex;width:40px;height:40px;border-radius:10px;align-items:center;justify-content:center;background:var(--soft);color:var(--blue);margin-bottom:12px}.sgt .ic svg{width:20px;height:20px}.sgt .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.sgt .card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px 20px 22px}.sgt .n{display:inline-flex;width:36px;height:36px;border-radius:10px;align-items:center;justify-content:center;background:var(--grad);color:#fff;font-weight:800;margin-bottom:12px}.sgt .card h3{font-size:17px;line-height:1.3;margin:0 0 6px;font-weight:700}.sgt .card p{margin:0;font-size:15px;color:var(--body)}.sgt .favour{margin-top:18px;display:flex;gap:16px;align-items:flex-start;padding:18px 20px;border-radius:14px;background:linear-gradient(120deg,rgba(50,145,255,.09),rgba(165,157,255,.14));border:1.6px solid rgba(50,145,255,.35)}.sgt .fic{flex:none;display:inline-flex;width:42px;height:42px;border-radius:12px;align-items:center;justify-content:center;background:var(--grad);color:#fff}.sgt .fic svg{width:20px;height:20px}.sgt .favour b{display:block;font-size:17px;font-weight:800;color:var(--ink);margin-bottom:2px}.sgt .favour p{margin:0;font-size:15px;color:var(--body)}.sgt .favour a{color:var(--blue);font-weight:700;text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere}.sgt .qcard{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:clamp(18px,2.4vw,28px)}.sgt .qlist{list-style:none;margin:0;padding:0;display:grid;gap:22px}.sgt .qlist fieldset{border:0;margin:0;padding:0}.sgt .qlist legend{padding:0;font-size:16px;font-weight:700;line-height:1.4;margin-bottom:10px}.sgt .qlist legend span{color:var(--blue);margin-right:6px}.sgt .opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}.sgt .opt{display:flex;gap:10px;align-items:flex-start;margin:0;padding:11px 13px;border:1.6px solid var(--line);border-radius:10px;font-size:15px;font-weight:500;line-height:1.4;cursor:pointer;background:#fff}.sgt .opt input{display:inline-block;width:18px;height:18px;min-height:0;margin:1px 0 0;padding:0;flex:none;accent-color:var(--blue);box-shadow:none}.sgt .opt:hover{border-color:#B9CFF5}.sgt .opt:has(input:checked){border-color:var(--blue);background:var(--soft)}.sgt .opt:has(input:focus-visible){outline:2px solid var(--blue);outline-offset:1px}.sgt .qlist .done .opt{cursor:default}.sgt .qlist .done .opt:hover{border-color:var(--line)}.sgt .qlist .done .opt.right{border-color:var(--ok);background:#EAF6EF}.sgt .qlist .done .opt.wrong{border-color:var(--err);background:#FDEDED}.sgt .fb{margin-top:8px;font-size:14px;color:var(--body)}.sgt .fb b{font-weight:700}.sgt .fb .y{color:var(--ok)}.sgt .fb .no{color:var(--err)}.sgt .fb button{all:unset;cursor:pointer;color:var(--blue);font-weight:700;text-decoration:underline;text-underline-offset:2px;margin-left:4px}.sgt .qfoot{display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center;margin-top:22px}.sgt .qfoot .gerr{margin:0}.sgt .qfoot[hidden]{display:none}.sgt .score{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin:0 0 22px;padding:16px 18px;border-radius:12px;background:var(--soft)}.sgt .score b{font-size:28px;font-weight:800;color:var(--ink)}.sgt .score[hidden]{display:none}.sgt .certcard{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:clamp(18px,3vw,36px);align-items:center;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:clamp(18px,2.4vw,28px)}.sgt .certcard canvas{display:block;width:100%;height:auto;border-radius:8px;border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,12,40,.10)}.sgt .certbtns{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.sgt .certcard p{margin:0;color:var(--body)}.sgt footer{border-top:1px solid var(--line);padding-top:18px;padding-bottom:28px;font-size:14px;color:var(--muted)}@media(max-width:900px){.sgt .stage{grid-template-columns:minmax(0,1fr)}.sgt .grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sgt .certcard{grid-template-columns:minmax(0,1fr)}}.sgt .player.locked{aspect-ratio:auto;min-height:clamp(300px,30vw,420px);display:grid}.sgt .player.locked video{display:none}.sgt .player.locked .gate{position:static;padding:clamp(20px,3vw,40px) 14px}@media(max-width:560px){.sgt .grid{grid-template-columns:minmax(0,1fr)}.sgt .opts{grid-template-columns:1fr}.sgt .certbtns .btn,.sgt .qfoot .btn{width:100%}.sgt .logos .x{min-height:36px}.sgt .brand svg{width:124px}.sgt .logos .scg{width:96px}.sgt .top{padding-bottom:96px}.sgt .how{margin-top:-78px}.sgt .row{grid-template-columns:1fr}}.sgt{background:#FBFBFF}.sgt .wrap{max-width:1120px}.sgt .top{background:radial-gradient(90% 120% at 50% 0%,#E6EEFF 0%,#F1EEFF 45%,#FBFBFF 100%);color:var(--ink);text-align:center;padding-top:clamp(22px,3vw,32px);padding-bottom:clamp(100px,11vw,140px)}.sgt .brand svg path[fill=\"#FFFFFF\"]{fill:var(--navy)}.sgt .logos .x{background:rgba(0,12,40,.15)}.sgt .pill{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 2px 10px rgba(0,12,40,.06)}.sgt h1{font-weight:700;letter-spacing:-.025em;font-size:clamp(32px,4.4vw,52px);margin:clamp(40px,6vw,72px) auto 12px;max-width:20ch}.sgt .sub{color:var(--body);font-weight:500;margin:0 auto}.sgt .how{margin-top:calc(-1 * clamp(64px,7vw,92px))}.sgt .howcard{border:0;border-radius:24px;box-shadow:0 12px 40px rgba(50,80,160,.10);padding:clamp(24px,3.4vw,44px);text-align:center}.sgt .sec2 h2,.sgt .how h2,.sgt .benefits h2{font-weight:700;font-size:clamp(22px,2.2vw,28px)}.sgt .howcard>p{margin:0 auto clamp(26px,3vw,36px)}.sgt .howcard .grid{position:relative;gap:clamp(16px,2.4vw,32px)}.sgt .howcard .grid::before{content:\"\";position:absolute;top:22px;left:12.5%;right:12.5%;height:2px;background:linear-gradient(90deg,#CFE1FF,#DCD8FF)}.sgt .howcard .card{background:none;border:0;padding:0;position:relative}.sgt .n{width:46px;height:46px;border-radius:50%;background:var(--grad);color:#fff;border:0;box-shadow:0 0 0 6px #fff;margin-bottom:14px}.sgt .card h3{font-weight:700}.sgt .stage{margin-top:clamp(36px,5vw,56px)}.sgt .player{border-radius:20px;box-shadow:0 12px 40px rgba(0,12,40,.14)}.sgt .panel{border:0;border-radius:20px;box-shadow:0 6px 24px rgba(50,80,160,.07)}.sgt .benefits{margin-top:clamp(56px,7vw,88px);text-align:center}.sgt .benefits>p{margin:0 auto clamp(24px,3vw,36px)}.sgt .benefits .grid{text-align:left}.sgt .benefits .card{border:0;border-radius:20px;box-shadow:0 6px 24px rgba(50,80,160,.07);padding:24px}.sgt .ic{width:44px;height:44px;border-radius:50%;background:linear-gradient(120deg,rgba(50,145,255,.12),rgba(165,157,255,.18))}.sgt .favour{margin-top:clamp(28px,3vw,40px);text-align:left;border:0;border-radius:20px;background:linear-gradient(120deg,#EAF2FF,#F1EEFF);padding:22px 24px;align-items:center}.sgt .fic{border-radius:50%}.sgt .favour b{font-weight:700}.sgt .qcard,.sgt .certcard{border:0;border-radius:20px;box-shadow:0 6px 24px rgba(50,80,160,.07)}.sgt footer{border-top:0;text-align:center}@media(max-width:900px){.sgt .howcard .grid::before{display:none}}@media(max-width:560px){.sgt .top{padding-bottom:84px}.sgt .how{margin-top:-60px}.sgt .howcard{text-align:left}.sgt .howcard .card{display:grid;grid-template-columns:46px 1fr;column-gap:14px}.sgt .howcard .card .n{grid-row:span 2;margin:0}.sgt .benefits{text-align:left}}.sgt .gate{background:linear-gradient(135deg,#EAF2FF,#F1EEFF)}.sgt .player.locked{box-shadow:0 6px 24px rgba(50,80,160,.07);background:#F1EEFF}.sgt .gcard{border-radius:18px;box-shadow:0 10px 30px rgba(50,80,160,.12)}.sgt .stage{grid-template-columns:minmax(0,1fr);gap:16px}.sgt .player.locked{min-height:clamp(320px,36vw,480px)}.sgt .panel{padding:20px 18px 14px}.sgt .panel h2{margin-bottom:10px}.sgt .chap{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:8px}.sgt .chap::before{display:none}.sgt .chap button{grid-template-columns:16px minmax(0,1fr) auto;padding:8px 10px}.sgt .dl{justify-content:space-between;margin-top:14px}.sgt .cc{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:8px 14px;border-radius:999px;background:#fff;font-size:14px;font-weight:600;color:var(--ink);box-shadow:0 2px 10px rgba(0,12,40,.08)}.sgt .cc svg{width:18px;height:18px;color:var(--blue)}.sgt .cc[aria-pressed=false]{color:var(--muted)}.sgt .cc[aria-pressed=false] svg{color:var(--muted)}.sgt .cc:focus-visible{outline:2px solid var(--blue);outline-offset:2px}.sgt video::cue{background:rgba(0,12,40,.82);color:#fff;font-family:Poppins,system-ui,sans-serif;font-size:clamp(14px,1.9vw,22px);line-height:1.35}@media(max-width:900px){.sgt .chap{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.sgt .chap{grid-template-columns:minmax(0,1fr)}.sgt .dl{flex-direction:column;align-items:flex-start}.sgt .player:not(.locked){margin:0 -16px;border-radius:0}}.sgt .wrap{max-width:1240px}.sgt h1{max-width:none}.sgt h1 .l2{display:block}.sgt .stage{grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:20px}.sgt .panel{padding:18px 14px 12px}.sgt .chap{display:block}.sgt .chap::before{display:block}.sgt .chap button{grid-template-columns:20px minmax(0,1fr) auto;padding:7px 10px 7px 15px}@media(max-width:900px){.sgt .stage{grid-template-columns:minmax(0,1fr)}.sgt .chap{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.sgt .chap::before{display:none}}@media(max-width:560px){.sgt .chap{grid-template-columns:minmax(0,1fr)}}.sgt .help{margin-top:clamp(28px,3vw,40px);display:grid;grid-template-columns:minmax(0,1fr) auto;gap:28px;align-items:center;background:#0B0B0F;color:#fff;border-radius:20px;padding:clamp(22px,3vw,34px);text-align:left}.sgt .help h2{margin:0 0 6px;color:#fff;font-size:clamp(20px,2.2vw,26px);line-height:1.25;font-weight:700;max-width:30ch}.sgt .help p{margin:0 0 14px;color:rgba(255,255,255,.72);font-size:15px}.sgt .hways{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:9px}.sgt .hways li{display:flex;gap:10px;align-items:flex-start;font-size:15px;color:rgba(255,255,255,.85)}.sgt .hways svg{width:18px;height:18px;flex:none;margin-top:3px;color:#A59DFF}.sgt .hways a{color:#fff;font-weight:700;text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(255,255,255,.4);overflow-wrap:anywhere}.sgt .hways a:hover{text-decoration-color:#fff}.sgt .hbtn{display:inline-flex;align-items:center;gap:9px;min-height:46px;padding:11px 20px;border-radius:999px;background:#fff;color:#0B0B0F;font-weight:700;font-size:15px;text-decoration:none}.sgt .hbtn svg{width:18px;height:18px}.sgt .hbtn:hover{background:#EAF2FF}.sgt .hbtn:focus-visible,.sgt .hways a:focus-visible{outline:3px solid #A59DFF;outline-offset:3px}.sgt .hqr{margin:0;background:#fff;border-radius:16px;padding:14px 14px 10px;width:188px;text-align:center}.sgt .hqr svg{display:block;width:160px;height:160px}.sgt .hqr figcaption{margin-top:8px;font-size:12.5px;line-height:1.35;color:#3A3A44;font-weight:600}@media(max-width:640px){.sgt .help{grid-template-columns:minmax(0,1fr)}.sgt .hqr{display:none}.sgt .hbtn{width:100%;justify-content:center}}.sgt{min-height:100%}.sgt .brand img.sgl{width:150px;height:auto;display:block}"

const HTML = "<header class=\"top band\"><div class=\"wrap\"><div class=\"brand\"><div class=\"logos\"><img class=\"sgl\" src=\"__LOGO__\" alt=\"Smile Genius\" width=\"150\" height=\"35\"><span class=\"x\" aria-hidden=\"true\"></span><img class=\"scg\" src=\"https://framerusercontent.com/images/4bw4xLRjVJsZGMArIxk5iSEc9g0.png\" alt=\"Smile Clinic Group\" width=\"118\" height=\"45\"></div><span class=\"pill\"><i aria-hidden=\"true\"></i>Mandatory training · Smile Clinic Group</span></div><h1>Lab ordering is going paperless <span class=\"l2\">with Smile Genius</span></h1><p class=\"sub\">This is mandatory training for all staff members in Smile Clinic Group.</p></div></header><main class=\"band\"><div class=\"wrap\"><section class=\"how\" aria-labelledby=\"hh\"><div class=\"howcard\"><h2 id=\"hh\">How to complete your training</h2><p>Everyone at the practice takes it: dentists, nurses, reception and practice managers. About ten minutes from start to finish.</p><div class=\"grid\"><div class=\"card\"><span class=\"n\">1</span><h3>Sign in</h3><p>Your name, role and practice, so we can record that you've done it.</p></div><div class=\"card\"><span class=\"n\">2</span><h3>Watch the whole video</h3><p>No skipping ahead the first time. Once you've seen it all, the chapters unlock so you can go back to any part.</p></div><div class=\"card\"><span class=\"n\">3</span><h3>Answer 10 quick questions</h3><p>A short check on the key steps. You'll see the right answers straight after.</p></div><div class=\"card\"><span class=\"n\">4</span><h3>Download your certificate</h3><p>With your name, role, practice and completion date. Send it to your practice manager.</p></div></div></div></section><section class=\"stage\" aria-label=\"Training video\"><div><div class=\"player locked\" id=\"player\"><video id=\"v\" controls playsinline preload=\"none\" controlslist=\"nodownload\"></video><div class=\"gate\" id=\"gate\"><form class=\"gcard\" id=\"signin\" novalidate><h2>Sign in to start your training</h2><p>Mandatory for all Smile Clinic Group practice staff. We record your progress so your practice manager can see who has completed it.</p><div class=\"row\"><label>First name<input name=\"firstname\" autocomplete=\"given-name\" required></label><label>Last name<input name=\"lastname\" autocomplete=\"family-name\" required></label></div><label>Your role<select name=\"role\" required><option value=\"\">Choose your role</option><option>Dentist</option><option>Practice manager</option><option>Receptionist</option><option>Nurse</option><option>Other</option></select></label><label id=\"otherWrap\" hidden>Describe your role<input name=\"roleOther\" autocomplete=\"organization-title\" placeholder=\"For example, treatment coordinator\"></label><label>Practice name<input name=\"company\" autocomplete=\"organization\" required></label><label>Work email<input name=\"email\" type=\"email\" autocomplete=\"email\" inputmode=\"email\" required></label><div class=\"gerr\" id=\"gerr\" role=\"alert\"></div><button class=\"btn pri\" type=\"submit\" id=\"go\">Start the training</button><p class=\"fine\">We use these details only to record who has completed this training, and how much of the video they watched. Questions? support@smilegeniusdental.com</p></form></div></div><div class=\"dl\" id=\"dl\" hidden><span class=\"who-line\" id=\"whoLine\"></span><button class=\"cc\" type=\"button\" id=\"ccBtn\" aria-pressed=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"M10 10.5a2 2 0 1 0 0 3M16 10.5a2 2 0 1 0 0 3\"/></svg><span id=\"ccText\">Captions on</span></button></div><div class=\"gap\" id=\"gap\" hidden></div></div><aside class=\"panel\" aria-label=\"Chapters\"><h2>Chapters</h2><p class=\"lock\" id=\"lockNote\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"4\" y=\"11\" width=\"16\" height=\"10\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 0 1 8 0v4\"/></svg><span>What's coming up. Chapters unlock once you've watched the whole video.</span></p><ol class=\"chap\" id=\"chap\"></ol><div class=\"prog\" id=\"prog\" hidden><div id=\"progText\">You've watched <b>0%</b> of the training</div><div class=\"bar\"><i id=\"progBar\"></i></div></div></aside></section><section class=\"sec2\" id=\"quiz\" hidden aria-labelledby=\"qh\"><span class=\"kicker\">Step 3 of 4</span><h2 id=\"qh\">10 quick questions</h2><p class=\"intro\">You've watched the whole video. Answer every question, then submit. There's no pass mark: you'll see the right answers straight after, with a link to rewatch any chapter.</p><div class=\"qcard\"><div class=\"score\" id=\"score\" hidden></div><form id=\"quizForm\" novalidate><ol class=\"qlist\" id=\"qlist\"></ol><div class=\"qfoot\" id=\"qfoot\"><button class=\"btn pri\" type=\"submit\" id=\"qgo\">Submit answers</button><div class=\"gerr\" id=\"qerr\" role=\"alert\"></div></div></form></div></section><section class=\"sec2\" id=\"cert\" hidden aria-labelledby=\"ch\"><div class=\"certcard\"><div><span class=\"kicker\">Step 4 of 4 · Training complete</span><h2 id=\"ch\">Your certificate is ready</h2><p>Download your certificate and send it to your practice manager. It shows your name, role, practice and the date you completed the training.</p><div class=\"certbtns\"><button class=\"btn pri\" type=\"button\" id=\"certPdf\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3v12M7 10l5 5 5-5M5 21h14\"/></svg>Download PDF</button><button class=\"btn sec\" type=\"button\" id=\"certPng\">Download image</button></div></div><canvas id=\"certCanvas\" width=\"3508\" height=\"2480\" role=\"img\" aria-label=\"Your certificate of completion\"></canvas></div><img id=\"sgDark\" src=\"https://framerusercontent.com/images/D3ojnsfk5MjBGryikBQTSBL6oY.svg\" alt=\"\" hidden><img id=\"scgLogo\" src=\"https://framerusercontent.com/images/YwJsJ8vN3NBApyEfNi1fBMAyEM.png\" alt=\"\" hidden></section><section class=\"benefits\" aria-labelledby=\"bh\"><h2 id=\"bh\">The benefits of going paperless</h2><p>Why every lab order now goes through Smile Genius, for you and for the practice.</p><div class=\"grid\"><div class=\"card\"><span class=\"ic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4h16v16H4z\"/><path d=\"M8 9h8M8 13h8M8 17h5\"/></svg></span><h3>Know what you're paying for</h3><p>An itemised record of lab costs every month, so you can see what's charged and why.</p></div><div class=\"card\"><span class=\"ic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M8 20h8M12 16v4\"/></svg></span><h3>Every case fully digital</h3><p>Scanners connect straight in and paper prescriptions are digitised. Nothing to chase, nothing goes missing.</p></div><div class=\"card\"><span class=\"ic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg></span><h3>Your cases, any time</h3><p>Check where a case is or message the lab, even outside clinic hours. No more patient files over WhatsApp or WeTransfer.</p></div><div class=\"card\"><span class=\"ic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6\"/></svg></span><h3>150+ labs to choose from</h3><p>Keep working with the lab you use now, or try another for a speciality or a better price.</p></div></div><div class=\"favour\"><span class=\"fic\" aria-hidden=\"true\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z\"/></svg></span><div><b>One favour</b><p>If your lab isn't on Smile Genius yet, introduce us. It's free for the lab to join. Ask them to get in touch at <a href=\"mailto:support@smilegeniusdental.com\">support@smilegeniusdental.com</a></p></div></div><aside class=\"help\" aria-labelledby=\"helph\"><div class=\"htxt\"><h2 id=\"helph\">Questions on a specific case? Not sure about something? Talk to us.</h2><p>We're here to help you and your team get every case right.</p><ul class=\"hways\"><li><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z\"/></svg><span>Call us on <a href=\"tel:+447846718275\">+44 7846 718275</a></span></li><li><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z\"/></svg><span>For a quick response, WhatsApp us on <a href=\"https://wa.me/447578847700\" target=\"_blank\" rel=\"noopener\">+44 7578 847700</a></span></li><li><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m3 7 9 6 9-6\"/></svg><span>Email <a href=\"mailto:support@smilegeniusdental.com\">support@smilegeniusdental.com</a></span></li></ul><a class=\"hbtn\" href=\"https://calendar.google.com/calendar/u/0/appointments/schedules/AcZssZ3k-PyF2YJAkLgWVnqrDzqRhWBRsu9L7cVzYrmsE68uuR_QhpA0E_wRUtjjDWJTwpCElsZ4cIYw\" target=\"_blank\" rel=\"noopener\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"17\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/></svg>Book a call with us</a></div><figure class=\"hqr\"><svg viewBox=\"0 0 49 49\" shape-rendering=\"crispEdges\" role=\"img\" aria-label=\"QR code: book a call with Smile Genius\"><path fill=\"#000\" d=\"M0 0h7v1h-7zM8 0h6v1h-6zM16 0h1v1h-1zM18 0h1v1h-1zM22 0h1v1h-1zM24 0h1v1h-1zM26 0h1v1h-1zM28 0h1v1h-1zM30 0h1v1h-1zM32 0h1v1h-1zM34 0h1v1h-1zM37 0h1v1h-1zM40 0h1v1h-1zM42 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM12 1h1v1h-1zM15 1h2v1h-2zM19 1h1v1h-1zM22 1h3v1h-3zM26 1h1v1h-1zM28 1h1v1h-1zM32 1h1v1h-1zM35 1h2v1h-2zM38 1h3v1h-3zM42 1h1v1h-1zM48 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h5v1h-5zM14 2h2v1h-2zM19 2h1v1h-1zM21 2h1v1h-1zM23 2h2v1h-2zM26 2h1v1h-1zM29 2h1v1h-1zM32 2h6v1h-6zM39 2h2v1h-2zM42 2h1v1h-1zM44 2h3v1h-3zM48 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h1v1h-1zM13 3h4v1h-4zM18 3h3v1h-3zM24 3h2v1h-2zM27 3h2v1h-2zM30 3h3v1h-3zM35 3h3v1h-3zM39 3h1v1h-1zM42 3h1v1h-1zM44 3h3v1h-3zM48 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM8 4h5v1h-5zM15 4h1v1h-1zM17 4h1v1h-1zM20 4h9v1h-9zM30 4h2v1h-2zM33 4h1v1h-1zM36 4h2v1h-2zM42 4h1v1h-1zM44 4h3v1h-3zM48 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM13 5h2v1h-2zM17 5h3v1h-3zM22 5h1v1h-1zM26 5h4v1h-4zM35 5h2v1h-2zM38 5h1v1h-1zM42 5h1v1h-1zM48 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h1v1h-1zM34 6h1v1h-1zM36 6h1v1h-1zM38 6h1v1h-1zM40 6h1v1h-1zM42 6h7v1h-7zM11 7h3v1h-3zM15 7h8v1h-8zM26 7h1v1h-1zM28 7h3v1h-3zM33 7h2v1h-2zM38 7h1v1h-1zM0 8h1v1h-1zM3 8h6v1h-6zM10 8h3v1h-3zM15 8h1v1h-1zM22 8h5v1h-5zM28 8h3v1h-3zM36 8h2v1h-2zM40 8h2v1h-2zM44 8h1v1h-1zM46 8h3v1h-3zM1 9h2v1h-2zM4 9h2v1h-2zM7 9h2v1h-2zM11 9h1v1h-1zM14 9h1v1h-1zM16 9h1v1h-1zM19 9h2v1h-2zM22 9h9v1h-9zM32 9h4v1h-4zM37 9h6v1h-6zM44 9h1v1h-1zM46 9h2v1h-2zM0 10h1v1h-1zM2 10h2v1h-2zM5 10h3v1h-3zM9 10h2v1h-2zM12 10h1v1h-1zM18 10h3v1h-3zM22 10h3v1h-3zM27 10h1v1h-1zM29 10h1v1h-1zM31 10h2v1h-2zM34 10h3v1h-3zM39 10h4v1h-4zM44 10h5v1h-5zM2 11h2v1h-2zM9 11h1v1h-1zM11 11h1v1h-1zM14 11h1v1h-1zM18 11h2v1h-2zM21 11h2v1h-2zM30 11h1v1h-1zM32 11h1v1h-1zM34 11h1v1h-1zM37 11h2v1h-2zM40 11h2v1h-2zM45 11h2v1h-2zM1 12h1v1h-1zM6 12h1v1h-1zM8 12h2v1h-2zM12 12h1v1h-1zM15 12h1v1h-1zM18 12h5v1h-5zM24 12h1v1h-1zM27 12h2v1h-2zM30 12h1v1h-1zM32 12h2v1h-2zM36 12h2v1h-2zM39 12h1v1h-1zM41 12h1v1h-1zM44 12h1v1h-1zM46 12h1v1h-1zM0 13h2v1h-2zM3 13h2v1h-2zM7 13h1v1h-1zM9 13h1v1h-1zM12 13h2v1h-2zM15 13h3v1h-3zM21 13h4v1h-4zM26 13h2v1h-2zM30 13h1v1h-1zM33 13h1v1h-1zM35 13h2v1h-2zM38 13h2v1h-2zM42 13h1v1h-1zM47 13h1v1h-1zM0 14h3v1h-3zM6 14h2v1h-2zM12 14h1v1h-1zM18 14h4v1h-4zM23 14h1v1h-1zM29 14h1v1h-1zM33 14h1v1h-1zM36 14h1v1h-1zM38 14h2v1h-2zM43 14h2v1h-2zM46 14h3v1h-3zM2 15h3v1h-3zM7 15h1v1h-1zM10 15h2v1h-2zM13 15h1v1h-1zM15 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM21 15h1v1h-1zM23 15h2v1h-2zM28 15h2v1h-2zM32 15h1v1h-1zM35 15h6v1h-6zM42 15h2v1h-2zM45 15h2v1h-2zM48 15h1v1h-1zM2 16h1v1h-1zM6 16h1v1h-1zM9 16h1v1h-1zM12 16h3v1h-3zM17 16h3v1h-3zM21 16h1v1h-1zM24 16h1v1h-1zM29 16h6v1h-6zM36 16h3v1h-3zM40 16h8v1h-8zM0 17h2v1h-2zM3 17h3v1h-3zM7 17h1v1h-1zM9 17h3v1h-3zM13 17h4v1h-4zM19 17h1v1h-1zM21 17h1v1h-1zM25 17h1v1h-1zM27 17h1v1h-1zM30 17h8v1h-8zM39 17h2v1h-2zM42 17h1v1h-1zM45 17h2v1h-2zM48 17h1v1h-1zM0 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM9 18h1v1h-1zM11 18h1v1h-1zM14 18h1v1h-1zM16 18h3v1h-3zM20 18h2v1h-2zM23 18h2v1h-2zM26 18h3v1h-3zM31 18h2v1h-2zM34 18h1v1h-1zM36 18h1v1h-1zM39 18h1v1h-1zM41 18h1v1h-1zM43 18h4v1h-4zM48 18h1v1h-1zM0 19h2v1h-2zM3 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM15 19h4v1h-4zM20 19h2v1h-2zM25 19h1v1h-1zM27 19h1v1h-1zM29 19h2v1h-2zM33 19h3v1h-3zM39 19h3v1h-3zM45 19h1v1h-1zM47 19h1v1h-1zM0 20h1v1h-1zM2 20h2v1h-2zM6 20h2v1h-2zM9 20h2v1h-2zM13 20h1v1h-1zM15 20h4v1h-4zM20 20h2v1h-2zM23 20h2v1h-2zM28 20h3v1h-3zM33 20h1v1h-1zM35 20h3v1h-3zM39 20h1v1h-1zM42 20h2v1h-2zM47 20h1v1h-1zM0 21h1v1h-1zM2 21h1v1h-1zM7 21h3v1h-3zM13 21h8v1h-8zM22 21h1v1h-1zM24 21h4v1h-4zM30 21h1v1h-1zM33 21h2v1h-2zM37 21h7v1h-7zM46 21h2v1h-2zM3 22h7v1h-7zM11 22h1v1h-1zM15 22h1v1h-1zM20 22h1v1h-1zM22 22h6v1h-6zM29 22h1v1h-1zM32 22h4v1h-4zM40 22h6v1h-6zM47 22h2v1h-2zM4 23h1v1h-1zM8 23h6v1h-6zM17 23h1v1h-1zM21 23h2v1h-2zM26 23h1v1h-1zM28 23h1v1h-1zM32 23h1v1h-1zM34 23h1v1h-1zM37 23h4v1h-4zM44 23h1v1h-1zM46 23h2v1h-2zM0 24h2v1h-2zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h6v1h-6zM15 24h5v1h-5zM21 24h2v1h-2zM24 24h1v1h-1zM26 24h1v1h-1zM28 24h3v1h-3zM32 24h1v1h-1zM36 24h1v1h-1zM38 24h3v1h-3zM42 24h1v1h-1zM44 24h2v1h-2zM48 24h1v1h-1zM0 25h1v1h-1zM4 25h1v1h-1zM8 25h1v1h-1zM12 25h3v1h-3zM16 25h2v1h-2zM19 25h4v1h-4zM26 25h5v1h-5zM32 25h2v1h-2zM36 25h1v1h-1zM38 25h1v1h-1zM40 25h1v1h-1zM44 25h1v1h-1zM46 25h1v1h-1zM0 26h2v1h-2zM3 26h8v1h-8zM13 26h1v1h-1zM15 26h3v1h-3zM19 26h2v1h-2zM22 26h5v1h-5zM33 26h1v1h-1zM35 26h4v1h-4zM40 26h5v1h-5zM46 26h1v1h-1zM48 26h1v1h-1zM2 27h2v1h-2zM7 27h3v1h-3zM12 27h2v1h-2zM17 27h2v1h-2zM20 27h1v1h-1zM22 27h2v1h-2zM25 27h1v1h-1zM38 27h1v1h-1zM44 27h5v1h-5zM0 28h1v1h-1zM2 28h2v1h-2zM5 28h6v1h-6zM13 28h1v1h-1zM15 28h2v1h-2zM18 28h7v1h-7zM26 28h1v1h-1zM30 28h4v1h-4zM36 28h5v1h-5zM42 28h2v1h-2zM45 28h1v1h-1zM48 28h1v1h-1zM3 29h1v1h-1zM5 29h1v1h-1zM9 29h1v1h-1zM11 29h1v1h-1zM14 29h2v1h-2zM17 29h1v1h-1zM25 29h3v1h-3zM30 29h8v1h-8zM39 29h1v1h-1zM42 29h1v1h-1zM47 29h1v1h-1zM0 30h3v1h-3zM4 30h10v1h-10zM15 30h1v1h-1zM18 30h1v1h-1zM20 30h1v1h-1zM22 30h2v1h-2zM26 30h1v1h-1zM29 30h2v1h-2zM34 30h1v1h-1zM36 30h1v1h-1zM39 30h1v1h-1zM42 30h1v1h-1zM44 30h3v1h-3zM48 30h1v1h-1zM2 31h1v1h-1zM4 31h2v1h-2zM7 31h1v1h-1zM10 31h1v1h-1zM12 31h5v1h-5zM18 31h3v1h-3zM22 31h2v1h-2zM25 31h1v1h-1zM28 31h1v1h-1zM30 31h4v1h-4zM36 31h1v1h-1zM38 31h1v1h-1zM40 31h6v1h-6zM48 31h1v1h-1zM0 32h1v1h-1zM2 32h1v1h-1zM4 32h3v1h-3zM9 32h1v1h-1zM11 32h2v1h-2zM15 32h1v1h-1zM17 32h2v1h-2zM20 32h3v1h-3zM25 32h2v1h-2zM28 32h2v1h-2zM33 32h5v1h-5zM39 32h1v1h-1zM41 32h1v1h-1zM43 32h2v1h-2zM48 32h1v1h-1zM3 33h2v1h-2zM7 33h4v1h-4zM14 33h1v1h-1zM16 33h1v1h-1zM18 33h3v1h-3zM23 33h2v1h-2zM28 33h3v1h-3zM32 33h3v1h-3zM37 33h3v1h-3zM41 33h1v1h-1zM43 33h6v1h-6zM0 34h3v1h-3zM4 34h1v1h-1zM6 34h1v1h-1zM8 34h1v1h-1zM11 34h1v1h-1zM14 34h2v1h-2zM20 34h2v1h-2zM23 34h1v1h-1zM25 34h2v1h-2zM30 34h1v1h-1zM32 34h1v1h-1zM34 34h2v1h-2zM39 34h1v1h-1zM41 34h5v1h-5zM48 34h1v1h-1zM2 35h2v1h-2zM8 35h1v1h-1zM11 35h1v1h-1zM15 35h1v1h-1zM17 35h1v1h-1zM20 35h1v1h-1zM23 35h4v1h-4zM31 35h1v1h-1zM33 35h2v1h-2zM37 35h1v1h-1zM39 35h1v1h-1zM41 35h1v1h-1zM45 35h3v1h-3zM0 36h2v1h-2zM3 36h1v1h-1zM6 36h2v1h-2zM9 36h1v1h-1zM11 36h1v1h-1zM13 36h3v1h-3zM20 36h2v1h-2zM25 36h1v1h-1zM28 36h2v1h-2zM32 36h1v1h-1zM36 36h1v1h-1zM38 36h2v1h-2zM47 36h2v1h-2zM4 37h2v1h-2zM7 37h1v1h-1zM10 37h1v1h-1zM12 37h2v1h-2zM15 37h3v1h-3zM20 37h1v1h-1zM23 37h2v1h-2zM26 37h6v1h-6zM33 37h1v1h-1zM36 37h1v1h-1zM38 37h1v1h-1zM41 37h1v1h-1zM44 37h3v1h-3zM48 37h1v1h-1zM1 38h1v1h-1zM5 38h4v1h-4zM10 38h1v1h-1zM12 38h2v1h-2zM18 38h1v1h-1zM23 38h1v1h-1zM28 38h1v1h-1zM31 38h1v1h-1zM33 38h1v1h-1zM35 38h4v1h-4zM40 38h3v1h-3zM47 38h2v1h-2zM1 39h3v1h-3zM7 39h2v1h-2zM10 39h3v1h-3zM15 39h1v1h-1zM19 39h1v1h-1zM21 39h2v1h-2zM24 39h2v1h-2zM29 39h2v1h-2zM34 39h2v1h-2zM37 39h3v1h-3zM44 39h5v1h-5zM0 40h3v1h-3zM6 40h6v1h-6zM13 40h1v1h-1zM17 40h1v1h-1zM19 40h1v1h-1zM21 40h7v1h-7zM30 40h3v1h-3zM34 40h1v1h-1zM36 40h12v1h-12zM8 41h1v1h-1zM11 41h2v1h-2zM14 41h6v1h-6zM21 41h2v1h-2zM26 41h2v1h-2zM30 41h1v1h-1zM33 41h3v1h-3zM37 41h1v1h-1zM39 41h2v1h-2zM44 41h1v1h-1zM0 42h7v1h-7zM8 42h1v1h-1zM12 42h1v1h-1zM15 42h1v1h-1zM20 42h1v1h-1zM22 42h1v1h-1zM24 42h1v1h-1zM26 42h3v1h-3zM31 42h1v1h-1zM33 42h1v1h-1zM37 42h1v1h-1zM40 42h1v1h-1zM42 42h1v1h-1zM44 42h2v1h-2zM48 42h1v1h-1zM0 43h1v1h-1zM6 43h1v1h-1zM8 43h3v1h-3zM14 43h1v1h-1zM16 43h5v1h-5zM22 43h1v1h-1zM26 43h1v1h-1zM28 43h2v1h-2zM31 43h1v1h-1zM33 43h1v1h-1zM37 43h4v1h-4zM44 43h2v1h-2zM47 43h1v1h-1zM0 44h1v1h-1zM2 44h3v1h-3zM6 44h1v1h-1zM8 44h1v1h-1zM12 44h3v1h-3zM18 44h2v1h-2zM21 44h6v1h-6zM28 44h1v1h-1zM30 44h1v1h-1zM35 44h4v1h-4zM40 44h8v1h-8zM0 45h1v1h-1zM2 45h3v1h-3zM6 45h1v1h-1zM8 45h1v1h-1zM10 45h1v1h-1zM13 45h1v1h-1zM15 45h1v1h-1zM17 45h1v1h-1zM19 45h1v1h-1zM25 45h3v1h-3zM30 45h2v1h-2zM33 45h2v1h-2zM37 45h3v1h-3zM41 45h3v1h-3zM46 45h3v1h-3zM0 46h1v1h-1zM2 46h3v1h-3zM6 46h1v1h-1zM10 46h3v1h-3zM16 46h1v1h-1zM24 46h2v1h-2zM27 46h1v1h-1zM31 46h1v1h-1zM33 46h1v1h-1zM38 46h1v1h-1zM43 46h3v1h-3zM47 46h1v1h-1zM0 47h1v1h-1zM6 47h1v1h-1zM9 47h1v1h-1zM11 47h5v1h-5zM19 47h2v1h-2zM24 47h1v1h-1zM27 47h1v1h-1zM29 47h1v1h-1zM31 47h5v1h-5zM38 47h2v1h-2zM42 47h1v1h-1zM45 47h4v1h-4zM0 48h7v1h-7zM8 48h1v1h-1zM10 48h2v1h-2zM14 48h1v1h-1zM18 48h1v1h-1zM21 48h9v1h-9zM32 48h1v1h-1zM36 48h2v1h-2zM42 48h5v1h-5zM48 48h1v1h-1z\"/></svg><figcaption>Scan to book a call on your phone</figcaption></figure></aside></section></div></main><footer class=\"band\"><div class=\"wrap\">Smile Genius for Smile Clinic Group · Mandatory clinic training</div></footer>"

function run(root, CONFIG) {
var CH = [
  [0, 'Welcome', ''],
  [22.1, "Why we're going paperless", 'Everyone'],
  [92.9, "It's already set up for you", 'Everyone'],
  [110.2, 'Create a case', 'Dentists'],
  [210.3, 'Add clinical files', 'Dentists'],
  [284.3, 'Print and dispatch', 'Reception'],
  [351.6, 'Mark as received', 'Reception'],
  [392.7, 'Chat with your lab', 'Everyone'],
  [434.2, 'Your four must-dos', 'Everyone']
];
var MILESTONES = [10, 20, 30, 40, 50, 60, 70, 80, 100]; // 100 is sent once the whole film has really been played
var COMPLETE_AT = 0.98; // share of seconds really played that counts as the whole film (allows for a dropped second or two)

// [question, options, index of the right option, chapter to rewatch]
var QUIZ = [
  ["You're sending a scan from a scanner account that several dentists share. What must you do?",
    ['Nothing. Smile Genius works out who sent it', "Put your name in the scanner's comment or lab-instructions box", 'Email the lab to say the case is yours', 'Create the case again by hand in Smile Genius'], 1, 1],
  ['Why does your name on a shared-account scan matter?',
    ['So each lab invoice is put against the right dentist', 'So the lab can phone you about the case', "The scan won't send without it", 'So the patient gets a copy of the scan'], 0, 1],
  ['Where do clinical files like CBCT scans, X-rays, photos and PDFs go?',
    ['WhatsApp or email to the lab is enough', "Only in the patient's notes in the practice software", "In the case's order timeline, even if you've also sent them another way", 'In a general chat with the lab'], 2, 4],
  ['Why is adding clinical files to the order timeline mandatory?',
    ['It makes the files smaller', "The lab can't open files sent any other way", "It's only needed for very large scans", 'It keeps a record of patient information leaving the practice, for GDPR and HIPAA'], 3, 4],
  ['A dentist sends a case from their intraoral scanner. What happens in Smile Genius?',
    ['The case comes in automatically, with nothing to re-type', 'Reception re-enters the case details by hand', 'The scan has to be downloaded and uploaded again', 'A paper order form has to go with it'], 0, 1],
  ['What do you need to set up before your first login?',
    ['Add each of your labs yourself', 'Nothing. Your login and your usual labs are already set up', 'Create an account for every dentist', 'Install software on every computer'], 1, 2],
  ['Reception is sending an impression to the lab. How should you print?',
    ["Fill in the lab's paper form by hand", 'Print the page from your browser', 'Use the Print button on the case. It picks the label or order form for you', 'Ask the dentist to print it chairside'], 2, 5],
  ["What happens if a case isn't marked as dispatched?",
    ["It never reaches the lab's system, so the lab won't find it", 'Nothing. The lab sees it anyway', "It's sent automatically the next day", "The patient is told it's delayed"], 0, 5],
  ['Work comes back from the lab. What should reception do?',
    ['Nothing until the patient comes in', 'Phone the lab to confirm it arrived', 'Email the dentist', "Mark it as received, so finance can match it to the lab's invoice"], 3, 6],
  ['You have a question about one specific case. Where should you ask it?',
    ['In a new general chat with the lab', "In that case's order timeline, so it stays with the patient record", 'By phone, to save time', 'On WhatsApp'], 1, 7]
];

var $ = function (id) { return root.querySelector('#' + id); };
var v = $('v'), player = $('player'), gate = $('gate'), form = $('signin'), gerr = $('gerr'), go = $('go');
var list = $('chap'), prog = $('prog'), progText = $('progText'), progBar = $('progBar'), lockNote = $('lockNote'), gapBox = $('gap');

var store = {
  get: function (k) { try { return JSON.parse(localStorage.getItem('sg-training:' + k)); } catch (e) { return null; } },
  set: function (k, val) { try { localStorage.setItem('sg-training:' + k, JSON.stringify(val)); } catch (e) {} }
};
// Apps Script doesn't send CORS headers, so post as plain text without reading the reply.
function submit(data) {
  if (!CONFIG.sheetUrl) return Promise.reject(new Error('attendance script URL not set'));
  return fetch(CONFIG.sheetUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), keepalive: true });
}
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

// ── Chapters: a read-only list of what's coming until the whole film has been watched once
function mmss(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
list.innerHTML = CH.map(function (c, i) {
  return '<li><button type="button" data-i="' + i + '" aria-disabled="true"><span class="dot"></span><span><span class="t">' + c[1] + '</span>' +
    (c[2] ? '<span class="who">' + c[2] + '</span>' : '') + '</span><time>' + mmss(c[0]) + '</time></button></li>';
}).join('');
var btns = Array.prototype.slice.call(list.querySelectorAll('button'));
function jumpTo(i) {
  v.currentTime = CH[i][0] + 0.05;
  player.scrollIntoView({ behavior: 'smooth', block: 'center' });
  play();
}
btns.forEach(function (b) {
  b.addEventListener('click', function () {
    if (!me) { form.querySelector('input').focus(); return; }
    if (!full) return;
    jumpTo(+b.dataset.i);
  });
});
function mark() {
  var cur = 0;
  CH.forEach(function (c, i) { if (v.currentTime + 0.2 >= c[0]) cur = i; });
  btns.forEach(function (b, i) {
    b.classList.toggle('now', i === cur && (v.currentTime > 0 || !v.paused));
    b.classList.toggle('done', i < cur);
    if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}
v.addEventListener('timeupdate', mark);
v.addEventListener('seeked', mark);
function setChapters() {
  btns.forEach(function (b) { if (full) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); });
  lockNote.hidden = full;
}

// ── Captions: a text track, so viewers can turn them off (the button, or the player's own CC menu)
var VTT = "WEBVTT\n\n00:00:01.750 --> 00:00:03.805\nHey everyone, and welcome!\n\n00:00:03.805 --> 00:00:06.139\nFrom today, every single lab order in your\n\n00:00:06.139 --> 00:00:09.988\npractice goes digital, with Smile Genius.\n\n00:00:10.488 --> 00:00:12.938\nIn the next few minutes, we'll cover why we're doing this,\n\n00:00:12.938 --> 00:00:17.373\nand exactly how to create, send, track and receive a case.\n\n00:00:17.373 --> 00:00:19.834\nDentists first, then reception.\n\n00:00:19.834 --> 00:00:21.744\nLet's go!\n\n00:00:25.444 --> 00:00:26.651\nSo, why paperless?\n\n00:00:26.651 --> 00:00:31.412\nEvery lab order, for every patient, is now recorded in Smile Genius.\n\n00:00:31.412 --> 00:00:35.539\nNo lost forms, and no guessing what was sent, or when.\n\n00:00:36.039 --> 00:00:39.429\nDigital scans come into Smile Genius automatically,\n\n00:00:39.429 --> 00:00:41.322\nso you don't re-enter a thing.\n\n00:00:41.322 --> 00:00:44.851\nJust one ask: on a shared scanner account,\n\n00:00:44.851 --> 00:00:48.787\nput your name in the scanner's comment box, every time.\n\n00:00:48.787 --> 00:00:53.843\nThat's how each case, and each lab invoice, is matched to the right dentist.\n\n00:00:54.343 --> 00:00:56.874\nPhysical impressions are just as simple.\n\n00:00:56.874 --> 00:01:02.853\nThe case is created chairside, reception prints the label or order form and dispatches it,\n\n00:01:02.853 --> 00:01:05.785\nthen marks it received when it comes back.\n\n00:01:06.285 --> 00:01:07.876\nWhat's in it for you?\n\n00:01:07.876 --> 00:01:11.753\nA clear record of your lab costs, complete digital case records,\n\n00:01:11.753 --> 00:01:14.540\nupdates on any case without ringing the lab,\n\n00:01:14.540 --> 00:01:17.124\nand over a hundred and fifty labs to choose from.\n\n00:01:17.624 --> 00:01:18.889 line:6%\nAnd one favour.\n\n00:01:18.889 --> 00:01:21.687 line:6%\nIf a lab you use isn't on Smile Genius yet,\n\n00:01:21.687 --> 00:01:26.157 line:6%\nintroduce us at support@smilegeniusdental.com.\n\n00:01:26.157 --> 00:01:28.224 line:6%\nIt's completely free for the lab to join,\n\n00:01:28.224 --> 00:01:32.595 line:6%\nand it only makes communication between you and your lab better.\n\n00:01:33.095 --> 00:01:36.079\nGood news before we start: it's all set up for you.\n\n00:01:36.079 --> 00:01:38.389\nYour practice manager already has your login,\n\n00:01:38.389 --> 00:01:41.379\nand we've already added the labs you use as your favourites.\n\n00:01:41.879 --> 00:01:44.712\nSo the first time you log in, there's nothing to configure.\n\n00:01:44.712 --> 00:01:48.137\nYou create the case, pick your lab, and send it.\n\n00:01:48.137 --> 00:01:49.838\nLet's see it in action.\n\n00:01:53.538 --> 00:01:57.660\nThis is your Lab Work page, where every case you order lives.\n\n00:01:57.660 --> 00:02:02.287\nHit Create Lab Work, then search for your patient and pick them.\n\n00:02:02.787 --> 00:02:04.099\nNow pick your lab.\n\n00:02:04.099 --> 00:02:08.377\nThe labs you already use are saved as your favourites, right at the top.\n\n00:02:08.877 --> 00:02:10.433\nThen the dentist.\n\n00:02:10.433 --> 00:02:12.917\nIn your practice, your name will already be picked for you.\n\n00:02:12.917 --> 00:02:16.691\nThis is a demo account, which is why we're choosing from the list here.\n\n00:02:16.691 --> 00:02:19.158\nThat's one step you can skip.\n\n00:02:19.658 --> 00:02:22.259\nIf the patient already has a case with this lab,\n\n00:02:22.259 --> 00:02:26.113\nSmile Genius spots it, and adds this as the next stage.\n\n00:02:26.113 --> 00:02:28.082\nThen set the order type.\n\n00:02:28.582 --> 00:02:31.159\nNext, tell us how the case is getting to the lab.\n\n00:02:31.159 --> 00:02:34.248\nA physical impression going by post or pick-up?\n\n00:02:34.248 --> 00:02:35.443\nChoose impressions.\n\n00:02:35.443 --> 00:02:38.811\nAnd remember, scans sent from your scanner come in on their own,\n\n00:02:38.811 --> 00:02:40.860\nso you don't need to create those here.\n\n00:02:41.360 --> 00:02:43.891\nYou can attach anything else right here too.\n\n00:02:43.891 --> 00:02:46.643\nPhotos, PDFs, or scan files.\n\n00:02:46.643 --> 00:02:49.162\nDrag them in, or browse, then upload.\n\n00:02:49.162 --> 00:02:53.777\nEvery file sits inside the case, so the lab has everything in one place.\n\n00:02:54.277 --> 00:02:55.693\nNow add the services.\n\n00:02:55.693 --> 00:02:58.294\nPick from the list, for example a partial denture,\n\n00:02:58.294 --> 00:03:00.657\nthen click the teeth on the chart.\n\n00:03:01.157 --> 00:03:05.638\nChoose the material and shade, then tick the stages you need, like special tray,\n\n00:03:05.638 --> 00:03:10.166\nbite registration or try-in, with a requested delivery date for each.\n\n00:03:10.166 --> 00:03:12.965\nDentures make up most of our physical impressions,\n\n00:03:12.965 --> 00:03:15.368\nand you don't have to wait for a brand new case.\n\n00:03:15.368 --> 00:03:18.897\nStart one from wherever the patient is in treatment today,\n\n00:03:18.897 --> 00:03:21.887\nand add more stages as each appointment comes up.\n\n00:03:22.387 --> 00:03:24.128\nAdd any instructions for the lab,\n\n00:03:24.128 --> 00:03:27.344\ngive it a quick check, and hit Ready for Dispatch.\n\n00:03:27.344 --> 00:03:28.308\nThat's it.\n\n00:03:28.308 --> 00:03:29.975\nYour order's placed.\n\n00:03:33.675 --> 00:03:35.370\nNow, clinical files.\n\n00:03:35.370 --> 00:03:40.653\nA CBCT or DICOM, a PDF, or patient photos you want the lab to see.\n\n00:03:40.653 --> 00:03:43.723\nStart by opening the case from your Lab Work list.\n\n00:03:44.223 --> 00:03:45.663\nGo to the Order Timeline.\n\n00:03:45.663 --> 00:03:50.975\nThis is the case's full history, with every update, from you and from the lab.\n\n00:03:51.475 --> 00:03:55.515\nClick Comment, then drag your files in, or browse, and upload.\n\n00:03:55.515 --> 00:03:56.816\nBig scans are fine.\n\n00:03:56.816 --> 00:03:58.877\nYou can add a note to go with them, too.\n\n00:03:59.377 --> 00:04:02.645\nPost it, and the lab is notified straight away.\n\n00:04:03.145 --> 00:04:04.445\nHere's the important bit.\n\n00:04:04.445 --> 00:04:07.719\nAdding clinical files to the order timeline is mandatory,\n\n00:04:07.719 --> 00:04:11.005\neven if you've also sent them on WhatsApp or by email.\n\n00:04:11.005 --> 00:04:15.951\nIt's how we keep a proper record of every piece of patient information that leaves the practice,\n\n00:04:15.951 --> 00:04:18.813\nso we stay GDPR and HIPAA compliant.\n\n00:04:19.313 --> 00:04:21.739\nAnd give your lab a nudge to check the timeline.\n\n00:04:21.739 --> 00:04:25.060\nThey see everything you post there, and they can reply right in it,\n\n00:04:25.060 --> 00:04:28.108\nso the whole conversation stays with the case.\n\n00:04:28.608 --> 00:04:29.734\nOne more thing.\n\n00:04:29.734 --> 00:04:32.648\nSome labs haven't joined Smile Genius yet.\n\n00:04:32.648 --> 00:04:36.131\nWhen that's the case, you'll see a note like this one.\n\n00:04:36.131 --> 00:04:40.798\nIt means the lab can't see the timeline yet, so send your files the way you normally would,\n\n00:04:40.798 --> 00:04:43.998\nand still add them here, so the record is complete.\n\n00:04:47.698 --> 00:04:49.172\nOver to reception.\n\n00:04:49.172 --> 00:04:52.075\nWhen the dentist hits Ready for Dispatch chairside,\n\n00:04:52.075 --> 00:04:56.121\nthe case appears in your Lab Work list, marked Ready for Dispatch.\n\n00:04:56.621 --> 00:04:59.349\nOpen it, and everything you need is right at the top:\n\n00:04:59.349 --> 00:05:01.887\nPrint, and Mark as Dispatched.\n\n00:05:02.387 --> 00:05:05.371\nAlways print from this button at the top.\n\n00:05:05.371 --> 00:05:10.607\nSmile Genius knows which lab the case is going to, so it gives you the right thing to print:\n\n00:05:10.607 --> 00:05:13.846\na label with a QR code if the lab is on Smile Genius,\n\n00:05:13.846 --> 00:05:16.110\nor a full order form if it isn't.\n\n00:05:16.110 --> 00:05:18.519\nPop it in the bag with the impressions.\n\n00:05:19.019 --> 00:05:22.560\nThen, the most important step: Mark as Dispatched.\n\n00:05:22.560 --> 00:05:24.093\nPlease don't skip this.\n\n00:05:24.093 --> 00:05:26.275\nUntil a case is marked as dispatched,\n\n00:05:26.275 --> 00:05:29.979\nit doesn't reach the lab's system, and the lab won't find it.\n\n00:05:29.979 --> 00:05:32.783\nNo dispatch, no case.\n\n00:05:33.283 --> 00:05:34.688\nChoose how it's going,\n\n00:05:34.688 --> 00:05:39.262\nlab pick-up or a courier like Royal Mail or DPD, then bag or box.\n\n00:05:39.262 --> 00:05:42.125\nCheck the date, and add a tracking number if you have one.\n\n00:05:43.718 --> 00:05:46.504\nHit Mark as Dispatched, and that's it.\n\n00:05:46.504 --> 00:05:51.213\nThe case moves to Sent, and the lab can see it on their side straight away.\n\n00:05:54.913 --> 00:05:56.991\nWhen the work comes back from the lab,\n\n00:05:56.991 --> 00:05:59.853\nfind the case in your Lab Work list and open it.\n\n00:06:03.608 --> 00:06:06.348\nClick Mark as Received, and confirm.\n\n00:06:06.348 --> 00:06:09.988\nThe lab gets notified, and the case is marked as delivered.\n\n00:06:10.565 --> 00:06:13.247\nCases with several stages work the same way.\n\n00:06:13.247 --> 00:06:15.418\nMark each stage as it arrives,\n\n00:06:15.418 --> 00:06:18.431\nor use Mark all as Received when everything's in.\n\n00:06:20.1000 --> 00:06:22.591\nWhy does this matter?\n\n00:06:22.591 --> 00:06:24.471\nBecause it's what lets finance match every\n\n00:06:24.471 --> 00:06:27.606\npiece of lab work to the invoices the labs send.\n\n00:06:27.606 --> 00:06:32.349\nReceived in Smile Genius means it can be reconciled, and paid correctly.\n\n00:06:36.049 --> 00:06:37.674\nAnd finally, chat.\n\n00:06:37.674 --> 00:06:41.918\nRight on your dashboard, you can see any unread messages from your labs.\n\n00:06:43.875 --> 00:06:49.465\nOpen Conversations to see every chat, and filter by unread, groups or labs.\n\n00:06:49.965 --> 00:06:54.163\nTo start a new one, click the plus, and pick the lab.\n\n00:06:55.183 --> 00:06:57.273\nType your message and send.\n\n00:06:57.273 --> 00:07:00.837\nThe lab sees it instantly, and can reply in real time.\n\n00:07:00.837 --> 00:07:03.931\nQuicker than a phone call, and no chasing.\n\n00:07:06.487 --> 00:07:08.670\nGot a question about a specific case, though?\n\n00:07:08.670 --> 00:07:12.728\nKeep that in the case's order timeline, so it stays with the patient record.\n\n00:07:17.513 --> 00:07:20.271\nRight, let's wrap up with your four must-dos.\n\n00:07:20.771 --> 00:07:21.410\nOne.\n\n00:07:21.410 --> 00:07:23.662\nDigital scan from a shared account?\n\n00:07:23.662 --> 00:07:25.578\nPut your name in the scanner's comment box.\n\n00:07:25.578 --> 00:07:27.105\nEvery time.\n\n00:07:27.605 --> 00:07:28.394\nTwo.\n\n00:07:28.394 --> 00:07:31.866\nClinical files, like photos, X-rays and PDFs,\n\n00:07:31.866 --> 00:07:36.632\nalways go in the order timeline, even if you've sent them another way too.\n\n00:07:37.132 --> 00:07:38.049\nThree.\n\n00:07:38.049 --> 00:07:43.309\nReception: print the label or order form, and mark the case as dispatched.\n\n00:07:43.309 --> 00:07:47.181\nNo dispatch, no case for the lab.\n\n00:07:47.681 --> 00:07:48.668\nAnd four.\n\n00:07:48.668 --> 00:07:51.785\nWhen the work comes back, mark it as received.\n\n00:07:52.285 --> 00:07:54.456 line:62%\nAnd if your lab isn't on Smile Genius yet,\n\n00:07:54.456 --> 00:07:59.065 line:62%\nintroduce us at support@smilegeniusdental.com.\n\n00:07:59.065 --> 00:08:00.598 line:62%\nIt's free for them to join.\n\n00:08:00.598 --> 00:08:03.541 line:62%\nThanks for watching, and welcome to paperless!\n";
var ccBtn = $('ccBtn');
function ccTrack() { return v.textTracks && v.textTracks[0]; }
function setCaptions(on) {
  var t = ccTrack();
  if (t) t.mode = on ? 'showing' : 'hidden';
  ccBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  $('ccText').textContent = on ? 'Captions on' : 'Captions off';
}
function addCaptions() {
  if (v.querySelector('track')) return;
  var tr = document.createElement('track');
  tr.kind = 'captions'; tr.label = 'English'; tr.srclang = 'en';
  tr.src = URL.createObjectURL(new Blob([VTT], { type: 'text/vtt' }));
  v.appendChild(tr);
  setCaptions(store.get('cc') !== false);
}
ccBtn.addEventListener('click', function () {
  var on = ccBtn.getAttribute('aria-pressed') !== 'true';
  store.set('cc', on); setCaptions(on);
});
// keep the button in step if someone uses the player's own captions menu
if (v.textTracks) v.textTracks.addEventListener('change', function () {
  var t = ccTrack(); if (!t) return;
  var on = t.mode === 'showing';
  ccBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  $('ccText').textContent = on ? 'Captions on' : 'Captions off';
});

// ── Sign-in
var me = store.get('me');
var full = false; // whole film watched once
function unlock() {
  player.classList.remove('locked');
  gate.hidden = true;
  if (!v.src) v.src = CONFIG.videoUrl;
  v.preload = 'metadata';
  addCaptions();
  $('dl').hidden = false;
  var who = $('whoLine');
  who.textContent = 'Signed in as ' + me.firstname + ' ' + me.lastname + ' (' + me.role + '), ' + me.company + '. ';
  var out = document.createElement('button');
  out.type = 'button'; out.textContent = 'Not you?';
  out.addEventListener('click', function () { store.set('me', null); location.reload(); });
  who.appendChild(out);
  watched = loadWatched();
  furthest = Object.keys(watched).reduce(function (m, s) { return Math.max(m, +s + 1); }, 0);
  full = !!store.get('full:' + me.email);
  quiz = store.get('quiz:' + me.email);
  prog.hidden = false;
  setChapters();
  render();
  if (full) showNext(false);
  if (quiz && !quiz.sent) sendQuiz();
}

var otherWrap = $('otherWrap');
form.elements.role.addEventListener('change', function () {
  otherWrap.hidden = this.value !== 'Other';
  if (!otherWrap.hidden) form.elements.roleOther.focus();
});
form.addEventListener('submit', function (e) {
  e.preventDefault();
  var data = {}, bad = null;
  var need = ['firstname', 'lastname', 'role', 'company', 'email'];
  if (form.elements.role.value === 'Other') need.splice(3, 0, 'roleOther');
  need.forEach(function (k) {
    var el = form.elements[k], val = el.value.trim();
    var ok = val && (k !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val));
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (!ok && !bad) bad = el;
    data[k] = val;
  });
  if (bad) {
    gerr.textContent = bad.name === 'email' && bad.value.trim() ? 'Please enter a valid email address.'
      : bad.name === 'roleOther' ? 'Please describe your role.' : 'Please fill in every field.';
    bad.focus();
    return;
  }
  if (data.role === 'Other') data.role = 'Other: ' + data.roleOther;
  delete data.roleOther;
  data.email = data.email.toLowerCase();
  gerr.textContent = '';
  go.disabled = true; go.textContent = 'Signing in…';
  submit(Object.assign({ type: 'signin' }, data)).then(function () {
    me = data; store.set('me', me); unlock();
    play();
  }).catch(function () {
    gerr.textContent = "We couldn't sign you in. Check your connection and try again.";
  }).then(function () { go.disabled = false; go.textContent = 'Start the training'; });
});

// ── Watch tracking: count each second of the film only when it is actually played,
// so skipping ahead or dragging to the end doesn't count as watching.
var watched = {}, last = null, sent = 0, furthest = 0;
function key() { return 'watched:' + (me ? me.email : ''); }
function loadWatched() { sent = store.get('sent:' + me.email) || 0; return store.get(key()) || {}; }
function total() { return isFinite(v.duration) && v.duration > 0 ? Math.floor(v.duration) : 490; }
function pct() { return Object.keys(watched).length / total(); }
function firstGap() { for (var s = 0; s < total(); s++) if (!watched[s]) return s; return -1; }
var saveT = null;
function persist() { clearTimeout(saveT); saveT = setTimeout(function () { store.set(key(), watched); }, 1500); }
function render() {
  var p = Math.min(1, pct());
  var shown = full ? 100 : Math.min(99, Math.floor(p * 100));
  progBar.style.width = shown + '%';
  if (quiz) progText.innerHTML = '<span class="ok">Training complete.</span> Your certificate is ready below.';
  else if (full) {
    progText.innerHTML = '<span class="ok">Video watched in full.</span> ';
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Answer the 10 questions';
    b.addEventListener('click', function () { $('quiz').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    progText.appendChild(b);
  } else progText.innerHTML = "You've watched <b>" + shown + '%</b> of the training';
}
function report() {
  var p = pct();
  var reached = 0;
  MILESTONES.forEach(function (m) { if (m === 100 ? full : p * 100 >= m) reached = m; });
  if (reached > sent && me) {
    var was = sent; sent = reached;
    store.set('sent:' + me.email, sent);
    submit({ type: 'progress', email: me.email, pct: reached }).catch(function () { sent = was; store.set('sent:' + me.email, was); });
  }
}
v.addEventListener('timeupdate', function () {
  if (!me) return;
  var t = v.currentTime;
  if (last !== null && !v.seeking && !v.paused && t > last && t - last < 1.5) {
    for (var s = Math.floor(last); s <= Math.floor(t); s++) watched[s] = 1;
    furthest = Math.max(furthest, t);
    persist(); render(); report();
  }
  last = t;
});
// First time through, the viewer can go back but not ahead of what they've watched.
v.addEventListener('seeking', function () {
  last = null;
  if (me && !full && v.currentTime > furthest + 2) v.currentTime = Math.max(0, furthest - 0.5);
});
v.addEventListener('pause', function () { last = null; store.set(key(), watched); });
v.addEventListener('ended', function () {
  store.set(key(), watched);
  if (!me || full) return;
  if (pct() >= COMPLETE_AT) { finishWatch(); return; }
  // A few seconds didn't play (for example a slow connection): send them back to the first gap.
  var g = firstGap();
  gapBox.hidden = false;
  gapBox.innerHTML = 'Almost there: a few seconds of the video didn\'t play. ';
  var b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Play from ' + mmss(Math.max(0, g - 2));
  b.addEventListener('click', function () { gapBox.hidden = true; v.currentTime = Math.max(0, g - 2); play(); });
  gapBox.appendChild(b);
  render();
});
v.addEventListener('loadedmetadata', render);
function finishWatch() {
  full = true;
  store.set('full:' + me.email, true);
  gapBox.hidden = true;
  setChapters(); render(); report();
  showNext(true);
}

// ── Quiz: shown once the film has been watched in full. No pass mark; finishing it completes the training.
var quiz = null;
var qlist = $('qlist'), qform = $('quizForm'), qerr = $('qerr'), scoreBox = $('score');
qlist.innerHTML = QUIZ.map(function (q, i) {
  return '<li><fieldset id="q' + i + '"><legend><span>' + (i + 1) + '.</span>' + esc(q[0]) + '</legend><div class="opts">' +
    q[1].map(function (o, j) { return '<label class="opt"><input type="radio" name="q' + i + '" value="' + j + '"><span>' + esc(o) + '</span></label>'; }).join('') +
    '</div><div class="fb" hidden></div></fieldset></li>';
}).join('');
qform.addEventListener('submit', function (e) {
  e.preventDefault();
  if (quiz) return;
  var answers = [], missing = -1;
  QUIZ.forEach(function (q, i) {
    var c = qform.querySelector('input[name="q' + i + '"]:checked');
    answers.push(c ? +c.value : -1);
    if (!c && missing < 0) missing = i;
  });
  if (missing >= 0) {
    qerr.textContent = 'Please answer every question. Question ' + (missing + 1) + ' still needs an answer.';
    $('q' + missing).scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  qerr.textContent = '';
  var score = answers.filter(function (a, i) { return a === QUIZ[i][2]; }).length;
  var now = new Date();
  quiz = { answers: answers, score: score, date: now.toISOString(), id: certId(me.email, now), sent: false };
  store.set('quiz:' + me.email, quiz);
  sendQuiz();
  showReview();
  render();
  showCert();
  scoreBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
function sendQuiz() {
  submit({ type: 'quiz', email: me.email, score: quiz.score, total: QUIZ.length, certId: quiz.id }).then(function () {
    quiz.sent = true; store.set('quiz:' + me.email, quiz);
  }).catch(function () {});
}
function showReview() {
  QUIZ.forEach(function (q, i) {
    var fs = $('q' + i), mine = quiz.answers[i];
    fs.classList.add('done');
    Array.prototype.forEach.call(fs.querySelectorAll('input'), function (inp, j) {
      inp.checked = j === mine; inp.disabled = true;
      var lab = inp.parentNode;
      lab.classList.toggle('right', j === q[2]);
      lab.classList.toggle('wrong', j === mine && j !== q[2]);
    });
    var fb = fs.querySelector('.fb');
    fb.hidden = false;
    fb.innerHTML = mine === q[2] ? '<b class="y">Correct.</b>' : '<b class="no">Not quite.</b> The right answer is highlighted in green.';
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Rewatch: ' + CH[q[3]][1];
    b.addEventListener('click', function () { jumpTo(q[3]); });
    fb.appendChild(b);
  });
  $('qfoot').hidden = true;
  scoreBox.hidden = false;
  scoreBox.innerHTML = '<b>' + quiz.score + '/' + QUIZ.length + '</b><span>Thanks for completing the questions. Check any you missed below, then download your certificate.</span>';
}
function showNext(scroll) {
  var qsec = $('quiz');
  qsec.hidden = false;
  if (quiz) { showReview(); showCert(); }
  if (scroll) qsec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Certificate: drawn on a canvas, downloadable as PNG or as a one-page A4 PDF
function certId(email, d) {
  var s = email + '|' + d.toISOString().slice(0, 10), h = 5381;
  for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return 'SG-' + h.toString(36).toUpperCase().slice(0, 6);
}
function longDate(iso) { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
function loadImg(src) {
  return new Promise(function (res) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
}
var drawn = null;
function showCert() {
  $('cert').hidden = false;
  if (!drawn) drawn = drawCert();
}
function drawCert() {
  var cv = $('certCanvas'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  var fam = getComputedStyle($('cert')).fontFamily || 'sans-serif';
  var fonts = document.fonts ? Promise.all(['500', '600', '800'].map(function (w) { return document.fonts.load(w + ' 80px ' + fam); })).catch(function () {}) : Promise.resolve();
  return Promise.all([loadImg($('sgDark').src), loadImg($('scgLogo').src), fonts]).then(function (r) {
    var sg = r[0], scg = r[1];
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    // frame
    var g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#3291FF'); g.addColorStop(1, '#A59DFF');
    x.fillStyle = g; x.fillRect(0, 0, W, 34); x.fillRect(0, H - 34, W, 34);
    x.strokeStyle = '#E0E0E6'; x.lineWidth = 6; x.strokeRect(120, 150, W - 240, H - 300);
    // logos
    var lh = 300, top = 300;
    var sw = 171 * 4, sh = 40 * 4;
    if (sg) x.drawImage(sg, W / 2 - 110 - sw, top + (lh - sh) / 2, sw, sh);
    if (scg) x.drawImage(scg, W / 2 + 110, top, lh, lh);
    x.fillStyle = '#E0E0E6'; x.fillRect(W / 2 - 2, top + 40, 4, lh - 80);
    function text(s, y, size, weight, color, spacing) {
      x.font = weight + ' ' + size + 'px ' + fam;
      if ('letterSpacing' in x) x.letterSpacing = (spacing || 0) + 'px';
      var sz = size;
      while (x.measureText(s).width > W - 640 && sz > 40) { sz -= 4; x.font = weight + ' ' + sz + 'px ' + fam; }
      x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.fillText(s, W / 2, y);
    }
    text('CERTIFICATE OF COMPLETION', 840, 62, '800', '#3291FF', 14);
    text('This certifies that', 990, 66, '500', '#5A5568');
    text(me.firstname + ' ' + me.lastname, 1210, 190, '800', '#000C28');
    x.fillStyle = g; x.fillRect(W / 2 - 260, 1275, 520, 10);
    text(me.role + ' · ' + me.company, 1420, 74, '600', '#030213');
    text('has completed the mandatory training', 1590, 64, '500', '#5A5568');
    text('Going paperless with Smile Genius', 1740, 112, '800', '#000C28');
    text('Delivered by Smile Genius for Smile Clinic Group', 1860, 62, '500', '#5A5568');
    // footer
    x.textAlign = 'left';
    function pair(label, value, px, align) {
      x.textAlign = align;
      x.font = '600 46px ' + fam; if ('letterSpacing' in x) x.letterSpacing = '4px'; x.fillStyle = '#717182'; x.fillText(label, px, 2100);
      x.font = '800 70px ' + fam; if ('letterSpacing' in x) x.letterSpacing = '0px'; x.fillStyle = '#030213'; x.fillText(value, px, 2195);
    }
    x.fillStyle = '#E0E0E6'; x.fillRect(300, 2010, W - 600, 4);
    pair('COMPLETED ON', longDate(quiz.date), 300, 'left');
    pair('CERTIFICATE ID', quiz.id, W - 300, 'right');
    return cv;
  });
}
function fileBase() { return 'Smile-Genius-training-certificate-' + (me.firstname + '-' + me.lastname).replace(/[^A-Za-z0-9-]+/g, '-'); }
function save(blob, name) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
$('certPng').addEventListener('click', function () {
  drawn.then(function (cv) { cv.toBlob(function (b) { save(b, fileBase() + '.png'); }, 'image/png'); });
});
$('certPdf').addEventListener('click', function () {
  drawn.then(function (cv) {
    var bin = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), jpg = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
    save(pdfFromJpeg(jpg, cv.width, cv.height), fileBase() + '.pdf');
  });
});
// One A4 landscape page with the certificate image filling it.
function pdfFromJpeg(jpg, w, h) {
  var parts = [], offs = [], len = 0;
  function add(s) { var b = typeof s === 'string' ? new TextEncoder().encode(s) : s; parts.push(b); len += b.length; }
  function obj(n, body) { offs[n] = len; add(n + ' 0 obj\n' + body + '\nendobj\n'); }
  var content = 'q 842 0 0 595 0 0 cm /Im0 Do Q';
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
  obj(4, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
  offs[5] = len;
  add('5 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n');
  add(jpg);
  add('\nendstream\nendobj\n');
  var xref = len, rows = '';
  for (var n = 1; n <= 5; n++) rows += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
  add('xref\n0 6\n0000000000 65535 f \n' + rows + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}

// test hook for the local check
window.__training = {
  pct: pct, sent: function () { return sent; }, full: function () { return full; },
  watchAll: function () { for (var s = 0; s < total(); s++) watched[s] = 1; furthest = total(); store.set(key(), watched); }
};

if (me && me.email && me.role) unlock(); else me = null;
mark();
}

const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])

/**
 * Clinic training page: sign-in gate, video with chapters, watch tracking to the attendance sheet.
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight auto
 */
export default function ClinicTraining(props) {
    const { video, logo, sheetUrl, style } = props
    const ref = useRef(null)
    useEffect(() => {
        if (!document.querySelector('link[data-sgt-font]')) {
            const l = document.createElement("link")
            l.rel = "stylesheet"
            l.href = "https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800&display=swap"
            l.setAttribute("data-sgt-font", "")
            document.head.appendChild(l)
        }
        const el = ref.current
        if (!el || el.dataset.ran) return // run the page script once, even if React mounts twice
        el.dataset.ran = "1"
        run(el, { sheetUrl: (sheetUrl || "").trim(), videoUrl: video || "" })
    }, [])
    return (
        <div ref={ref} className="sgt" style={{ ...style, width: "100%" }}>
            <style>{CSS}</style>
            <div dangerouslySetInnerHTML={{ __html: HTML.split("__LOGO__").join(esc(logo && logo.src)) }} />
        </div>
    )
}

addPropertyControls(ClinicTraining, {
    video: { type: ControlType.File, title: "Video", allowedFileTypes: ["mp4"] },
    logo: { type: ControlType.ResponsiveImage, title: "Logo" },
    sheetUrl: { type: ControlType.String, title: "Sheet script", placeholder: "https://script.google.com/macros/s/…/exec" },
})
