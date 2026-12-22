import { COURT_DE } from "./trial.ts";
import { finaleOpen, finalePoints, type Ending } from "./finale.ts";
import { PLAN } from "./plot.ts";
import type { InvestigationState } from "./investigation.ts";
import { PATHS, RANKS, RIVALS, SEQUENCE_NOTE, START_PATHS } from "./paths.ts";

// Meta-Progression über mehrere Runs. Was zwischen Runs bleibt (Hagsend-Akte, Lexikon, Pfade,
// Rang, Rivale, Chronik), liegt im Browser (localStorage). Der Server bleibt zustandslos: am Ende
// eines Falls schreibt die Seite einen Fallbericht (caseRecord) in den Speicher, und Startseite
// und Akte rechnen daraus im Browser alles Übrige aus (META_CLIENT, reines JavaScript, damit es
// im Tester und in der Einzeldatei gleich läuft). Kein Geld bleibt zwischen Runs.

export const META_KEY = "hagsend.meta.v1";

export type CaseRecord = {
  readonly v: 1;
  readonly seed: number;
  readonly case: number;
  readonly cases: number;
  readonly title: string;
  readonly path: string | null;
  readonly rival: string | null;
  readonly kind: string;
  /** The case was solved: the right person convicted (by you) or confessed. */
  readonly right: boolean;
  readonly innocentDied: boolean;
  readonly court: string | null;
  readonly courtName: string | null;
  readonly courtCounts: string | null;
  readonly day: number;
  readonly met: readonly { readonly id: string; readonly name: string; readonly trade: string; readonly faction: string }[];
  readonly secrets: readonly { readonly id: string; readonly name: string; readonly text: string }[];
  readonly signs: readonly { readonly sect: string; readonly sign: string; readonly who: string | null }[];
  /** Culprits, only once known (solved case). */
  readonly culprits: readonly { readonly id: string; readonly name: string }[];
  readonly victims: readonly string[];
  readonly gifts: number;
  readonly reads: number;
  readonly searches: number;
  readonly sold: number;
  readonly deal: boolean;
  readonly survivedAttack: boolean;
  readonly runOver: boolean;
  readonly text: string;
  /** Link to the next case of the run with all earlier action lists (null after the last case or death). */
  readonly next: string | null;
  /** Hauptakte: fragments found so far in the run, the finale (last case only) and, once over, the mastermind and plan. */
  readonly fragments?: number;
  readonly finale?: Ending | null;
  /** The last case is over, but the night of the finale is not played yet; `next` leads there. */
  readonly finaleOpen?: boolean;
  /** Points for the ending (finale.ts); older records only have `finale`. */
  readonly finalePoints?: number;
  readonly plotSect?: string | null;
  readonly plan?: string | null;
  readonly seq?: number;
};

/** What one finished case leaves for the meta progression. */
export function caseRecord(s: InvestigationState, info: { seed: number; caseIndex: number; cases: number; title: string; next: string | null }): CaseRecord {
  const byId = new Map(s.village.villagers.map((v) => [v.id as string, v]));
  const fac = (id: string) => s.village.factions.find((f) => f.id === id)?.name ?? "";
  const v = s.ended?.verdict;
  const confessed = [...s.verhoer.confessed].some((id) => s.cast.participants.some((p) => p.id === id && p.role === "culprit"));
  const right = (v !== undefined && v.convicted && v.right) || (confessed && s.ended?.kind === "verdict" && v?.right === true);
  const met = [...s.known].filter((id) => byId.has(id)).map((id) => {
    const p = byId.get(id)!;
    return { id, name: p.name, trade: p.trade, faction: fac(p.faction) };
  });
  const secrets = [...s.verhoer.exposed].flatMap((k) => {
    const [id, sid] = k.split("#") as [string, string];
    const p = byId.get(id);
    const sec = p?.secrets.find((x) => x.id === sid);
    return p === undefined || sec === undefined ? [] : [{ id, name: p.name, text: sec.text }];
  });
  const sectName = (id: string) => s.village.sects.find((x) => x.id === id)?.name ?? id;
  const sectSign = (id: string) => s.village.sects.find((x) => x.id === id)?.sign ?? "";
  const signs = [
    ...[...s.signs].map(([who, sect]) => ({ sect: sectName(sect), sign: sectSign(sect), who: byId.get(who)?.name ?? null })),
    ...[...s.sectsKnown].map((sect) => ({ sect: sectName(sect), sign: sectSign(sect), who: null })),
  ];
  const culprits = right ? s.cast.participants.filter((p) => p.role === "culprit").map((p) => ({ id: p.id as string, name: byId.get(p.id)?.name ?? p.id })) : [];
  const count = (k: string, f: (a: InvestigationState["log"][number]["action"]) => boolean = () => true) => s.log.filter((e) => e.action.kind === k && f(e.action)).length;
  return {
    v: 1,
    seed: info.seed,
    case: info.caseIndex,
    cases: info.cases,
    title: info.title,
    path: s.path,
    rival: s.rival,
    kind: s.reopened !== null && right ? "corrected" : (s.ended?.kind ?? "open"),
    right,
    innocentDied: (v !== undefined && v.convicted && !v.right && /Galgen/.test(v.sentence)) || s.ended?.rivalHanged !== undefined || s.reopened?.rivalHanged !== undefined,
    court: v?.court ?? null,
    courtName: v !== undefined ? COURT_DE[v.court].name : null,
    courtCounts: v !== undefined ? COURT_DE[v.court].counts : null,
    day: Math.floor((s.ended?.t ?? s.t) / 1440) + 1,
    met,
    secrets,
    signs,
    culprits,
    victims: s.cast.participants.filter((p) => p.role === "victim").map((p) => byId.get(p.id)?.name ?? p.id),
    gifts: count("pay", (a) => a.kind === "pay" && a.with !== "coin"),
    reads: count("read"),
    searches: count("search"),
    sold: s.sold.size,
    deal: s.ended?.kind === "deal",
    survivedAttack: s.survivedAttack,
    runOver: s.ended?.kind === "murdered" || s.night?.dead === true,
    text: s.ended?.text ?? "",
    next: s.ended?.kind === "murdered" ? null : info.next,
    fragments: s.plotFound.length,
    seq: s.seq,
    finale: s.finale,
    finaleOpen: finaleOpen(s),
    finalePoints: finalePoints(s),
    plotSect: s.finale !== null && s.plot !== null ? (s.village.sects.find((x) => x.id === s.plot!.sect)?.name ?? null) : null,
    plan: s.finale !== null && s.plot !== null ? (PLAN[s.plot.sect] ?? null) : null,
  };
}

/** Data the browser code needs (names and rules), so it does not duplicate them. */
export const META_DATA = {
  key: META_KEY,
  paths: PATHS,
  start: START_PATHS,
  seqNote: SEQUENCE_NOTE,
  ranks: RANKS,
  rivals: RIVALS,
};

const json = (x: unknown) => JSON.stringify(x).replace(/</g, "\\u003c");

/** The script on a finished case page: stores the case report (overwrites the same case of the same run). */
export function recordScript(r: CaseRecord): string {
  return `<script>(function(){try{var k=${json(META_KEY)};var st=JSON.parse(localStorage.getItem(k)||"null")||{records:{}};var r=${json(r)};var id=r.seed+":"+r.case;var old=st.records[id];r.at=old&&old.at||Date.now();st.records[id]=r;localStorage.setItem(k,JSON.stringify(st));}catch(e){}})();</script>`;
}

/**
 * Plain JavaScript run in the browser: derive(store, data) turns the stored case reports into the
 * meta state, panel(meta, data) and akte(meta, data) render it. Tests evaluate the same string.
 */
export const META_CLIENT = String.raw`
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];});}
function derive(store,data){
  var recs=Object.keys((store&&store.records)||{}).map(function(k){return store.records[k];}).filter(function(r){return r&&r.v===1;});
  recs.sort(function(a,b){return (a.at||0)-(b.at||0)||a.case-b.case;});
  var runs={},order=[];
  recs.forEach(function(r){if(!runs[r.seed]){runs[r.seed]={seed:r.seed,path:r.path,rival:r.rival,cases:[],at:r.at||0};order.push(r.seed);}runs[r.seed].cases.push(r);});
  var points=0,tot={gifts:0,reads:0,searches:0,sold:0,deal:false,attack:false,moor:false,fast:false,right:0,innocent:0,rivalWins:0};
  var list=order.map(function(seed){
    var run=runs[seed];run.cases.sort(function(a,b){return a.case-b.case;});
    var p=0;
    run.cases.forEach(function(r){
      if(r.right)p+=2;
      if(r.innocentDied)p-=3;
      if(r.kind==="fled"||r.kind==="mob"||r.kind==="deal")p-=1;
      if(r.kind==="murdered"||r.runOver)p-=2;
      if(r.kind==="rival")p-=1;
      if(typeof r.finalePoints==="number")p+=r.finalePoints;else if(r.finale==="prevented")p+=3;else if(r.finale==="happened")p-=1;
      tot.gifts+=r.gifts;tot.reads+=r.reads;tot.searches+=r.searches;tot.sold+=r.sold;
      if(r.deal)tot.deal=true;if(r.survivedAttack)tot.attack=true;
      if(r.court==="moor")tot.moor=true;if(r.right&&r.day===1)tot.fast=true;
      if(r.right)tot.right++;if(r.innocentDied)tot.innocent++;
      if(r.kind==="rival"&&!r.innocentDied)tot.rivalWins++;
    });
    var last=run.cases[run.cases.length-1];
    run.done=run.cases.some(function(r){return r.runOver;})||run.cases.some(function(r){return r.case===r.cases&&!r.finaleOpen;});
    if(run.done&&!run.cases.some(function(r){return r.runOver;}))p+=2;
    run.points=p;points+=p;run.last=last;
    return run;
  });
  if(points<0)points=0;
  var rank=0;data.ranks.forEach(function(x,i){if(points>=x.min)rank=i;});
  var unlocked=data.start.slice();
  var cond={maske:tot.gifts>=5,kessel:tot.reads>=8,eisen:tot.attack,schluessel:tot.searches>=15,waage:tot.sold>0||tot.deal,moor:tot.moor,uhr:tot.fast};
  Object.keys(cond).forEach(function(k){if(cond[k])unlocked.push(k);});
  var cards={},signs={},courts={},plots={};
  recs.forEach(function(r){
    r.met.forEach(function(m){var c=cards[m.id]||(cards[m.id]={id:m.id,name:m.name,trade:m.trade,faction:m.faction,runs:{},secrets:[],signs:[],roles:[]});c.runs[r.seed]=1;});
    r.secrets.forEach(function(s){var c=cards[s.id];if(c&&c.secrets.indexOf(s.text)<0)c.secrets.push(s.text);});
    r.signs.forEach(function(s){signs[s.sect]=s.sign;if(s.who){var c=Object.keys(cards).map(function(k){return cards[k];}).filter(function(x){return x.name===s.who;})[0];if(c&&c.signs.indexOf(s.sect)<0)c.signs.push(s.sect);}});
    r.culprits.forEach(function(x){var c=cards[x.id];var t="Täter: "+r.title;if(c&&c.roles.indexOf(t)<0)c.roles.push(t);});
    if(r.court)courts[r.courtName]=r.courtCounts;
    if(r.plotSect)plots[r.plotSect]=r.plan;
  });
  var rival=list.length>=1?data.rivals[list[0].seed%data.rivals.length]:null;
  var rivalIndex=rival===null?null:data.rivals.indexOf(rival);
  return {runs:list,points:points,rank:rank,unlocked:unlocked,cond:cond,tot:tot,cards:cards,signs:signs,courts:courts,plots:plots,rival:rival,rivalIndex:rivalIndex};
}
var KIND={verdict:"Urteil",fled:"Täter geflohen",dropped:"aufgegeben",mob:"der Mob hat gerichtet",deal:"Geld vom Täter genommen",murdered:"tot",rival:"vom Rivalen abgenommen",corrected:"Fehlurteil des Rivalen richtiggestellt",open:"offen"};
function caseLine(r){
  var what=r.kind==="verdict"?(r.right?"richtig gelöst":(r.innocentDied?"ein Unschuldiger gehenkt":"Urteil, aber nicht der Täter")):KIND[r.kind]||r.kind;
  return "Fall "+r.case+": "+esc(r.title)+" · <b>"+esc(what)+"</b> (Tag "+r.day+")";
}
function panel(m,data){
  var rk=data.ranks[m.rank],next=data.ranks[m.rank+1];
  var h="<section class='card meta-rank'><h2>Dein Stand beim Kreisgericht</h2><p><b>"+esc(rk.name)+"</b> · "+m.points+" Punkte"+(next?" · nächster Rang ab "+next.min+" ("+esc(next.name)+")":"")+"</p><p class='muted'>Zum Start bekommst du: "+esc(rk.gives)+". Geld bleibt nie zwischen Runs.</p>";
  h+="<p class='muted'>Punkte: richtig gelöst +2, Finale der Hauptakte verhindert +3 (mit dem Rivalen +2), verändert +2, mitgemacht 0, geschehen −1, ganzer Run überstanden +2, Unschuldiger gehenkt −3 (auch wenn du das Urteil des Rivalen später richtigstellst, dann aber ohne die −1 für den Rivalen), Täter entwischt, Mob oder Bestechung −1, vom Rivalen abgenommen −1, tot −2.</p></section>";
  h+="<section class='card meta-paths'><h2>Pfade</h2><p>Du kommst ohne Pfad nach Hagsend. Erst nach ein paar Fällen findet dich der Nebel aus deiner alten Welt: ein Paket mit Formeln. Dann wählst du, welchen Trank du trinkst. Offen sind diese Formeln:</p><div class='paths'>";
  data.paths.forEach(function(p,i){
    var open=m.unlocked.indexOf(p.id)>=0;
    h+="<div class='path"+(open?"":" locked")+"'><b>"+esc(p.title)+"</b><span>"+esc(p.does)+"</span>"+(open?"":"<em>Gesperrt. Freischalten: "+esc(p.unlock)+"</em>")+"</div>";
  });
  h+="</div><p class='muted'>"+esc(data.seqNote)+"</p></section>";
  if(m.rival){h+="<section class='card meta-rival'><h2>Rivale</h2><p><b>"+esc(m.rival)+"</b>, Pfadgänger wie du, ermittelt ab jetzt mit. Wer bis zum zweiten Abend keinen Namen hat, dem nimmt er den Fall ab, oft falsch."+(m.tot.rivalWins>0?" Er war dir schon "+m.tot.rivalWins+"× zuvor und erinnert sich daran.":"")+"</p></section>";}
  else h+="<section class='card meta-rival'><h2>Rivale</h2><p class='muted'>Noch keiner. Ab deinem zweiten Run schickt das Kreisgericht einen zweiten Pfadgänger.</p></section>";
  h+="<section class='card meta-chronik'><h2>Chronik</h2>";
  if(m.runs.length===0)h+="<p class='muted'>Noch leer. Jeder Fall, den du abschließt, landet hier wie eine Zeitungsmeldung.</p>";
  m.runs.slice().reverse().forEach(function(run){
    var lastPath=run.cases.map(function(r){return r.path;}).filter(Boolean).pop();
    var path=data.paths.filter(function(p){return p.id===lastPath;})[0];
    h+="<article class='run'><h3>Run "+run.seed+(path?" · "+esc(path.title):" · ohne Pfad")+(run.done?"":" · läuft")+(run.last.seq&&run.last.seq<9?" · Sequenz "+run.last.seq:"")+" · "+(run.points>=0?"+":"")+run.points+"</h3><ul>"+run.cases.map(function(r){return "<li>"+caseLine(r)+"</li>";}).join("")+"</ul>";
    var fin=run.cases.filter(function(r){return r.finale;})[0];
    if(fin)h+="<p><b>Hauptakte: "+({prevented:"Finale verhindert",altered:"Finale verändert",joined:"Du hast mitgemacht",happened:"Finale geschehen"}[fin.finale]||"Finale")+"</b> ("+esc(fin.plotSect)+")</p>";
    else if(!run.done){var fr=run.last.fragments||0;h+="<p class='muted'>Hauptakte: "+fr+" Bruchstück"+(fr===1?"":"e")+" gefunden.</p>";}
    if(!run.done&&run.last.next)h+="<p><a class='button' href='"+esc(run.last.next)+"'>"+(run.last.finaleOpen?"Zur Neumondnacht":"Weiter mit Fall "+(run.last.case+1))+"</a></p>";
    h+="</article>";
  });
  h+="</section>";
  return h;
}
function akte(m,data){
  var cs=Object.keys(m.cards).map(function(k){return m.cards[k];}).sort(function(a,b){return a.name<b.name?-1:1;});
  var h="<section class='card'><h2>Karteikarten ("+cs.length+" von 200)</h2><p class='muted'>Alles hier ist aus früheren Runs und gilt im neuen Run nur als Vermutung: Geheimnisse bleiben dieselben, aber wer davon weiß und wer gerade mit wem streitet, mischt jeder Run neu.</p>";
  if(cs.length===0)h+="<p class='muted'>Noch leer. Jede Person, die in deinem Notizbuch landet, bekommt hier eine Karte.</p>";
  h+="<div class='grid'>"+cs.map(function(c){
    return "<section class='card person'><h3>"+esc(c.name)+"</h3><p class='meta'>"+esc(c.trade)+" · "+esc(c.faction)+" · in "+Object.keys(c.runs).length+" Run"+(Object.keys(c.runs).length===1?"":"s")+" getroffen</p>"+
      (c.roles.length?"<p><b>"+c.roles.map(esc).join("<br>")+"</b></p>":"")+
      (c.secrets.length?"<p>Vermutung, Geheimnis:</p><ul>"+c.secrets.map(function(s){return "<li>"+esc(s)+"</li>";}).join("")+"</ul>":"")+
      (c.signs.length?"<p class='meta'>Zeichen gesehen: "+c.signs.map(esc).join(", ")+"</p>":"")+"</section>";
  }).join("")+"</div></section>";
  var sg=Object.keys(m.signs);
  h+="<section class='card'><h2>Lexikon: Zeichen der Sekten</h2>"+(sg.length?"<ul>"+sg.map(function(k){return "<li><b>"+esc(k)+"</b>: "+esc(m.signs[k])+"</li>";}).join("")+"</ul>":"<p class='muted'>Noch kein Zeichen erkannt. Manche Leute tragen eins, wenn man sie zum ersten Mal anspricht.</p>")+"</section>";
  var pl=Object.keys(m.plots||{});
  h+="<section class='card'><h2>Lexikon: Hauptakten</h2>"+(pl.length?"<ul>"+pl.map(function(k){return "<li><b>"+esc(k)+"</b>: "+esc(m.plots[k])+"</li>";}).join("")+"</ul>":"<p class='muted'>Noch kein Finale erlebt. Jede Sekte hat ihren eigenen Plan.</p>")+"</section>";
  var ct=Object.keys(m.courts);
  h+="<section class='card'><h2>Lexikon: Gerichte</h2>"+(ct.length?"<ul>"+ct.map(function(k){return "<li><b>"+esc(k)+"</b>: "+esc(m.courts[k])+"</li>";}).join("")+"</ul>":"<p class='muted'>Noch vor keinem Gericht gestanden.</p>")+"</section>";
  h+="<section class='card'><h2>Pfade</h2><ul>"+data.paths.map(function(p){var o=m.unlocked.indexOf(p.id)>=0;return "<li><b>"+esc(p.name)+"</b> "+(o?"(offen)":"(gesperrt: "+esc(p.unlock)+")")+": "+esc(p.does)+"</li>";}).join("")+"</ul></section>";
  return h;
}
function loadMeta(data){var st=null;try{st=JSON.parse(localStorage.getItem(data.key)||"null");}catch(e){}return derive(st||{records:{}},data);}
`;

/** Start page script: fills the meta panel and the hidden fields of the start form. */
export function startScript(): string {
  return `<script>(function(){var data=${json(META_DATA)};${META_CLIENT}
var m=loadMeta(data);
var el=document.getElementById("meta-panel");if(el)el.innerHTML=panel(m,data);
var extra=m.unlocked.filter(function(id){return data.start.indexOf(id)<0;}).join(".");
document.querySelectorAll("input[name=offen]").forEach(function(i){i.value=extra;});document.querySelectorAll("input[name=rang]").forEach(function(i){i.value=String(Math.min(3,m.rank));});document.querySelectorAll("input[name=rivale]").forEach(function(i){i.value=m.rivalIndex===null?"":String(m.rivalIndex);});})();</script>`;
}

/** Akte page script: renders cards and lexicon. */
export function akteScript(): string {
  return `<script>(function(){var data=${json(META_DATA)};${META_CLIENT}
var el=document.getElementById("akte");if(el)el.innerHTML=akte(loadMeta(data),data);})();</script>`;
}
