let token="";
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
let idleTimeoutId = null;
let lastUserActivity = Date.now();
function clearIdleLogout(){if(idleTimeoutId!==null){clearTimeout(idleTimeoutId);idleTimeoutId=null}}
function scheduleIdleLogout(){
 clearIdleLogout();
 if(!window.firebaseAuthCurrentUser||$("#system")?.style.display==="none")return;
 const remaining=IDLE_TIMEOUT_MS-(Date.now()-lastUserActivity);
 if(remaining<=0){logout("ออกจากระบบอัตโนมัติ เนื่องจากไม่มีการใช้งานเกิน 15 นาที");return}
 idleTimeoutId=setTimeout(()=>scheduleIdleLogout(),remaining);
}
function recordUserActivity(){
 if(!window.firebaseAuthCurrentUser||$("#system")?.style.display==="none")return;
 lastUserActivity=Date.now();
 scheduleIdleLogout();
}
["pointerdown","keydown","touchstart","scroll","click","input"].forEach(type=>window.addEventListener(type,recordUserActivity,{passive:true}));
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&window.firebaseAuthCurrentUser)scheduleIdleLogout()});
const API_BASE_URL = window.DORM_API_BASE_URL || "";
const apiUrl = u => API_BASE_URL.replace(/\/$/, "") + u;
const $=s=>document.querySelector(s);
const money=n=>Number(n||0).toLocaleString("th-TH",{minimumFractionDigits:2});
const roomCollator=new Intl.Collator("th",{numeric:true,sensitivity:"base"});
const sortRooms=items=>(Array.isArray(items)?items:[]).slice().sort((a,b)=>roomCollator.compare(String(a.room_no||""),String(b.room_no||"")));
const sortTenantsByRoom=items=>(Array.isArray(items)?items:[]).slice().sort((a,b)=>{const ar=String(a.room_no||""),br=String(b.room_no||"");if(!ar&&!br)return roomCollator.compare(String(a.name||""),String(b.name||""));if(!ar)return 1;if(!br)return -1;return roomCollator.compare(ar,br)||roomCollator.compare(String(a.name||""),String(b.name||""));});
async function login(e){
 e.preventDefault();
 const error=$("#loginError");error.textContent="";
 try {
  if(typeof window.firebaseAuthLogin!=="function") throw new Error("Firebase Authentication ยังโหลดไม่เสร็จ กรุณารีเฟรชหน้าเว็บ");
  await window.firebaseAuthLogin($("#email").value.trim(),$("#password").value);
  token=await window.firebaseAuthToken();
  lastUserActivity=Date.now();$("#password").value="";$("#login").style.display="none";$("#system").style.display="block";scheduleIdleLogout();await show("dashboard");
 } catch(err) { error.textContent=err?.code==="auth/invalid-credential"||err?.code==="auth/wrong-password"||err?.code==="auth/user-not-found"?"อีเมลหรือรหัสผ่านไม่ถูกต้อง":(err?.message||"เข้าสู่ระบบไม่สำเร็จ"); }
}
function logout(reason=""){clearIdleLogout();if(window.firebaseAuthLogout)window.firebaseAuthLogout();token="";$("#system").style.display="none";$("#login").style.display="block";$("#password").value="";$("#loginError").textContent=reason;}
function applyTheme(){const dark=localStorage.getItem("dorm_theme")==="dark";document.body.classList.toggle("dark",dark);const b=$("#themeToggle");if(b)b.textContent=dark?"☀️":"🌙"}
function toggleTheme(){const dark=!document.body.classList.contains("dark");localStorage.setItem("dorm_theme",dark?"dark":"light");applyTheme()}
applyTheme()
async function get(u){
 token=await window.firebaseAuthToken();
 const r=await fetch(apiUrl(u),{headers:{Authorization:"Bearer "+token}});
 if(r.status===401){logout();return {}}
 return r.json();
}
async function send(u,method,data){
 token=await window.firebaseAuthToken();
 const r=await fetch(apiUrl(u),{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(data)});
 if(r.status===401){logout();return {}}
 return r.json();
}
async function show(page){
 const activeItem=document.querySelector("#system .sidebar .nav-item[data-page=\""+page+"\"]");
 if(!activeItem)return;
 document.querySelectorAll("#system .sidebar .nav-item[data-page]").forEach(item=>{const active=item===activeItem;item.classList.toggle("active",active);if(active)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current")});
 if(page==="dashboard")return dashboard();if(page==="rooms")return rooms();if(page==="tenants")return tenants();if(page==="bills")return bills();if(page==="meters")return meters();if(page==="settings")return settings();
}
async function dashboard(){
 const d=await get("/api/dashboard");
 const rooms=sortRooms(d.rooms);const bills=Array.isArray(d.bills)?d.bills:[];
 const roomCards=rooms.map(r=>{const s=r.status||"ว่าง";const cls=s==="ว่าง"?"room-free":s==="ติดจอง"?"room-booked":"room-occupied";return "<div class='room-status-card "+cls+"'><div class='room-status-top'><strong>▣ "+esc(r.room_no||("R"+r.id))+"</strong><span class='room-status-pill'>"+esc(s)+"</span></div>"+(s==="ไม่ว่าง"&&r.name?"<small>"+esc(r.name)+"</small>":s==="ติดจอง"?"<small>รอเข้าพัก</small>":"<small>พร้อมเข้าอยู่</small>")+"</div>"}).join("");
 $("#app").innerHTML="<h2>ภาพรวม</h2><div class='cards dashboard-cards'>"+
 "<div class='card'>ห้องทั้งหมด<div class='num'>"+rooms.length+"</div><small>R1 – R"+rooms.length+"</small></div>"+
 "<div class='card'>ห้องที่มีผู้เช่า<div class='num'>"+d.occupied+"</div></div>"+
 "<div class='card'>จำนวนผู้เช่า<div class='num'>"+d.tenantCount+"</div></div>"+
 "<div class='card'>ยอดค้างชำระ<div class='num'>"+money(d.unpaid)+" ฿</div></div></div>"+
 "<div class='panel dashboard-income'><div><h3>รายรับเดือนนี้</h3><div class='num'>"+money(d.paid)+" ฿</div></div></div>"+
 "<div class='dashboard-bottom'><section class='panel recent-bills-panel'><div class='dashboard-panel-head'><h3>▤ บิลล่าสุด</h3><button class='dashboard-link' onclick=\"show('bills')\">ดูทั้งหมด →</button></div>"+
 (bills.length?"<table class='recent-bills-table'><tr><th>เดือน</th><th>ห้อง</th><th>ผู้เช่า</th><th>ยอด</th><th>สถานะ</th></tr>"+bills.slice(0,5).map(b=>"<tr><td>"+esc(b.bill_month)+"</td><td><span class='room-tag'>"+esc(b.room_no||"-")+"</span></td><td>"+esc(b.name||"-")+"</td><td>"+money(b.total)+"</td><td>"+billStatus(b.status)+"</td></tr>").join("")+"</table>":"<p class='muted'>ยังไม่มีบิล</p>")+"</section>"+
 "<section class='panel room-status-panel'><div class='dashboard-panel-head'><h3>▣ สถานะห้องพัก</h3><button class='dashboard-link' onclick=\"show('rooms')\">ดูทั้งหมด →</button></div><div class='room-status-grid'>"+(roomCards||"<p class='muted'>ยังไม่มีข้อมูลห้องพัก</p>")+"</div></section></div>";
}
function billTable(a){if(!a||!a.length)return "ยังไม่มีบิล";return "<table><tr><th>เดือน</th><th>ห้อง</th><th>ผู้เช่า</th><th>ยอด</th><th>สถานะ</th></tr>"+a.map(b=>"<tr><td>"+esc(b.bill_month)+"</td><td>"+esc(b.room_no||"-")+"</td><td>"+esc(b.name||"")+"</td><td>"+money(b.total)+"</td><td>"+billStatus(b.status)+"</td></tr>").join("")+"</table>"}
async function rooms(){
 const r=sortRooms(await get("/api/rooms"));
 $("#app").innerHTML="<h2>ห้องพัก</h2><p class='muted'>จัดเรียงห้องพักเป็น 2 แถว แถวละ 4 ห้อง</p><div class='grid room-grid'>"+r.map(x=>"<div class='card room-card'><div class='room-card-head'><h2>ห้อง "+esc(x.room_no)+"</h2><span class='room-status-pill "+(x.status==="ว่าง"?"room-free-pill":x.status==="ติดจอง"?"room-booked-pill":"room-occupied-pill")+"'>"+esc(x.status)+"</span></div><p>ค่าเช่า: <b>"+money(x.rent)+"</b> บาท/เดือน</p><p>ผู้เช่า: "+esc(x.name||"-")+"</p><button onclick='editRoom("+x.id+")'>แก้ไขห้อง</button></div>").join("")+"</div>"
}
async function editRoom(id){
 const r=await get("/api/rooms");const x=r.find(a=>a.id===id);if(!x)return;
 const old=document.getElementById("roomModal");if(old)old.remove();
 const modal=document.createElement("div");modal.id="roomModal";modal.className="modal-backdrop";
 modal.innerHTML="<div class='modal'><div class='modal-head'><h3>แก้ไขห้อง "+esc(x.room_no)+"</h3><button class='modal-close' onclick='closeRoomModal()'>×</button></div><form onsubmit='saveRoom(event,"+id+")'><label>สถานะ<select name='status'><option "+(x.status==="ว่าง"?"selected":"")+">ว่าง</option><option "+(x.status==="ติดจอง"?"selected":"")+">ติดจอง</option><option "+(x.status==="ไม่ว่าง"?"selected":"")+">ไม่ว่าง</option></select></label><label>ค่าเช่าต่อเดือน<input name='rent' type='number' value='"+(x.rent||0)+"' required></label><label>หมายเหตุ<textarea name='note'>"+esc(x.note||"")+"</textarea></label><div class='modal-actions'><button type='button' class='secondary' onclick='closeRoomModal()'>ยกเลิก</button><button type='submit'>บันทึกการแก้ไข</button></div></form></div>";
 document.body.appendChild(modal);
}
function closeRoomModal(){const m=document.getElementById("roomModal");if(m)m.remove()}
async function saveRoom(e,id){
 e.preventDefault();const f=new FormData(e.target);const d=Object.fromEntries(f.entries());d.rent=Number(d.rent||0);
 const r=await send("/api/rooms/"+id,"PUT",d);if(!r.ok){alert(r.error||"บันทึกไม่สำเร็จ");return}closeRoomModal();await rooms();
}
async function tenants(){
 const [tenantData,roomData]=await Promise.all([get("/api/tenants"),get("/api/rooms")]);const t=sortTenantsByRoom(tenantData),r=sortRooms(roomData);
 $("#app").innerHTML="<h2>ผู้เช่า</h2><div class='panel'><h3>เพิ่มผู้เช่า</h3><form onsubmit='addTenant(event)'><div class='grid'><label>ชื่อผู้เช่า<input name='name' required></label><label>โทรศัพท์<input name='phone'></label><label>LINE User ID<input name='line_user_id' placeholder='ถ้ามี'></label><label>เลขบัตรประชาชน<input name='id_card'></label><label>วันที่เข้าพัก<input type='date' name='move_in'></label><label>เงินประกัน<input type='number' name='deposit' value='0'></label><label>ค่าเช่ารายเดือน<input name='rent' id='tenantRent' type='number' min='0' step='0.01' value='2800' required></label><label>รูปแบบค่าน้ำ<select name='water_billing_type'><option value='metered'>คิดตามหน่วย</option><option value='flat'>เหมาจ่าย 100 บาท/เดือน</option></select></label><label>ห้อง<select name='room_id' onchange='fillTenantRentFromRoom(this)'><option value=''>ไม่ระบุ</option>"+r.filter(x=>x.status==="ว่าง").map(x=>"<option value='"+x.id+"' data-rent='"+Number(x.rent||0)+"'>ห้อง "+x.room_no+"</option>").join("")+"</select></label><label>หมายเหตุ<input name='note'></label></div><button>บันทึกผู้เช่า</button></form></div><div class='panel'><table><tr><th>ห้อง</th><th>ชื่อ</th><th>โทร</th><th>LINE</th><th>เลขบัตร</th><th>เข้าพัก</th><th>เงินประกัน</th><th>ค่าเช่า/เดือน</th><th>รูปแบบค่าน้ำ</th><th>หมายเหตุ</th><th>จัดการ</th></tr>"+t.map(x=>"<tr><td>"+(x.room_no||"-")+"</td><td>"+esc(x.name)+"</td><td>"+esc(x.phone||"-")+"</td><td>"+(x.line_user_id?esc(x.line_user_id):"-")+"</td><td>"+esc(x.id_card||"-")+"</td><td>"+esc(x.move_in||"-")+"</td><td>"+money(x.deposit)+"</td><td>"+money(x.rent)+"</td><td>"+(x.water_billing_type==="flat"?"เหมาจ่าย 100 บาท/เดือน":"คิดตามหน่วย")+"</td><td>"+esc(x.note||"-")+"</td><td><button onclick='editTenant("+x.id+")'>แก้ไข</button> <button onclick='delTenant("+x.id+")'>ลบ</button></td></tr>").join("")+"</table></div>"
}
async function addTenant(e){e.preventDefault();const f=new FormData(e.target);const d=Object.fromEntries(f.entries());d.room_id=d.room_id?Number(d.room_id):null;d.deposit=Number(d.deposit||0);d.rent=Number(d.rent||0);const r=await send("/api/tenants","POST",d);if(!r.id){alert(r.error||"บันทึกผู้เช่าไม่สำเร็จ");return}alert("บันทึกผู้เช่าแล้ว");await tenants()}
async function editTenant(id){
 const [tenantData,roomData]=await Promise.all([get("/api/tenants"),get("/api/rooms")]);const t=tenantData,r=sortRooms(roomData);
 const x=t.find(a=>a.id===id);if(!x)return;
 const roomOptions=r.filter(a=>a.status==="ว่าง"||a.id===x.room_id).map(a=>"<option value='"+a.id+"' "+(a.id===x.room_id?"selected":"")+">ห้อง "+a.room_no+"</option>").join("");
 const old=document.getElementById("tenantModal");if(old)old.remove();
 const modal=document.createElement("div");modal.id="tenantModal";modal.className="modal-backdrop";
 modal.innerHTML="<div class='modal'><div class='modal-head'><h3>แก้ไขข้อมูลผู้เช่า</h3><button class='modal-close' onclick='closeTenantModal()'>×</button></div><form onsubmit='saveTenant(event,"+id+")'><label>ชื่อผู้เช่า<input name='name' value='"+esc(x.name)+"' required></label><label>โทรศัพท์<input name='phone' value='"+esc(x.phone||"")+"'></label><label>LINE User ID<input name='line_user_id' value='"+esc(x.line_user_id||"")+"'></label><label>เลขบัตรประชาชน<input name='id_card' value='"+esc(x.id_card||"")+"'></label><label>วันที่เข้าพัก<input type='date' name='move_in' value='"+(x.move_in||"")+"'></label><label>เงินประกัน<input type='number' name='deposit' value='"+(x.deposit||0)+"'></label><label>ค่าเช่ารายเดือน<input type='number' name='rent' min='0' step='0.01' value='"+Number(x.rent||0)+"' required></label><label>รูปแบบค่าน้ำ<select name='water_billing_type'><option value='metered' "+(x.water_billing_type!=="flat"?"selected":"")+">คิดตามหน่วย</option><option value='flat' "+(x.water_billing_type==="flat"?"selected":"")+">เหมาจ่าย 100 บาท/เดือน</option></select></label><label>ห้อง<select name='room_id'><option value=''>ไม่ระบุ</option>"+roomOptions+"</select></label><label>หมายเหตุ<textarea name='note'>"+esc(x.note||"")+"</textarea></label><div class='modal-actions'><button type='button' class='secondary' onclick='closeTenantModal()'>ยกเลิก</button><button type='submit'>บันทึกการแก้ไข</button></div></form></div>";
 document.body.appendChild(modal);
}
function esc(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}
function fillTenantRentFromRoom(select){const input=document.getElementById("tenantRent"),rent=Number(select?.selectedOptions?.[0]?.dataset.rent||0);if(input&&rent>0)input.value=rent}
function closeTenantModal(){const m=document.getElementById("tenantModal");if(m)m.remove()}
async function saveTenant(e,id){
 e.preventDefault();const f=new FormData(e.target);const d=Object.fromEntries(f.entries());d.room_id=d.room_id?Number(d.room_id):null;d.deposit=Number(d.deposit||0);d.rent=Number(d.rent||0);
 const r=await send("/api/tenants/"+id,"PUT",d);if(!r.ok){alert(r.error||"บันทึกไม่สำเร็จ");return}closeTenantModal();await tenants();
}
async function delTenant(id){if(!confirm("ลบผู้เช่ารายนี้?"))return;await send("/api/tenants/"+id,"DELETE",{});tenants()}
function billStatus(s){return s==="ชำระแล้ว"?'<span class="bill-status paid">ชำระแล้ว</span>':'<span class="bill-status unpaid">ค้างชำระ</span>'}
async function meters(){
 const [meterData,roomData,tenantData,settingsData]=await Promise.all([get("/api/meter-readings"),get("/api/rooms"),get("/api/tenants"),get("/api/settings")]);
 const r=sortRooms(roomData),m=meterData.slice().sort((a,b)=>String(b.reading_month||"").localeCompare(String(a.reading_month||""))||roomCollator.compare(String(a.room_no||""),String(b.room_no||"")));
 const tenants=Array.isArray(tenantData)?tenantData:[],settings=Array.isArray(settingsData)?settingsData:[];
 const setting=k=>settings.find(x=>x.key===k)?.value??"",current=new Date().toISOString().slice(0,7);
 const electricityRate=setting("meter_electricity_rate"),waterRate=setting("meter_water_rate");
 const options=r.map(x=>{const t=tenants.find(v=>Number(v.room_id)===Number(x.id));return "<option value='"+x.id+"' data-water-mode='"+(t?.water_billing_type==="flat"?"flat":"metered")+"'>ห้อง "+esc(x.room_no)+"</option>"}).join("");
 $("#app").innerHTML="<h2>บันทึกหน่วยน้ำ-ไฟ</h2><div class='panel'><h3>บันทึกเลขมิเตอร์ประจำเดือน</h3><p class='muted'>ระบบดึงรูปแบบค่าน้ำจากข้อมูลผู้เช่า และจำราคาต่อหน่วยที่ตั้งไว้ให้อัตโนมัติ</p><form id='meterForm' onsubmit='saveMeter(event)'><input type='hidden' name='edit_id' value=''><div class='grid meter-grid'><label>ห้อง<select name='room_id' required onchange='toggleMeterWaterMode()'>"+options+"</select></label><label>รอบเดือน<input name='reading_month' type='month' value='"+current+"' required></label></div><p id='meterWaterModeHint' class='muted'></p><button type='button' class='secondary' onclick='pullPreviousMeter()'>ดึงเลขครั้งก่อนจากเดือนล่าสุด</button><p id='previousMeterHint' class='muted'>กดปุ่มเพื่อดึงเลขครั้งก่อนจากรอบล่าสุด หรือกรอกเองได้</p><div class='meter-section'><h3>⚡ ค่าไฟ</h3><div class='grid'><label>เลขครั้งก่อน<input name='electricity_prev' type='number' step='0.01' min='0' value='0'></label><label>เลขปัจจุบัน<input name='electricity_current' type='number' step='0.01' min='0' value='0'></label><label>ราคา/หน่วย (บาท)<input name='electricity_rate' type='number' step='0.01' min='0' value='"+esc(electricityRate)+"' required></label></div></div><div class='meter-section'><h3>💧 ค่าน้ำ</h3><div class='grid' id='meterWaterFields'><label>เลขครั้งก่อน<input name='water_prev' type='number' step='0.01' min='0' value='0'></label><label>เลขปัจจุบัน<input name='water_current' type='number' step='0.01' min='0' value='0'></label><label>ราคา/หน่วย (บาท)<input name='water_rate' type='number' step='0.01' min='0' value='"+esc(waterRate)+"' required></label></div><p id='meterFlatWaterNote' hidden>ห้องนี้เหมาจ่ายค่าน้ำ 100 บาท/เดือน ระบบจะไม่คิดค่าน้ำตามมิเตอร์</p></div><div class='meter-section'><h3>ตั้งราคามาตรฐาน</h3><p class='muted'>บันทึกราคาน้ำและค่าไฟไว้ใช้เป็นค่าเริ่มต้นในเดือนถัดไป</p><button type='button' class='secondary' onclick='saveMeterRates()'>บันทึกราคาน้ำ-ไฟที่ตั้งไว้</button></div><label>หมายเหตุ<input name='note'></label><button id='meterSaveBtn'>บันทึกและคำนวณ</button> <button type='button' class='secondary' id='meterCancelBtn' onclick='cancelMeterEdit()' hidden>ยกเลิกแก้ไข</button></form></div><div class='panel'><h3>ประวัติหน่วยน้ำ-ไฟ</h3><table><tr><th>เดือน</th><th>ห้อง</th><th>ใช้ไฟ</th><th>ค่าไฟ</th><th>ใช้น้ำ</th><th>ค่าน้ำ</th><th>รวม</th><th>จัดการ</th></tr>"+m.map(x=>{const eu=Math.max(0,Number(x.electricity_current)-Number(x.electricity_prev)),flat=x.water_billing_type==="flat",wu=flat?0:Math.max(0,Number(x.water_current)-Number(x.water_prev)),ec=eu*Number(x.electricity_rate||0),wc=flat?100:wu*Number(x.water_rate||0);return "<tr><td>"+esc(x.reading_month)+"</td><td>"+esc(x.room_no)+"</td><td>"+eu.toLocaleString("th-TH")+" หน่วย</td><td>"+money(ec)+" ฿ <small>("+x.electricity_rate+" ฿/หน่วย)</small></td><td>"+(flat?"เหมาจ่าย":wu.toLocaleString("th-TH")+" หน่วย")+"</td><td>"+(flat?money(100)+" ฿ (เหมาจ่าย)":money(wc)+" ฿ <small>("+x.water_rate+" ฿/หน่วย)</small>")+"</td><td><b>"+money(ec+wc)+" ฿</b></td><td><button onclick='editMeter("+x.id+")'>แก้ไข</button> <button onclick='deleteMeter("+x.id+")'>ลบ</button></td></tr>"}).join("")+"</table></div>";
 toggleMeterWaterMode();
}
function toggleMeterWaterMode(){const f=document.getElementById("meterForm");if(!f)return;const flat=(f.elements.room_id.selectedOptions[0]?.dataset.waterMode||"metered")==="flat",fields=document.getElementById("meterWaterFields"),note=document.getElementById("meterFlatWaterNote"),hint=document.getElementById("meterWaterModeHint");if(fields){fields.hidden=flat;fields.querySelectorAll("input").forEach(x=>{x.disabled=flat;x.required=!flat})}if(note)note.hidden=!flat;if(hint){hint.textContent=flat?"รูปแบบค่าน้ำ: เหมาจ่าย 100 บาท/เดือน (อ้างอิงข้อมูลผู้เช่า)":"รูปแบบค่าน้ำ: คิดตามหน่วย (อ้างอิงข้อมูลผู้เช่า)";hint.style.color=flat?"#187a48":""}}
async function saveMeterRates(){const f=document.getElementById("meterForm");if(!f)return;const r=await send("/api/settings","POST",{meter_electricity_rate:Number(f.elements.electricity_rate.value||0),meter_water_rate:Number(f.elements.water_rate.value||0)});if(!r.ok){alert(r.error||"บันทึกราคาไม่สำเร็จ");return}alert("บันทึกราคามาตรฐานแล้ว เดือนถัดไปจะดึงราคานี้ให้อัตโนมัติ")}
async function pullPreviousMeter(){const f=document.getElementById("meterForm");if(!f)return;const roomId=Number(f.elements.room_id.value),monthValue=f.elements.reading_month.value;const all=await get("/api/meter-readings");const previous=all.filter(x=>Number(x.room_id)===roomId&&String(x.reading_month)<monthValue).sort((a,b)=>String(b.reading_month).localeCompare(String(a.reading_month)))[0];const hint=document.getElementById("previousMeterHint");if(!previous){hint.textContent="ยังไม่มีข้อมูลมิเตอร์ของห้องนี้ในเดือนก่อนหน้า กรุณากรอกเลขครั้งก่อนเองค่ะ";hint.style.color="#b7791f";return}f.elements.electricity_prev.value=previous.electricity_current;if(f.elements.room_id.selectedOptions[0]?.dataset.waterMode!=="flat")f.elements.water_prev.value=previous.water_current;if(previous.electricity_rate!==undefined)f.elements.electricity_rate.value=previous.electricity_rate;if(previous.water_rate!==undefined)f.elements.water_rate.value=previous.water_rate;hint.textContent="ดึงเลขครั้งก่อนจากรอบ "+previous.reading_month+" แล้วค่ะ (ไฟ "+previous.electricity_current+" · น้ำ "+previous.water_current+") แก้ไขตัวเลขเองได้ก่อนบันทึก";hint.style.color="#187a48";}
async function editMeter(id){const m=await get("/api/meter-readings"),x=m.find(v=>String(v.id)===String(id));if(!x){alert("ไม่พบบันทึกมิเตอร์นี้");return}const old=document.getElementById("meterEditModal");if(old)old.remove();const modal=document.createElement("div");modal.id="meterEditModal";modal.className="modal-backdrop";modal.innerHTML="<div class='modal'><div class='modal-head'><h3>แก้ไขมิเตอร์ ห้อง "+esc(x.room_no||x.room_id)+"</h3><button type='button' class='modal-close' onclick='closeMeterModal()'>×</button></div><form onsubmit='saveMeterEdit(event,"+x.id+")'><div class='grid meter-grid'><label>ห้อง<select name='room_id' required>"+sortRooms(await get("/api/rooms")).map(r=>"<option value='"+r.id+"' "+(Number(r.id)===Number(x.room_id)?"selected":"")+" data-water-mode='"+(x.water_billing_type==="flat"?"flat":"metered")+"'>ห้อง "+esc(r.room_no)+"</option>").join("")+"</select></label><label>รอบเดือน<input name='reading_month' type='month' value='"+esc(x.reading_month)+"' required></label></div><div class='meter-section'><h3>⚡ ค่าไฟ</h3><div class='grid'><label>เลขครั้งก่อน<input name='electricity_prev' type='number' min='0' step='0.01' value='"+x.electricity_prev+"' required></label><label>เลขปัจจุบัน<input name='electricity_current' type='number' min='0' step='0.01' value='"+x.electricity_current+"' required></label><label>ราคา/หน่วย (บาท)<input name='electricity_rate' type='number' min='0' step='0.01' value='"+x.electricity_rate+"' required></label></div></div><div class='meter-section'><h3>💧 ค่าน้ำ</h3><div class='grid'><label>เลขครั้งก่อน<input name='water_prev' type='number' min='0' step='0.01' value='"+x.water_prev+"' required></label><label>เลขปัจจุบัน<input name='water_current' type='number' min='0' step='0.01' value='"+x.water_current+"' required></label><label>ราคา/หน่วย (บาท)<input name='water_rate' type='number' min='0' step='0.01' value='"+x.water_rate+"' required></label></div></div><label>หมายเหตุ<textarea name='note'>"+esc(x.note||"")+"</textarea></label><div class='modal-actions'><button type='button' class='secondary' onclick='closeMeterModal()'>ยกเลิก</button><button type='submit'>บันทึกการแก้ไข</button></div></form></div>";document.body.appendChild(modal)}
function closeMeterModal(){const m=document.getElementById("meterEditModal");if(m)m.remove()}
async function saveMeterEdit(e,id){e.preventDefault();const form=e.target,f=new FormData(form),d=Object.fromEntries(f.entries());d.room_id=Number(d.room_id);d.water_billing_type=form.elements.room_id.selectedOptions[0]?.dataset.waterMode||"metered";if(d.water_billing_type==="flat"){d.water_prev=0;d.water_current=0;d.water_rate=0}["electricity_prev","electricity_current","water_prev","water_current","electricity_rate","water_rate"].forEach(k=>d[k]=Number(d[k]||0));if(d.electricity_current<d.electricity_prev||d.water_current<d.water_prev){alert("เลขปัจจุบันต้องไม่น้อยกว่าเลขครั้งก่อน");return}const r=await send("/api/meter-readings/"+id,"PUT",d);if(!r.ok){alert(r.error||"บันทึกการแก้ไขไม่สำเร็จ");return}closeMeterModal();await meters();alert("บันทึกการแก้ไขมิเตอร์แล้ว")}
function cancelMeterEdit(){const f=document.getElementById("meterForm");if(!f)return;f.reset();f.elements.edit_id.value="";document.getElementById("meterSaveBtn").textContent="บันทึกและคำนวณ";document.getElementById("meterCancelBtn").hidden=true}
async function saveMeter(e){e.preventDefault();const form=e.target,f=new FormData(form);const d=Object.fromEntries(f.entries());const editId=d.edit_id;delete d.edit_id;d.room_id=Number(d.room_id);d.water_billing_type=form.elements.room_id.selectedOptions[0]?.dataset.waterMode||"metered";if(d.water_billing_type==="flat"){d.water_prev=0;d.water_current=0;d.water_rate=0}["electricity_prev","electricity_current","water_prev","water_current","electricity_rate","water_rate"].forEach(k=>d[k]=Number(d[k]||0));if(d.electricity_current<d.electricity_prev||d.water_current<d.water_prev){alert("เลขปัจจุบันต้องไม่น้อยกว่าเลขครั้งก่อน");return}const r=editId?await send("/api/meter-readings/"+editId,"PUT",d):await send("/api/meter-readings","POST",d);if(!r.ok){alert(r.error||"บันทึกไม่สำเร็จ");return}await meters()}
async function deleteMeter(id){if(!confirm("ลบบันทึกหน่วยนี้ใช่ไหม?"))return;await send("/api/meter-readings/"+id,"DELETE",{});await meters()}


async function bills(){
 const [b,tenantData,m]=await Promise.all([get("/api/bills"),get("/api/tenants"),get("/api/meter-readings")]);const t=sortTenantsByRoom(tenantData);
 window.billHistoryData=b;
 const exportMonth=new Date().toISOString().slice(0,7);
 $("#app").innerHTML="<h2>บิลและการชำระเงิน</h2><div class='panel'><h3>ส่งออกประวัติการจ่ายเงินเป็น Excel</h3><label>เลือกเดือน<input id='exportMonth' type='month' value='"+exportMonth+"'></label> <button onclick='exportPayments()'>ดาวน์โหลด Excel</button></div><div class='panel'><h3>สร้างบิล</h3><form onsubmit='addBill(event)'><div class='grid'><label>ผู้เช่า<select id='billTenant' name='tenant_id' required onchange='resetBillWaterMode();fillBillUtilities()'>"+t.map(x=>"<option value='"+x.id+"' data-room-id='"+(x.room_id||"")+"' data-rent='"+Number(x.rent||0)+"'>ห้อง "+(x.room_no||"-")+" - "+esc(x.name)+"</option>").join("")+"</select></label><label>เดือน<input id='billMonth' type='month' name='bill_month' value='"+new Date().toISOString().slice(0,7)+"' onchange='fillBillUtilities()' required></label><label>ค่าเช่า<input id='billRent' name='rent' type='number' min='0' step='0.01' value='0' required readonly></label><label>ค่าไฟ<input id='billElectricity' name='electricity' type='number' min='0' step='0.01' value='0' required></label><label>รูปแบบค่าน้ำ<input id='billWaterMode' name='water_billing_type' type='hidden' value='metered'><input id='billWaterModeLabel' type='text' value='ดึงจากข้อมูลผู้เช่าอัตโนมัติ' readonly></label><label>ค่าน้ำ<input id='billWater' name='water' type='number' min='0' step='0.01' value='0' required></label><label>อื่นๆ<input id='billOther' name='other' type='text' placeholder='300 (ค่าทำความสะอาด)' value='0'></label><label>ค่าเก็บขยะ<input type='number' value='30' readonly></label></div><p id='billMeterHint' class='muted'>เลือกผู้เช่าและเดือนเพื่อดึงยอดมิเตอร์ที่คำนวณแล้ว</p><div class='bill-total-preview'>ยอดรวมโดยประมาณ: <strong id='billTotalPreview'>2,830.00 ฿</strong></div><button>สร้างบิล</button></form></div>"+renderBillHistoryPanel(b)+"";fillBillUtilities();
}

function billMonthLabel(key){const [y,m]=String(key).split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('th-TH',{month:'long'});}
function billActionButtons(x){return "<button class='view-bill' onclick='viewBill("+x.id+")'>ดูบิล</button> <button class='copy-line-bill' onclick='copyBillMessage("+x.id+")'>คัดลอกข้อความส่ง LINE</button> <button class='line-bill' onclick='sendBill("+x.id+")'>ส่ง LINE OA</button> <button class='delete-bill' onclick='deleteBill("+x.id+")'>ลบบิล</button> "+(x.status==='ชำระแล้ว'?'<span class="paid-label">✓ ชำระเงินแล้ว</span> <button class="download-paid-bill" onclick="downloadPaidBill('+x.id+')">ดาวน์โหลดบิลที่ชำระแล้ว</button>':"<button class='pay-bill' onclick='payBill("+x.id+","+Number(x.total||0)+")'>บันทึกชำระเงิน</button>");}
function renderBillHistoryPanel(bills){const groups={};bills.forEach(x=>{const key=String(x.bill_month||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(key))(groups[key]??=[]).push(x)});const keys=Object.keys(groups).sort((a,b)=>b.localeCompare(a));const years=[...new Set(keys.map(k=>k.slice(0,4)))];let html="<div class='panel'><div class='bill-history-heading'><div><h3>ประวัติบิลรายเดือน</h3><p class='muted'>เลือกการ์ดของเดือนที่ต้องการเพื่อดูบิลแยกตามห้อง</p></div><span class='bill-history-count'>"+bills.length+" บิลทั้งหมด</span></div>";if(!keys.length)return html+"<div class='bill-history-empty'>ยังไม่มีประวัติบิล</div></div>";return html+years.map(year=>"<section class='bill-history-year'><h4>"+year+"</h4><div class='bill-month-grid'>"+keys.filter(k=>k.startsWith(year)).map(key=>{const list=groups[key],total=list.reduce((sum,x)=>sum+Number(x.total||0),0),paid=list.filter(x=>x.status==='ชำระแล้ว').length,cls=paid===list.length?'complete':paid?'partial':'pending',status=paid===list.length?'ชำระครบแล้ว':paid?'ชำระบางส่วน':'รอชำระ';return "<button type='button' class='bill-month-card "+cls+"' onclick='openBillMonth("+JSON.stringify(key)+")'><span class='bill-month-card-top'><span>▦</span><span class='bill-month-status'>"+status+"</span></span><strong class='bill-month-name'>"+esc(billMonthLabel(key))+"</strong><span class='bill-month-year'>"+year+"</span><strong class='bill-month-total'>"+money(total)+" ฿</strong><span class='bill-month-meta'>"+list.length+" บิล · ชำระแล้ว "+paid+"/"+list.length+"</span><span class='bill-month-open'>ดูรายละเอียด →</span></button>"}).join('')+"</div></section>").join('')+"</div>";}
function openBillMonth(key){const list=(window.billHistoryData||[]).filter(x=>String(x.bill_month||'').slice(0,7)===key).sort((a,b)=>String(a.room_no||'').localeCompare(String(b.room_no||''),'th',{numeric:true}));if(!list.length)return;const total=list.reduce((sum,x)=>sum+Number(x.total||0),0),paid=list.filter(x=>x.status==='ชำระแล้ว');const modal=document.createElement('div');modal.id='billMonthModal';modal.className='modal-backdrop';modal.onclick=e=>{if(e.target===modal)closeBillMonth()};modal.innerHTML="<div class='modal bill-month-modal'><div class='modal-head'><div><h3>ประวัติบิล "+esc(billMonthLabel(key))+" "+esc(key.slice(0,4))+"</h3><p class='muted'>"+list.length+" บิล · ชำระแล้ว "+paid.length+" บิล</p></div><button type='button' class='modal-close' aria-label='ปิด' onclick='closeBillMonth()'>×</button></div><div class='bill-month-summary'><div><small>ยอดรวมทั้งเดือน</small><strong>"+money(total)+" ฿</strong></div><div><small>ยอดที่ชำระแล้ว</small><strong>"+money(paid.reduce((sum,x)=>sum+Number(x.total||0),0))+" ฿</strong></div></div><div class='bill-month-list'>"+list.map(x=>"<article class='bill-history-row'><div class='bill-history-row-head'><div><strong>ห้อง "+esc(x.room_no||'-')+"</strong><span>"+esc(x.name||'-')+"</span></div><div class='bill-history-row-total'><strong>"+money(x.total)+" ฿</strong>"+billStatus(x.status)+"</div></div><div class='bill-history-row-actions'>"+billActionButtons(x)+"</div></article>").join('')+"</div><div class='modal-actions'><button type='button' class='secondary' onclick='closeBillMonth()'>ปิดหน้าต่าง</button></div></div>";document.body.appendChild(modal);}
function closeBillMonth(){document.getElementById('billMonthModal')?.remove();}

function resetBillWaterMode(){const el=$("#billWaterMode");if(el)el.value="metered"}
async function fillBillUtilities(){
 const tenant=$("#billTenant"),monthField=$("#billMonth");
 if(!tenant||!monthField)return;
 const option=tenant.options[tenant.selectedIndex],roomId=Number(option?.dataset.roomId||0),billMonth=String(monthField.value||""),mode=$("#billWaterMode"),hint=$("#billMeterHint"),rentField=$("#billRent"),electricityField=$("#billElectricity"),waterField=$("#billWater");
 const tenants=await get("/api/tenants"),all=await get("/api/meter-readings");
 const current=tenants.find(x=>Number(x.id)===Number(tenant.value));
 if(rentField)rentField.value=Number(current?.rent??option?.dataset.rent??0);
 const flat=current?.water_billing_type==="flat";
 if(mode)mode.value=flat?"flat":"metered";
 const modeLabel=$("#billWaterModeLabel");
 if(modeLabel)modeLabel.value=flat?"เหมาจ่าย 100 บาท/เดือน (จากข้อมูลผู้เช่า)":"คิดตามหน่วย (จากข้อมูลผู้เช่า)";
 const rec=all.filter(x=>Number(x.room_id)===roomId&&String(x.reading_month||"")<=billMonth).sort((a,b)=>String(b.reading_month).localeCompare(String(a.reading_month)))[0];
 if(flat&&waterField){waterField.value="100";waterField.readOnly=true;}else if(waterField){waterField.readOnly=false;}
 if(rec){
  const ec=Math.max(0,Number(rec.electricity_current||0)-Number(rec.electricity_prev||0))*Number(rec.electricity_rate||0);
  const wc=flat?100:Math.max(0,Number(rec.water_current||0)-Number(rec.water_prev||0))*Number(rec.water_rate||0);
  if(electricityField)electricityField.value=ec.toFixed(2);
  if(waterField)waterField.value=wc.toFixed(2);
  if(hint){hint.textContent="ดึงข้อมูลมิเตอร์รอบ "+rec.reading_month+" (ล่าสุดที่ไม่เกินเดือนบิล) | ค่าไฟ "+money(ec)+" บาท | "+(flat?"ค่าน้ำเหมาจ่าย "+money(100)+" บาท":"ค่าน้ำ "+money(wc)+" บาท");hint.style.color="#187a48";}
 }else{
  if(electricityField)electricityField.value="0";
  if(waterField)waterField.value=flat?"100":"0";
  if(hint){hint.textContent="ไม่พบข้อมูลมิเตอร์ของห้องนี้ในเดือน "+billMonth+" หรือก่อนหน้า กรุณาบันทึกมิเตอร์ก่อนสร้างบิล"+(flat?" (ค่าน้ำเหมาจ่าย 100 บาท)":"");hint.style.color="#b7791f";}
 }
 updateBillTotal();
}
function updateBillTotal(){const sum=["#billRent","#billElectricity","#billWater","#billOther"].reduce((s,id)=>s+(id==="#billOther"?parseFloat($(id)?.value)||0:Number($(id)?.value||0)),0)+30;const out=$("#billTotalPreview");if(out)out.textContent=money(sum)+" ฿"}
document.addEventListener("input",e=>{if(e.target&&["billRent","billElectricity","billWater","billOther"].includes(e.target.id))updateBillTotal()});
async function exportPayments(){const m=$("#exportMonth").value||new Date().toISOString().slice(0,7);token=await window.firebaseAuthToken();const r=await fetch("/api/export/payments?month="+encodeURIComponent(m),{headers:{Authorization:"Bearer "+token}});if(!r.ok){alert("ดาวน์โหลด Excel ไม่สำเร็จ");return}const blob=await r.blob();const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="payments-"+m+".xlsx";a.click();URL.revokeObjectURL(a.href)}
async function addBill(e){e.preventDefault();const f=new FormData(e.target);const d=Object.fromEntries(f.entries());d.tenant_id=Number(d.tenant_id);if(d.water_billing_type==="flat")d.water=100;["rent","electricity","water"].forEach(k=>d[k]=Number(d[k]||0));const r=await send("/api/bills","POST",d);if(!r.id){alert(r.error||"สร้างบิลไม่สำเร็จ");return}await bills();const link=r.link||"";const ok=confirm("สร้างบิลแล้ว ยอด "+money(r.total)+" บาท\\n\\nลิงก์บิล:\\n"+link+"\\n\\nกด OK เพื่อเปิดหน้าบิล");if(ok&&link)window.open(link,"_blank","noopener");}
async function viewBill(id){const b=await get("/api/bills");const x=b.find(v=>Number(v.id)===Number(id));if(!x){alert("ไม่พบบิลนี้");return}if(!x.public_token){alert("บิลนี้ไม่มีรหัสลิงก์ กรุณาสร้างบิลใหม่หรือติดต่อผู้ดูแลระบบ");return}const base=API_BASE_URL||location.origin;window.open(base.replace(/\/$/,"")+"/bill/"+x.id+"/"+x.public_token,"_blank","noopener");}
async function downloadPaidBill(id){const popup=window.open("about:blank","_blank");if(!popup){alert("Please allow pop-ups to save the paid bill as PDF.");return}const all=await get("/api/bills");const bill=all.find(x=>Number(x.id)===Number(id));if(!bill||bill.status!=="\u0e0a\u0e33\u0e23\u0e30\u0e41\u0e25\u0e49\u0e27"||!bill.public_token){popup.close();alert("Paid bill not found. Refresh and try again.");return}popup.location=(API_BASE_URL||location.origin).replace(/\/$/,"")+"/bill/"+bill.id+"/"+bill.public_token+"?download=1";}
async function deleteBill(id){const all=await get("/api/bills");const bill=all.find(x=>String(x.id)===String(id));if(!bill){alert("ไม่พบบิลนี้");return}let payload={};if(bill.status==="ชำระแล้ว"){const typed=prompt("บิลนี้ชำระแล้ว หากเป็นบิลทดลองและต้องการลบ ให้พิมพ์คำว่า ลบบิลทดลอง");if(typed===null)return;if(typed.trim()!=="ลบบิลทดลอง"){alert("คำยืนยันไม่ตรง ยกเลิกการลบบิลแล้ว");return}if(!confirm("ยืนยันลบบิลที่ชำระแล้ว รวมถึงประวัติการชำระเงินของบิลนี้ใช่ไหม? การลบนี้ย้อนกลับไม่ได้"))return;payload.confirm_paid_delete="ลบบิลทดลอง"}else{if(!confirm("ต้องการลบบิลนี้ใช่ไหม? บิลที่ลบจะหายเฉพาะรายการนี้ค่ะ"))return}const r=await send("/api/bills/"+id,"DELETE",payload);if(!r.ok){alert(r.error||"ลบบิลไม่สำเร็จ");return}alert("ลบบิลเรียบร้อยแล้ว");await bills()}
async function payBill(id,total){const a=prompt("จำนวนเงิน (ต้องเท่ากับยอดบิลเต็มจำนวน)",total);if(a===null)return;const r=await send("/api/bills/"+id+"/pay","POST",{amount:Number(a),method:"เงินสด"});if(!r.ok){alert(r.error||"บันทึกการชำระเงินไม่สำเร็จ");return}alert("บันทึกการชำระเงินแล้ว");await bills()}
async function copyBillMessage(id){
 const all=await get("/api/bills"),b=all.find(x=>Number(x.id)===Number(id));
 if(!b){alert("ไม่พบบิลนี้ กรุณารีเฟรชหน้าแล้วลองอีกครั้ง");return}
 const base=(API_BASE_URL||location.origin).replace(/\/$/,"");
 const link=b.public_token?base+"/bill/"+b.id+"/"+b.public_token:"";
 const lines=["แจ้งยอดค่าเช่าประจำเดือน "+b.bill_month,"ห้อง "+(b.room_no||"-")+(b.name?" · "+b.name:""),"","ค่าเช่า "+money(b.rent)+" บาท","ค่าไฟ "+money(b.electricity)+" บาท","ค่าน้ำ "+money(b.water)+" บาท"];
 if(Number(b.other||0)!==0)lines.push((b.other_label||"ค่าใช้จ่ายอื่นๆ")+" "+money(b.other)+" บาท");
 lines.push("ค่าเก็บขยะ "+money(b.rubbish_fee??30)+" บาท","รวมทั้งสิ้น "+money(b.total)+" บาท");
 if(b.due_date)lines.push("กำหนดชำระ "+b.due_date);
 if(link)lines.push("","ดูรายละเอียดบิล: "+link);
 lines.push("","ขอบคุณค่ะ");
 const message=lines.join("\n");
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(message)}else{const area=document.createElement("textarea");area.value=message;area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);area.select();const ok=document.execCommand("copy");area.remove();if(!ok)throw new Error("copy failed")};alert("คัดลอกข้อความบิลแล้ว เปิด LINE และวางส่งให้ผู้เช่าได้เลยค่ะ")}
 catch(error){console.error("Copy bill message failed",error);prompt("คัดลอกข้อความด้านล่างด้วยตนเอง",message)}
}
async function sendBill(id){const r=await send("/api/line/send-bill","POST",{bill_id:id});if(r.ok)alert("ส่งบิลสำเร็จ "+(r.sent??1)+" บัญชี จาก "+(r.total??1)+" บัญชี"+(r.failed?" และล้มเหลว "+r.failed+" บัญชี":""));else alert("ส่งไม่ได้: "+(r.error||"ตรวจสอบการตั้งค่า LINE")+(r.errors?.length?"\n"+r.errors.join("\n"):""))}
window.addEventListener("firebase-auth-ready",async()=>{if(window.firebaseAuthCurrentUser){try{token=await window.firebaseAuthToken();$("#login").style.display="none";$("#system").style.display="block";if(!lastUserActivity||Date.now()-lastUserActivity>=IDLE_TIMEOUT_MS)lastUserActivity=Date.now();scheduleIdleLogout();await show("dashboard")}catch{logout()}}else{clearIdleLogout()}});
async function settings(){
 const [a,tenants]=await Promise.all([get("/api/settings"),get("/api/tenants")]);
 const s=Object.fromEntries(a.map(x=>[x.key,x.value]));const pending=Array.isArray(s.pending_line_users)?s.pending_line_users:[];
 const pendingHtml=pending.length
  ? "<div class='line-link-summary'><div><strong>"+pending.length+"</strong><span>บัญชี LINE รอเชื่อมต่อ</span></div><small>เลือกผู้เช่าที่ต้องการผูกกับบัญชี LINE แต่ละรายการสามารถเชื่อมได้หลายห้อง</small></div><div class='line-link-list'>"+pending.map(u=>{
    const linked=tenants.filter(t=>(Array.isArray(t.line_user_ids)&&t.line_user_ids.includes(u.line_user_id))||t.line_user_id===u.line_user_id).sort((a,b)=>roomCollator.compare(String(a.room_no||""),String(b.room_no||"")));
    const linkedHtml=linked.length
      ? "<div class='line-linked-block'><span class='line-section-label'>เชื่อมอยู่แล้ว</span><div class='line-room-chips'>"+linked.map(t=>"<span class='line-room-chip'><b>ห้อง "+esc(t.room_no||t.room_id)+"</b><span>"+esc(t.name)+"</span><button type='button' class='line-unlink-button' title='ยกเลิกการเชื่อมต่อห้องนี้' onclick='unlinkLineTenant("+Number(t.id)+","+JSON.stringify(u.line_user_id)+","+JSON.stringify(String(t.room_no||t.room_id))+")'>ยกเลิก link</button></span>").join("")+"</div></div>"
      : "<div class='line-not-linked'>ยังไม่ได้เชื่อมกับผู้เช่าคนใด</div>";
    const options=sortTenantsByRoom(tenants).map(t=>"<option value='"+t.id+"'>ห้อง "+esc(t.room_no||"-")+" · "+esc(t.name)+"</option>").join("");
    const linkAction=linked.length?"<div class='line-link-action'><label for='lineTenant_"+esc(u.line_user_id)+"'>เพิ่มผู้เช่าเข้าบัญชีนี้</label><div class='line-link-controls'><select id='lineTenant_"+esc(u.line_user_id)+"' "+(options?"":"disabled")+"><option value=''>เลือกห้องและผู้เช่า</option>"+options+"</select><button type='button' "+(options?"":"disabled")+" onclick='linkLineUser("+JSON.stringify(u.line_user_id)+")'>＋ เชื่อมบัญชี</button></div></div>":"";
    const connectButton=linked.length?"":"<div class='line-link-action'><button type='button' class='line-open-link-modal' onclick='openLineLinkModal("+JSON.stringify(u.line_user_id)+","+JSON.stringify(u.display_name||"LINE user")+")'>＋ เชื่อมบัญชีกับผู้เช่า</button></div>";
    return "<details class='line-link-card line-account-accordion'><summary class='line-link-card-head'><span class='line-avatar'>LINE</span><div class='line-account-info'><strong>"+esc(u.display_name||"LINE user")+"</strong><code>"+esc(u.line_user_id)+"</code></div><span class='line-linked-count'>"+linked.length+" ห้อง</span><span class='line-expand-icon' aria-hidden='true'>⌄</span></summary><div class='line-account-details'>"+linkedHtml+linkAction+connectButton+"</div></details>";
  }).join("")+"</div>"
  : "<div class='line-link-empty'><span class='line-empty-icon'>＠</span><strong>ยังไม่มีบัญชี LINE ที่รอเชื่อมต่อ</strong><p>ให้ผู้เช่าเพิ่มเพื่อน LINE Official Account ของหอพักก่อน บัญชีจะปรากฏที่นี่</p></div>";
 $("#app").innerHTML="<h2>\u0e15\u0e31\u0e49\u0e07\u0e04\u0e48\u0e32\u0e23\u0e30\u0e1a\u0e1a</h2><div class='panel'><h3>LINE Messaging API</h3><p>1. \u0e2a\u0e23\u0e49\u0e32\u0e07 LINE Official Account \u0e41\u0e25\u0e30\u0e40\u0e1b\u0e34\u0e14 Messaging API \u0e43\u0e19 LINE Developers</p><p>2. \u0e15\u0e31\u0e49\u0e07\u0e04\u0e48\u0e32 Webhook URL \u0e14\u0e49\u0e32\u0e19\u0e25\u0e48\u0e32\u0e07 \u0e41\u0e25\u0e30\u0e40\u0e1b\u0e34\u0e14 Use webhook \u0e43\u0e19 LINE Developers</p><label>Webhook URL <code>"+esc((API_BASE_URL||location.origin).replace(/\/$/,"")+"/api/line/webhook")+"</code></label><label>Channel Access Token<input id='lineToken' type='password' autocomplete='new-password' placeholder='"+(s.line_channel_token_configured?"\u0e15\u0e31\u0e49\u0e07\u0e04\u0e48\u0e32\u0e41\u0e25\u0e49\u0e27 (\u0e40\u0e27\u0e49\u0e19\u0e27\u0e48\u0e32\u0e07\u0e2b\u0e32\u0e01\u0e44\u0e21\u0e48\u0e15\u0e49\u0e2d\u0e07\u0e01\u0e32\u0e23\u0e40\u0e1b\u0e25\u0e35\u0e48\u0e22\u0e19":"\u0e01\u0e23\u0e2d\u0e01 Channel Access Token")+"'></label><label>Public URL<input id='publicUrl' placeholder='https://dorm-manager-2dab.onrender.com' value='"+esc(s.line_public_url||"")+"'></label><label>Channel Secret<input id='lineSecret' type='password' autocomplete='new-password' placeholder='"+(s.line_channel_secret_configured?"\u0e15\u0e31\u0e49\u0e07\u0e04\u0e48\u0e32\u0e41\u0e25\u0e49\u0e27 (\u0e40\u0e27\u0e49\u0e19\u0e27\u0e48\u0e32\u0e07\u0e2b\u0e32\u0e01\u0e44\u0e21\u0e48\u0e15\u0e49\u0e2d\u0e07\u0e01\u0e32\u0e23\u0e40\u0e1b\u0e25\u0e35\u0e48\u0e22\u0e19":"\u0e01\u0e23\u0e2d\u0e01 Channel Secret")+"'></label><button onclick='saveLine()'>\u0e1a\u0e31\u0e19\u0e17\u0e36\u0e01 LINE</button></div><div class='panel'><h3>\u0e1c\u0e39\u0e49\u0e43\u0e0a\u0e49 LINE \u0e17\u0e35\u0e48\u0e40\u0e1e\u0e34\u0e48\u0e21\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e19\u0e41\u0e25\u0e49\u0e27</h3><p>\u0e40\u0e25\u0e37\u0e2d\u0e01\u0e1c\u0e39\u0e49\u0e40\u0e0a\u0e48\u0e32\u0e43\u0e2b\u0e49\u0e15\u0e23\u0e07\u0e01\u0e31\u0e1a\u0e1c\u0e39\u0e49\u0e40\u0e0a\u0e48\u0e32\u0e01\u0e48\u0e2d\u0e19\u0e2a\u0e48\u0e07\u0e1a\u0e34\u0e25</p>"+pendingHtml+"</div><div class='panel'><h3>\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e1c\u0e39\u0e49\u0e14\u0e39\u0e41\u0e25</h3><p>\u0e40\u0e02\u0e49\u0e32\u0e2a\u0e39\u0e48\u0e23\u0e30\u0e1a\u0e1a\u0e14\u0e49\u0e27\u0e22 Firebase Authentication</p></div>";
}
async function openLineLinkModal(userId,displayName){
 const tenants=sortTenantsByRoom(await get("/api/tenants"));
 const old=document.getElementById("lineLinkModal");if(old)old.remove();
 const modal=document.createElement("div");modal.id="lineLinkModal";modal.className="modal-backdrop";
 const eligibleTenants=tenants;
 const options=eligibleTenants.map(t=>"<option value=\""+Number(t.id)+"\" data-current-line=\""+esc(t.line_user_id||"")+"\">ห้อง "+esc(t.room_no||"-")+" · "+esc(t.name)+"</option>").join("");
 modal.innerHTML="<div class=\"modal line-link-modal\"><div class=\"modal-head\"><div><h3>เชื่อมบัญชี LINE</h3><p class=\"muted\">"+esc(displayName)+"</p></div><button type=\"button\" class=\"modal-close\" onclick=\"closeLineLinkModal()\">×</button></div><label>เลือกห้องและผู้เช่า<select id=\"lineLinkTenantSelect\" "+(eligibleTenants.length?"":"disabled")+"><option value=\"\">เลือกผู้เช่า</option>"+options+"</select></label>"+(eligibleTenants.length?"":"<p class=\"muted\">ไม่มีห้องที่ยังว่างสำหรับเชื่อมบัญชีนี้</p>")+"<div class=\"modal-actions\"><button type=\"button\" class=\"secondary\" onclick=\"closeLineLinkModal()\">ยกเลิก</button><button type=\"button\" "+(tenants.length?"":"disabled")+" onclick=\"linkLineUser("+JSON.stringify(userId)+")\">ยืนยันการเชื่อม</button></div></div>";
 document.body.appendChild(modal);
}
function closeLineLinkModal(){const modal=document.getElementById("lineLinkModal");if(modal)modal.remove()}
async function linkLineUser(userId){
 const select=document.getElementById("lineLinkTenantSelect")||$("#lineTenant_"+CSS.escape(userId));
 if(!select)return;
 if(!select.value){alert("กรุณาเลือกห้องและผู้เช่าก่อนเชื่อมบัญชี");select.focus();return}
 const option=select.options[select.selectedIndex];
 const previous=option?.dataset.currentLine||"";
 if(previous&&previous!==userId&&!confirm("ห้องนี้เชื่อมกับ LINE บัญชีอื่นอยู่ ต้องการเปลี่ยนมาใช้บัญชีนี้หรือไม่?"))return;
 const button=document.querySelector("#lineLinkModal .modal-actions button:last-child");
 if(button){button.disabled=true;button.textContent="กำลังเชื่อม...";}
 try{
  const r=await send("/api/line/link-user","POST",{line_user_id:userId,tenant_id:Number(select.value),replace_existing:previous&&previous!==userId});
  if(!r||!r.ok){alert(r?.error||"เชื่อมบัญชี LINE ไม่สำเร็จ");if(button){button.disabled=false;button.textContent="ยืนยันการเชื่อม";}return}
  closeLineLinkModal();alert("เชื่อมบัญชี LINE กับผู้เช่าเรียบร้อยแล้ว");await settings();
 }catch(error){console.error("LINE link failed",error);alert("เชื่อมบัญชี LINE ไม่สำเร็จ: "+(error.message||error));if(button){button.disabled=false;button.textContent="ยืนยันการเชื่อม";}}
}
async function unlinkLineTenant(tenantId,userId,roomNo){if(!confirm("ยกเลิกการเชื่อม LINE กับห้อง "+roomNo+" ใช่หรือไม่?\n\nห้องอื่นที่ใช้บัญชี LINE นี้จะยังเชื่อมต่ออยู่"))return;const r=await send("/api/line/unlink-user","POST",{tenant_id:Number(tenantId),line_user_id:userId});if(!r.ok){alert(r.error||"ยกเลิกการเชื่อมต่อไม่สำเร็จ");return}alert("ยกเลิกการเชื่อมต่อห้อง "+roomNo+" แล้ว");await settings();}
async function saveLine(){
 const r=await send("/api/settings","POST",{line_channel_token:$("#lineToken").value,line_public_url:$("#publicUrl").value,line_channel_secret:$("#lineSecret").value});
 alert(r.ok?"บันทึกแล้ว":"บันทึกไม่สำเร็จ");
}
async function changePw(){
 const r=await send("/api/change-password","POST",{old_password:$("#oldPw").value,new_password:$("#newPw").value});
 alert(r.ok?"เปลี่ยนรหัสผ่านแล้ว":"เปลี่ยนไม่ได้: "+(r.error||""));
}
