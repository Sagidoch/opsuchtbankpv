// ---------------------- JSON-Bin Konfiguration ----------------------
const BIN_ID = "69c0102bb7ec241ddc90c49f"; // DEINE BIN-ID
const MASTER_KEY = "$2a$10$4/yj41L1wGJmPP0bQOGLgOTvYO98S.f3cMiZr6jejmsJ3D7Qq4wIi"; // MASTERKEY
const BIN_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}`;

const users = {"Sagidoch":"8226","Tannenhirsch":"2609","Jamdergamer":"2106"};
let bank = {balance:0, items:[], loans:[], history:[]};
let currentUser="";

function format(v){ return Math.round(v).toLocaleString("de-DE")+" €"; }

// ---------------------- JSON-Bin Funktionen ----------------------
async function loadBank() {
    try {
        const res = await fetch(`${BIN_URL}/latest`, {
            headers: { "X-Master-Key": MASTER_KEY }
        });
        const data = await res.json();
        bank = data.record;
        update();
    } catch(err){ console.error("Fehler beim Laden:", err); }
}

async function saveBank() {
    try {
        await fetch(BIN_URL, {
            method:"PUT",
            headers:{
                "Content-Type":"application/json",
                "X-Master-Key":MASTER_KEY
            },
            body: JSON.stringify(bank)
        });
    } catch(err){ console.error("Fehler beim Speichern:", err); }
}

// ---------------------- Update UI ----------------------
function update(){
    balance.innerText = format(bank.balance);

    // Items-Tabelle
    itemList.innerHTML="";
    bank.items.forEach((it,i)=>{
        let tr=document.createElement("tr");
        let status=it.borrowed?"Ausgeliehen":"Frei";
        let borrower=it.borrowedBy?it.borrowedBy:"-";
        let days=it.borrowed?Math.ceil((it.returnTime-Date.now())/(1000*60*60*24)):"-";
        let cost=it.borrowed?days*10000:"-";
        tr.innerHTML=`<td>${it.name}</td><td>${status}</td><td>${borrower}</td><td>${days}</td><td>${cost}</td><td></td>`;

        // Aktionen
        let btn=document.createElement("button"); btn.className="btn";
        if(!it.borrowed){
            btn.innerText="Ausleihen";
            btn.onclick=async()=>{
                let tage=parseInt(prompt("Wie viele Tage ausleihen?"));
                if(!tage||tage<=0) return;
                let kosten=tage*10000;
                if(bank.balance<kosten){ alert("Nicht genug Geld"); return; }
                if(confirm(`Kosten: ${format(kosten)}. Ausleihen?`)){
                    it.borrowed=true; it.borrowedBy=currentUser;
                    it.returnTime=Date.now()+tage*24*60*60*1000;
                    bank.balance-=kosten;
                    addHistory(`${currentUser} lieh ${it.name} für ${tage} Tage (${format(kosten)})`);
                    update();
                    await saveBank();
                }
            }
        } else if(it.borrowedBy===currentUser){
            btn.innerText="Zurückgeben";
            btn.onclick=async()=>{
                if(confirm("Zurückgeben?")){
                    it.borrowed=false; it.borrowedBy=null; it.returnTime=null;
                    addHistory(`${currentUser} gab ${it.name} zurück`);
                    update();
                    await saveBank();
                }
            }
        } else{
            btn.innerText="Nicht verfügbar"; btn.disabled=true;
        }
        tr.children[5].appendChild(btn);

        // Löschen-Button (nur intern)
        if(currentUser==="Sagidoch"){
            let delBtn = document.createElement("button");
            delBtn.className="btn";
            delBtn.innerText="Löschen";
            delBtn.onclick=async()=>{
                bank.items.splice(i,1);
                addHistory(`${currentUser} entfernte ein Item`);
                update();
                await saveBank();
            }
            tr.children[5].appendChild(delBtn);
        }

        itemList.appendChild(tr);
    });

    // History
    historyList.innerHTML="";
    bank.history.forEach((h,i)=>{
        let li=document.createElement("li");
        li.innerText=h;
        if(currentUser==="Sagidoch"){ li.onclick=async()=>{
            bank.history.splice(i,1);
            update();
            await saveBank();
        }}
        historyList.appendChild(li);
    });
}

function addHistory(text){ bank.history.unshift(new Date().toLocaleString()+" → "+text); update(); saveBank(); }

// ---------------------- Login ----------------------
loginBtn.onclick=()=>{
    if(users[user.value]===code.value){
        currentUser=user.value;
        cardName.innerText=currentUser.toUpperCase();
        cardNumber.innerText="**** **** **** "+Math.floor(Math.random()*9999);
        loginOverlay.style.display="none";
        app.style.display="block";

        // Abheben-Button
        if(currentUser==="Sagidoch"){
            let btn = document.createElement("button");
            btn.className="btn";
            btn.innerText="Abheben";
            btn.onclick=async()=>{
                let v=parseFloat(prompt("Betrag abheben:"));
                if(!v||v<=0) return;
                if(bank.balance<v){ alert("Nicht genug Guthaben!"); return; }
                bank.balance-=v;
                addHistory(`${currentUser} hob ${v} ab`);
                update();
                await saveBank();
            };
            document.querySelector(".actions").appendChild(btn);
        }

        loadBank();
    } else alert("Login falsch!");
}

// ---------------------- Aktionen ----------------------
addBtn.onclick=async()=>{ 
    let v=parseFloat(addInput.value); 
    if(v>0){ bank.balance+=v; addHistory(`${currentUser} +${v}`); addInput.value=""; update(); await saveBank(); }
}

loanBtn.onclick=async()=>{
    let v=parseFloat(loanInput.value); if(v>0){
        let zins=Math.round(v*0.025);
        if(bank.balance-v<0){ alert("Nicht genug Geld"); return; }
        bank.balance-=v; bank.loans.push({user:currentUser, amount:v+zins, next:Date.now()+7*24*60*60*1000});
        addHistory(`${currentUser} Kredit ${v} aufgenommen (+2,5%=${zins})`);
        update();
        await saveBank();
    }
}

repayBtn.onclick=async()=>{ 
    let v=parseFloat(repayInput.value); 
    if(v>0){ 
        if(bank.balance<v){ alert("Zu wenig Guthaben"); return; } 
        bank.balance-=v; addHistory(`${currentUser} zurückgezahlt ${v}`); 
        update(); 
        await saveBank();
    } 
}

addItemBtn.onclick=async()=>{
    let name=itemName.value.trim(); if(!name) return;
    bank.items.push({name, borrowed:false, borrowedBy:null, returnTime:null});
    addHistory(`${currentUser} fügte Item ${name} hinzu`); 
    itemName.value=""; 
    update();
    await saveBank();
}

// ---------------------- Theme ----------------------
themeSelect.onchange=e=>{ document.body.className=e.target.value; }