const STATUS = { todo:"To do", in_progress:"In progress", client_review:"Client review", blocked:"Blocked", done:"Done" };
const PRIORITY = { urgent:0, high:1, normal:2, low:3 };
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month:"short", day:"numeric" });
const dayDiff = (a,b) => Math.round((new Date(b+"T12:00:00") - new Date(a+"T12:00:00")) / 86400000);
let dataset = { today:"2026-11-20", items:[] };
let people = [];
let clients = [];
let activeView = "overview";
let authMode = "login";
let metricFilter = "";
let currentPage = 1;
let pageSize = 50;
let previousFilterSignature = "";

function isOverdue(item) { return item.status !== "done" && item.due < dataset.today; }
function isActive(item) { return item.status !== "done"; }
function ownerNames(item) {
  return (item.owners || []).map((initials) => {
    const person = people.find((entry) => entry.initials === initials);
    return person ? person.name : initials;
  }).join(", ");
}
function nextAction(item) {
  if (item.status === "blocked") return "Unblock";
  if (item.status === "client_review") return "Follow up";
  if (item.status === "todo") return "Start";
  if (item.status === "in_progress") return "Finish";
  return "Complete";
}
function urgencyScore(item) {
  const priority = PRIORITY[item.priority] ?? 4;
  const overdue = isOverdue(item) ? -4 : 0;
  const blocked = item.status === "blocked" ? -2 : 0;
  const days = dayDiff(dataset.today, item.due);
  const proximity = days <= 0 ? -2 : days <= 2 ? -1 : 0;
  return priority * 10 + overdue + blocked + proximity;
}
function sortedAttention(items) {
  return items.filter(isActive).sort((a,b) => urgencyScore(a)-urgencyScore(b) || a.due.localeCompare(b.due));
}
function statusPill(status) { return '<span class="status-pill status-'+status+'"><i></i>'+escapeHtml(STATUS[status] || status)+'</span>'; }
function priorityPill(priority) { return '<span class="priority-pill priority-'+priority+'">'+escapeHtml(priority)+'</span>'; }
function renderMetrics() {
  const active = dataset.items.filter(isActive);
  const overdue = active.filter(isOverdue);
  const blocked = active.filter((item) => item.status === "blocked");
  const urgent = active.filter((item) => item.priority === "urgent");
  const done = dataset.items.filter((item) => item.status === "done");
  const attentionIds = new Set([...overdue, ...blocked, ...urgent].map((item) => item.id));
  $("#metric-attention").textContent = attentionIds.size;
  $("#metric-attention-detail").textContent = overdue.length+" overdue · "+blocked.length+" blocked · "+urgent.length+" urgent";
  $("#metric-urgent").textContent = urgent.length;
  $("#metric-overdue").textContent = overdue.length;
  $("#metric-done").textContent = done.length;
  $("#metric-done-detail").textContent = Math.round(done.length / (dataset.items.length || 1) * 100)+"% of all jobs";
}
function renderQueue() {
  const queue = sortedAttention(dataset.items).slice(0,6);
  $("#queue-count").textContent = queue.length+" OF "+dataset.items.filter(isActive).length+" ACTIVE";
  $("#priority-queue").innerHTML = queue.length ? queue.map((item,index) => {
    const days = dayDiff(dataset.today,item.due);
    const dueLabel = isOverdue(item) ? Math.abs(days)+"d overdue" : days===0 ? "Due today" : days===1 ? "Due tomorrow" : "Due "+formatDate(item.due);
    return '<article class="queue-item"><span class="queue-rank">0'+(index+1)+'</span><div class="queue-main"><div class="queue-title-line"><b>'+escapeHtml(item.title)+'</b>'+priorityPill(item.priority)+'</div><div class="queue-meta"><span>'+escapeHtml(item.client)+'</span><span>·</span><span>'+escapeHtml(item.id)+'</span><span>·</span><span>'+escapeHtml(ownerNames(item))+'</span></div></div><div class="queue-side">'+statusPill(item.status)+'<span class="queue-due '+(isOverdue(item)?"overdue":"")+'">'+dueLabel+'</span></div><span class="action-chip">'+nextAction(item)+' <i>↗</i></span></article>';
  }).join("") : '<div class="empty-inline"><span>✳</span><b>Nothing needs attention.</b><small>All active work is clear for now.</small></div>';
}
function renderUpcoming(target,limit=5) {
  const upcoming = dataset.items.filter((item) => isActive(item) && item.due >= dataset.today).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,limit);
  $(target).innerHTML = upcoming.length ? upcoming.map((item) => {
    const days=dayDiff(dataset.today,item.due);
    return '<div class="upcoming-item"><div class="upcoming-date"><b>'+formatDate(item.due).split(" ")[1]+'</b><small>'+formatDate(item.due).split(" ")[0].toUpperCase()+'</small></div><div class="upcoming-copy"><b>'+escapeHtml(item.title)+'</b><small>'+escapeHtml(item.client)+' · '+escapeHtml(ownerNames(item))+'</small></div><span class="upcoming-days">'+(days===0?"TODAY":days===1?"1 DAY":days+" DAYS")+'</span></div>';
  }).join("") : '<div class="empty-inline"><b>No upcoming deadlines.</b></div>';
}
function clientStats(name) {
  const items=dataset.items.filter((item)=>item.client===name);
  const done=items.filter((item)=>item.status==="done").length;
  return {items,done,remaining:items.length-done,percent:items.length?Math.round(done/items.length*100):0,overdue:items.filter(isOverdue).length,blocked:items.filter((item)=>item.status==="blocked").length};
}
function renderClients() {
  $("#client-links").innerHTML = clients.map((client)=>'<a class="nav-item client-nav-item" href="#all-work" data-client="'+escapeHtml(client.name)+'" title="'+escapeHtml(client.name)+'" aria-label="'+escapeHtml(client.name)+'"><span class="nav-label">'+escapeHtml(client.name)+'</span></a>').join("");
  $("#client-grid").innerHTML = clients.map((client,index)=>{
    const s=clientStats(client.name);
    return '<button class="client-card" data-client="'+escapeHtml(client.name)+'"><div class="client-card-top"><span class="client-index">0'+(index+1)+'</span><span class="client-open">↗</span></div><h3>'+escapeHtml(client.name)+'</h3><p>'+escapeHtml(client.brands.join(" · "))+'</p><div class="client-progress-label"><b>'+s.percent+'%</b><span>'+s.done+' / '+s.items.length+' completed</span></div><div class="progress-track"><span style="width:'+s.percent+'%"></span></div><div class="client-card-foot"><span>'+s.remaining+' remaining</span><span class="'+(s.overdue?"text-danger":"")+'">'+s.overdue+' overdue</span></div></button>';
  }).join("");
  $("#clients-detail").innerHTML = clients.map((client)=> {
    const s=clientStats(client.name);
    return '<article class="client-detail-row"><div><span class="client-detail-brand">'+escapeHtml(client.brands.join(" / "))+'</span><h3>'+escapeHtml(client.name)+'</h3><p>'+s.done+' completed · '+s.remaining+' remaining · '+s.overdue+' overdue · '+s.blocked+' blocked</p></div><div class="detail-progress"><b>'+s.percent+'%</b><div class="progress-track"><span style="width:'+s.percent+'%"></span></div></div><button class="button-secondary" data-client="'+escapeHtml(client.name)+'">View jobs ↗</button></article>';
  }).join("");
}
function typeStats() {
  const types=[...new Set(dataset.items.map((item)=>item.type))].sort();
  return types.map((type)=> {
    const items=dataset.items.filter((item)=>item.type===type);
    return {type,items:items.length,done:items.filter((item)=>item.status==="done").length,active:items.filter(isActive).length,urgent:items.filter((item)=>isActive(item)&&item.priority==="urgent").length};
  }).sort((a,b)=>b.items-a.items);
}
function renderTypes() {
  const types=typeStats();
  $("#type-list").innerHTML=types.slice(0,6).map((entry,index)=>'<button class="type-row" data-type="'+escapeHtml(entry.type)+'"><span class="type-number">0'+(index+1)+'</span><b>'+escapeHtml(entry.type)+'</b><span class="type-bar"><i style="width:'+(entry.items/(dataset.items.length||1)*100)+'%"></i></span><span class="type-total">'+entry.items+' jobs</span><span class="type-arrow">↗</span></button>').join("");
  $("#types-detail").innerHTML=types.map((entry)=>'<button class="discipline-card" data-type="'+escapeHtml(entry.type)+'"><span class="discipline-count">'+entry.items+'</span><h3>'+escapeHtml(entry.type)+'</h3><div class="discipline-meta"><span>'+entry.done+' done</span><span>'+entry.active+' active</span><span>'+entry.urgent+' urgent</span></div><div class="progress-track"><span style="width:'+(entry.done/(entry.items||1)*100)+'%"></span></div></button>').join("");
}
function renderTable() {
  const search = ($("#search-input")?.value || "").toLocaleLowerCase().trim();
  const client = $("#client-filter")?.value || "";
  const type = $("#type-filter")?.value || "";
  const status = $("#status-filter")?.value || "";
  const priority = $("#priority-filter")?.value || "";

  const filterSignature = JSON.stringify([search, client, type, status, priority, metricFilter]);
  if (filterSignature !== previousFilterSignature) { currentPage = 1; previousFilterSignature = filterSignature; }

  const filtered = dataset.items.filter((item) => {
    const haystack = [item.id, item.title, item.client, item.brand, item.type, ownerNames(item)]
      .join(" ").toLocaleLowerCase();
    const metricMatch = !metricFilter || (
      metricFilter === "attention" ? isActive(item) && (isOverdue(item) || item.status === "blocked" || item.priority === "urgent") :
      metricFilter === "urgent" ? isActive(item) && item.priority === "urgent" :
      metricFilter === "overdue" ? isOverdue(item) :
      metricFilter === "completed" ? item.status === "done" : true
    );

    return metricMatch &&
      (!search || haystack.includes(search)) &&
      (!client || item.client === client) &&
      (!type || item.type === type) &&
      (!status || item.status === status) &&
      (!priority || item.priority === priority);
  }).sort((a, b) => urgencyScore(a) - urgencyScore(b) || a.due.localeCompare(b.due));

  $("#results-count").textContent = filtered.length + " of " + dataset.items.length + " jobs";
  $("#results-count").dataset.total = String(filtered.length);
  const titles = {attention:"Needs attention", urgent:"Urgent jobs", overdue:"Overdue jobs", completed:"Completed jobs"};
  $("#all-work-title").textContent = client && !metricFilter ? client+" jobs" : (titles[metricFilter] || "All work");
  $("#all-work-subtitle").textContent = client && !metricFilter ? "Showing "+filtered.length+" jobs for "+client+"." :
    metricFilter === "attention" ? "Urgent, overdue and blocked jobs that need a decision." :
    metricFilter === "urgent" ? "Active jobs marked urgent, across all clients." :
    metricFilter === "overdue" ? "Active jobs past their due date." :
    metricFilter === "completed" ? "Jobs marked complete across all clients." :
    "Every job, with the context that matters.";
  $$(".client-nav-item").forEach((link) => link.classList.toggle("active", link.dataset.client === client));

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPage = Math.min(currentPage, pageCount);
  const startIndex = filtered.length ? (currentPage - 1) * pageSize : 0;
  const pageItems = filtered.slice(startIndex, startIndex + pageSize);
  $("#work-rows").innerHTML = pageItems.map((item) =>
    '<tr><td><span class="job-id">'+escapeHtml(item.id)+'</span><b class="job-title">'+escapeHtml(item.title)+'</b><small class="job-brand">'+escapeHtml(item.brand)+'</small></td><td>'+escapeHtml(item.client)+'</td><td>'+escapeHtml(item.type)+'</td><td>'+statusPill(item.status)+'</td><td>'+priorityPill(item.priority)+'</td><td><span class="owner-avatar">'+escapeHtml((item.owners||[]).join(""))+'</span><span class="owner-name">'+escapeHtml(ownerNames(item))+'</span></td><td class="'+(isOverdue(item)?"text-danger":"")+'">'+formatDate(item.due)+(isOverdue(item)?'<small class="overdue-label">OVERDUE</small>':"")+'</td><td><span class="row-arrow">↗</span></td></tr>'
  ).join("");

  $("#pagination-range").textContent = filtered.length ? "Showing " + (startIndex + 1) + "–" + Math.min(startIndex + pageSize, filtered.length) + " of " + filtered.length + " jobs" : "No jobs to show";
  $("#page-size").value = String(pageSize);
  const pagination = $("#pagination-controls");
  const pageWindowStart = Math.max(1, Math.min(currentPage - 2, pageCount - 4));
  const visiblePages = Array.from({length:Math.min(5,pageCount)},(_,index)=>pageWindowStart+index);
  const pageButton = (page) => '<button type="button" class="pagination-button pagination-number '+(page===currentPage?"active":"")+'" data-page="'+page+'" aria-label="Page '+page+'" '+(page===currentPage?'aria-current="page"':"")+' >'+page+'</button>';
  pagination.innerHTML = pageCount > 1 ? '<button type="button" class="pagination-button" data-page="prev" '+(currentPage===1?"disabled":"")+' aria-label="Previous page">← Previous</button><div class="pagination-pages">'+(pageWindowStart>1?pageButton(1)+'<span class="pagination-ellipsis">…</span>':"")+visiblePages.map(pageButton).join("")+(pageWindowStart+visiblePages.length-1<pageCount?'<span class="pagination-ellipsis">…</span>'+pageButton(pageCount):"")+'</div><button type="button" class="pagination-button" data-page="next" '+(currentPage===pageCount?"disabled":"")+' aria-label="Next page">Next →</button>' : "";
  pagination.classList.toggle("hidden", pageCount <= 1);
  $("#empty-state").classList.toggle("hidden", filtered.length !== 0);
  $(".table-wrap").classList.toggle("has-empty", filtered.length === 0);
}
function populateFilters() {
  const clientFilter = $("#client-filter");
  const typeFilter = $("#type-filter");
  if (!clientFilter || !typeFilter) return;

  clientFilter.replaceChildren(new Option("All clients", ""));
  clients.forEach((client) => clientFilter.add(new Option(client.name, client.name)));

  typeFilter.replaceChildren(new Option("All work types", ""));
  [...new Set(dataset.items.map((item) => item.type).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .forEach((type) => typeFilter.add(new Option(type, type)));

  $("#all-work-subtitle").textContent = dataset.items.length+" jobs across "+clients.length+" clients · sorted by what needs attention first";
}
function renderWeekly() {
  const active=dataset.items.filter(isActive);
  const counts=[
    ["Completed",dataset.items.filter((i)=>i.status==="done").length,"done"],
    ["Awaiting client review",active.filter((i)=>i.status==="client_review").length,"review"],
    ["In progress",active.filter((i)=>i.status==="in_progress").length,"progress"],
    ["Blocked",active.filter((i)=>i.status==="blocked").length,"blocked"],
    ["Overdue",active.filter(isOverdue).length,"overdue"]
  ];
  $("#weekly-recap").innerHTML=counts.map(([label,count,key])=>'<div class="recap-line"><span class="recap-dot '+key+'"></span><span>'+label+'</span><b>'+count+'</b></div>').join("");
  renderUpcoming("#weekly-outlook",10);
}
function renderAll() {
  renderMetrics(); renderQueue(); renderUpcoming("#upcoming-list",5); renderClients(); renderTypes(); populateFilters(); renderTable(); renderWeekly();
}
function navigate(view) {
  if(view!=="all-work") metricFilter="";
  activeView=view;
  const pages={overview:"#overview","all-work":"#all-work-page",clients:"#clients-page","work-types":"#work-types-page",weekly:"#weekly-page"};
  Object.values(pages).forEach((selector)=>$(selector).classList.add("hidden"));
  $(pages[view]||pages.overview).classList.remove("hidden");
  $$(".nav-item[data-view]").forEach((link)=>link.classList.toggle("active",link.dataset.view===view));
  if (view !== "all-work") $$(".client-nav-item").forEach((link)=>link.classList.remove("active"));
  $("#breadcrumb-current").textContent=({overview:"Overview","all-work":({attention:"Needs attention",urgent:"Urgent jobs",overdue:"Overdue jobs",completed:"Completed jobs"}[metricFilter]||"All work"),clients:"Clients","work-types":"Work types",weekly:"Weekly pulse"})[view]||"Overview";
  $("#sidebar").classList.remove("mobile-open");
  window.scrollTo({top:0,behavior:"smooth"});
}
function openMetricFilter(filter) { metricFilter=filter; navigate("all-work"); renderTable(); }
function openClient(name) { metricFilter=""; navigate("all-work"); $("#client-filter").value=name; renderTable(); }
function openType(name) { metricFilter=""; navigate("all-work"); $("#type-filter").value=name; renderTable(); }
function setTheme(theme) {
  document.documentElement.dataset.theme=theme;
  $("#theme-icon").textContent=theme==="dark"?"☾":"☼";
  try { localStorage.setItem("fieldnotes-theme-v2",theme); } catch {}
}
function setAuthMode(mode) {
  authMode=mode;
  $$(".auth-tab").forEach((tab)=>tab.classList.toggle("active",tab.dataset.auth===mode));
  $("#auth-title").innerHTML=mode==="login"?'Welcome back<span class="heading-period">.</span>':'Make space for good work<span class="heading-period">.</span>';
  $(".auth-copy").textContent=mode==="login"?"Sign in to your production workspace.":"Create your studio workspace account.";
  $("#auth-submit").innerHTML=(mode==="login"?"Continue to workspace":"Create preview account")+' <span>→</span>';
  $("#auth-feedback").textContent="";
}
async function main() {
  try {
    const [workResponse,peopleResponse]=await Promise.all([fetch("data/work-items.json"),fetch("data/people-and-clients.json")]);
    if(!workResponse.ok||!peopleResponse.ok) throw new Error("Could not load workspace data.");
    const work=await workResponse.json(); const directory=await peopleResponse.json();
    dataset=work; people=directory.people||[]; clients=directory.clients||[];
    const params=new URLSearchParams(location.search);
    if(params.get("state")==="empty") dataset={...work,items:[]};
    if(params.get("state")==="overloaded") dataset={...work,items:Array.from({length:5},(_,n)=>work.items.map((item)=>({...item,id:item.id+"-"+(n+1)}))).flat()};
    $("#today-label").textContent=new Date(dataset.today+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"}).toUpperCase();
    const isOverloaded=params.get("state")==="overloaded";
    $("#dataset-summary").textContent=dataset.items.length+" JOBS · "+clients.length+" CLIENTS · "+(isOverloaded?"5× OVERLOAD PREVIEW":"UPDATED FROM SOURCE DATA");
    renderAll();
  } catch(error) {
    console.error("Workspace initialisation failed:", error);
    const overview = $("#overview");
    if (overview) overview.insertAdjacentHTML("afterbegin", '<div class="load-error"><h2>Workspace could not finish rendering.</h2><p>The data may have loaded, but part of the interface failed to initialise. Refresh the page after checking the console.</p><code>'+escapeHtml(error.message)+'</code></div>');
  } finally {
    const bootScreen=$("#boot-screen");
    if(bootScreen){
      bootScreen.classList.add("is-leaving");
      window.setTimeout(()=>bootScreen.remove(),700);
    }
  }
  try { setTheme(localStorage.getItem("fieldnotes-theme-v2")||"light"); } catch { setTheme("light"); }
  $$(".nav-item[data-view]").forEach((element)=>element.addEventListener("click",(event)=>{event.preventDefault();navigate(element.dataset.view);}));
  $("#theme-toggle").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
  $("#mobile-menu").addEventListener("click",()=>$("#sidebar").classList.toggle("mobile-open"));
  $("#mobile-sidebar-close").addEventListener("click",()=>$("#sidebar").classList.remove("mobile-open"));
  $("#sidebar-toggle").addEventListener("click",()=>{document.body.classList.toggle("sidebar-collapsed");const collapsed=document.body.classList.contains("sidebar-collapsed");$("#sidebar-toggle").textContent="☰";$("#sidebar-toggle").setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");});
  $$("[data-metric-filter]").forEach((card)=>card.addEventListener("click",()=>openMetricFilter(card.dataset.metricFilter)));
  const filterBar = $(".filter-bar");
  if (filterBar) {
    filterBar.addEventListener("input", (event) => {
      if (event.target.matches("#search-input")) renderTable();
    });
    filterBar.addEventListener("change", (event) => {
      if (event.target.matches("select")) renderTable();
    });
  }

  function clearFilters(event) {
    event?.preventDefault();
    metricFilter = "";
    ["search-input", "client-filter", "type-filter", "status-filter", "priority-filter"].forEach((id) => {
      const control = $("#"+id);
      if (control) control.value = "";
    });
    renderTable();
    $("#breadcrumb-current").textContent = "All work";
  }
  $("#page-size").addEventListener("change", (event) => { pageSize = Number(event.target.value) || 50; currentPage = 1; renderTable(); });
  $("#pagination-controls").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button || button.disabled) return;
    const pageCount = Math.max(1, Math.ceil(Number($("#results-count").dataset.total || 0) / pageSize));
    const requested = button.dataset.page === "prev" ? currentPage - 1 : button.dataset.page === "next" ? currentPage + 1 : Number(button.dataset.page);
    currentPage = Math.max(1, Math.min(pageCount, requested));
    renderTable();
  });
  $("#clear-filters").addEventListener("click", clearFilters);
  $("#empty-reset").addEventListener("click", clearFilters);
  document.addEventListener("click",(event)=>{
    const target = event.target instanceof Element ? event.target : null;
    const clientButton = target?.closest("[data-client]");
    const typeButton = target?.closest("[data-type]");
    if(clientButton){ event.preventDefault(); openClient(clientButton.dataset.client); }
    if(typeButton){ event.preventDefault(); openType(typeButton.dataset.type); }
  });
  $("#open-auth").addEventListener("click",()=>$("#auth-overlay").classList.remove("hidden"));
  $("#profile-button").addEventListener("click",()=>$("#auth-overlay").classList.remove("hidden"));
  $("#close-auth").addEventListener("click",()=>$("#auth-overlay").classList.add("hidden"));
  $("#auth-overlay").addEventListener("click",(event)=>{if(event.target.id==="auth-overlay")$("#auth-overlay").classList.add("hidden");});
  $$(".auth-tab").forEach((tab)=>tab.addEventListener("click",()=>setAuthMode(tab.dataset.auth)));
  $("#auth-form").addEventListener("submit",(event)=>{event.preventDefault();$("#auth-feedback").textContent="This is a visual prototype. Connect an authentication service to enable real accounts.";});
}
main();