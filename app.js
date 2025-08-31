// Utility
const calendarBody=document.querySelector("#calendar tbody");
const toast=document.getElementById("toast");
const yearSpan=document.getElementById("year");
const modal=document.getElementById("modal");
const splash=document.getElementById("splash-screen");

const today=new Date();
const month=today.getMonth();
const year=today.getFullYear();
const storageKey=`timesheet-${month+1}-${year}`;
yearSpan.textContent=year;

let data=JSON.parse(localStorage.getItem(storageKey))||{days:{}};

// Splash screen auto-hide
setTimeout(()=>{splash.style.display="none";},2000);
document.addEventListener("keydown",e=>{if(e.key==="Escape")splash.style.display="none";});
splash.addEventListener("click",()=>splash.style.display="none");

// Generate calendar
function generateCalendar(){
  calendarBody.innerHTML="";
  const daysInMonth=new Date(year,month+1,0).getDate();
  for(let d=1;d<=daysInMonth;d++){
    const date=new Date(year,month,d);
    const weekday=date.toLocaleDateString("en-US",{weekday:"short"});
    const row=document.createElement("tr");
    const saved=data.days[d]||{};
    row.innerHTML=`
      <td>${d}</td>
      <td>${weekday}</td>
      <td><input type="checkbox" ${saved.attended?"checked":""}></td>
      <td><input type="time" value="${saved.in||""}"></td>
      <td><input type="time" value="${saved.out||""}"></td>
      <td><input type="text" value="${saved.notes||""}" aria-label="Notes"></td>
      <td class="hours">${saved.hours||0}</td>
    `;
    if(saved.attended) row.classList.add("attended");
    else row.classList.add("absent");
    calendarBody.appendChild(row);
  }
}
generateCalendar();
updateSummary();

// Save handler
calendarBody.addEventListener("input",e=>{
  const row=e.target.closest("tr");
  const day=row.children[0].textContent;
  const attended=row.querySelector("input[type=checkbox]").checked;
  const timeIn=row.children[3].querySelector("input").value;
  const timeOut=row.children[4].querySelector("input").value;
  const notes=row.children[5].querySelector("input").value;
  let hours=0;
  if(attended && timeIn && timeOut){
    const [inH,inM]=timeIn.split(":").map(Number);
    const [outH,outM]=timeOut.split(":").map(Number);
    let inMinutes=inH*60+inM;
    let outMinutes=outH*60+outM;
    if(outMinutes<inMinutes) outMinutes+=24*60;
    hours=(outMinutes-inMinutes)/60;
    if(hours<0){showToast("Invalid time range");hours=0;}
  }
  row.querySelector(".hours").textContent=hours.toFixed(2);
  row.classList.toggle("attended",attended);
  row.classList.toggle("absent",!attended);
  data.days[day]={attended,timeIn,timeOut,notes,hours};
  localStorage.setItem(storageKey,JSON.stringify(data));
  updateSummary();
});

// Toast
function showToast(msg){
  toast.textContent=msg;
  toast.style.opacity=1;
  setTimeout(()=>toast.style.opacity=0,2000);
}

// Summary
function updateSummary(){
  const days=Object.values(data.days);
  const attended=days.filter(d=>d.attended);
  const totalDays=attended.length;
  const totalHours=attended.reduce((s,d)=>s+Number(d.hours||0),0);
  const avg=totalDays?(totalHours/totalDays).toFixed(2):0;
  document.getElementById("total-days").textContent=totalDays;
  document.getElementById("total-hours").textContent=totalHours.toFixed(2);
  document.getElementById("avg-hours").textContent=avg;
  if(attended.length){
    document.getElementById("first-day").textContent=attended[0].timeIn?attended[0].timeIn:"-";
    document.getElementById("last-day").textContent=attended[attended.length-1].timeOut?attended[attended.length-1].timeOut:"-";
  }
  const progress=Math.min(100,(totalHours/160)*100);
  document.getElementById("progress-bar").style.width=progress+"%";
  document.getElementById("motivation").textContent=progress>50?"Great job, Dina! Keep it up 🌸":"You’re doing well, keep going 💪";
}

// Reset
document.getElementById("reset-month").addEventListener("click",()=>modal.style.display="flex");
document.getElementById("confirm-reset").addEventListener("click",()=>{
  data={days:{}};
  localStorage.removeItem(storageKey);
  generateCalendar();
  updateSummary();
  modal.style.display="none";
});
document.getElementById("cancel-reset").addEventListener("click",()=>modal.style.display="none");

// Export CSV
document.getElementById("export-csv").addEventListener("click",()=>{
  const days=Object.entries(data.days);
  let csv="Day,Weekday,Attended,Time In,Time Out,Notes,Hours\n";
  days.forEach(([day,info])=>{
    const date=new Date(year,month,day);
    const weekday=date.toLocaleDateString("en-US",{weekday:"short"});
    csv+=`${day},${weekday},${info.attended?"Yes":"No"},${info.timeIn||""},${info.timeOut||""},${info.notes||""},${info.hours||0}\n`;
  });
  csv+=`\nSummary,,,,,Total Days,${document.getElementById("total-days").textContent}\n`;
  csv+=`,,,,,Total Hours,${document.getElementById("total-hours").textContent}\n`;
  const blob=new Blob([csv],{type:"text/csv"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`dina_timesheet_${year}-${month+1}.csv`;
  a.click();
});

// Import CSV
document.getElementById("import-csv").addEventListener("change",e=>{
  const file=e.target.files[0];
  if(!file) return;
  const reader=new FileReader();
  reader.onload=evt=>{
    const lines=evt.target.result.split("\n").slice(1);
    data.days={};
    lines.forEach(line=>{
      const [day,,attended,timeIn,timeOut,notes,hours]=line.split(",");
      if(day){
        data.days[day]={attended:attended==="Yes",timeIn,timeOut,notes,hours:parseFloat(hours)||0};
      }
    });
    localStorage.setItem(storageKey,JSON.stringify(data));
    generateCalendar();
    updateSummary();
    showToast("CSV imported successfully");
  };
  reader.readAsText(file);
});

// Filters
document.querySelectorAll(".filters button").forEach(btn=>{
  btn.addEventListener("click",()=>{
    const filter=btn.dataset.filter;
    Array.from(calendarBody.rows).forEach(row=>{
      const attended=row.querySelector("input[type=checkbox]").checked;
      row.style.display=(filter==="all")?"":(filter==="attended"?(attended?"":"none"):(attended?"none":""));
    });
  });
});

// Search
document.getElementById("search").addEventListener("input",e=>{
  const q=e.target.value.toLowerCase();
  Array.from(calendarBody.rows).forEach(row=>{
    const day=row.cells[0].textContent;
    const notes=row.cells[5].querySelector("input").value.toLowerCase();
    row.style.display=(day.includes(q)||notes.includes(q))?"":"none";
  });
});
