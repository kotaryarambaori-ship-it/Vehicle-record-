const express = require("express");
const path = require("path");
const { Pool } = require("pg");
const app = express();
const PORT = process.env.PORT || 10000;
const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false } }) : null;
app.use(express.json({ limit: "30kb" }));
app.use(express.static(path.join(__dirname, "public")));
const platePattern = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/;
const cleanPlate = v => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,15);
async function init(){ if(!pool) return; await pool.query(`
CREATE TABLE IF NOT EXISTS vehicles (
 id BIGSERIAL PRIMARY KEY, plate VARCHAR(15) NOT NULL UNIQUE,
 make_model VARCHAR(120) DEFAULT '', color VARCHAR(60) DEFAULT '',
 status VARCHAR(24) NOT NULL DEFAULT 'normal' CHECK(status IN ('normal','stolen','recovered')),
 notes TEXT DEFAULT '', last_seen_place VARCHAR(240) DEFAULT '',
 last_seen_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sightings (
 id BIGSERIAL PRIMARY KEY, vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
 place VARCHAR(240) NOT NULL, seen_at TIMESTAMPTZ, note VARCHAR(500) DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`); }
function admin(req,res,next){ const key=process.env.ADMIN_API_KEY; if(!key) return res.status(503).json({error:"Admin access is not configured. Set ADMIN_API_KEY in hosting environment."}); if(req.get("x-admin-key")!==key) return res.status(401).json({error:"Admin key is incorrect."}); next(); }
app.get("/api/health",async(req,res)=>{try{if(!pool) return res.status(503).json({ok:false,database:"not_configured"}); await pool.query("SELECT 1");res.json({ok:true,service:"Vehicle Record",database:"connected",adminConfigured:Boolean(process.env.ADMIN_API_KEY)});}catch(e){res.status(503).json({ok:false,database:"disconnected"});}});
app.get("/api/vehicles",async(req,res)=>{try{if(!pool) return res.status(503).json({error:"Database is not configured."});const q=cleanPlate(req.query.plate);if(!q) return res.json({records:[]});const r=await pool.query("SELECT id,plate,make_model,color,status,notes,last_seen_place,last_seen_at,created_at,updated_at FROM vehicles WHERE plate ILIKE $1 ORDER BY updated_at DESC LIMIT 30",[q+"%"]);res.json({records:r.rows});}catch(e){res.status(500).json({error:"Search failed."});}});
app.post("/api/vehicles",admin,async(req,res)=>{try{const plate=cleanPlate(req.body.plate);if(!platePattern.test(plate))return res.status(400).json({error:"Enter a valid Indian vehicle registration number."});const {make_model="",color="",status="normal",notes="",last_seen_place="",last_seen_at=null}=req.body;if(!["normal","stolen","recovered"].includes(status))return res.status(400).json({error:"Invalid status."});const r=await pool.query(`INSERT INTO vehicles(plate,make_model,color,status,notes,last_seen_place,last_seen_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(plate) DO UPDATE SET make_model=EXCLUDED.make_model,color=EXCLUDED.color,status=EXCLUDED.status,notes=EXCLUDED.notes,last_seen_place=EXCLUDED.last_seen_place,last_seen_at=EXCLUDED.last_seen_at,updated_at=NOW() RETURNING *`,[plate,make_model,color,status,notes,last_seen_place,last_seen_at]);res.status(201).json({record:r.rows[0]});}catch(e){res.status(500).json({error:"Could not save record."});}});
app.put("/api/vehicles/:id",admin,async(req,res)=>{try{const {make_model="",color="",status="normal",notes="",last_seen_place="",last_seen_at=null}=req.body;if(!["normal","stolen","recovered"].includes(status))return res.status(400).json({error:"Invalid status."});const r=await pool.query(`UPDATE vehicles SET make_model=$1,color=$2,status=$3,notes=$4,last_seen_place=$5,last_seen_at=$6,updated_at=NOW() WHERE id=$7 RETURNING *`,[make_model,color,status,notes,last_seen_place,last_seen_at,req.params.id]);if(!r.rowCount)return res.status(404).json({error:"Record not found."});res.json({record:r.rows[0]});}catch(e){res.status(500).json({error:"Update failed."});}});
app.delete("/api/vehicles/:id",admin,async(req,res)=>{try{const r=await pool.query("DELETE FROM vehicles WHERE id=$1",[req.params.id]);if(!r.rowCount)return res.status(404).json({error:"Record not found."});res.json({ok:true});}catch(e){res.status(500).json({error:"Delete failed."});}});
app.post("/api/vehicles/:id/sightings",admin,async(req,res)=>{try{const {place,seen_at=null,note=""}=req.body;if(!String(place||"").trim())return res.status(400).json({error:"Location is required."});const r=await pool.query("INSERT INTO sightings(vehicle_id,place,seen_at,note) SELECT id,$2,$3,$4 FROM vehicles WHERE id=$1 RETURNING *",[req.params.id,place,seen_at,note]);if(!r.rowCount)return res.status(404).json({error:"Vehicle not found."});await pool.query("UPDATE vehicles SET last_seen_place=$1,last_seen_at=$2,updated_at=NOW() WHERE id=$3",[place,seen_at,req.params.id]);res.status(201).json({sighting:r.rows[0]});}catch(e){res.status(500).json({error:"Could not save sighting."});}});
app.get("/api/vehicles/:id/sightings",async(req,res)=>{try{const r=await pool.query("SELECT place,seen_at,note,created_at FROM sightings WHERE vehicle_id=$1 ORDER BY created_at DESC LIMIT 50",[req.params.id]);res.json({sightings:r.rows});}catch(e){res.status(500).json({error:"Could not load sightings."});}});

app.post("/api/public-search", async (req,res) => {
  try {
    const plate = cleanPlate(req.body.plate);
    if (!platePattern.test(plate)) return res.status(400).json({error:"Enter a valid Indian vehicle registration number."});
    if (!process.env.LANGSEARCH_API_KEY) return res.status(503).json({error:"Public web search is not configured yet. Set LANGSEARCH_API_KEY in Render."});
    const response = await fetch("https://api.langsearch.com/v1/web-search", {
      method:"POST",
      headers:{Authorization:"Bearer "+process.env.LANGSEARCH_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({query:'"' + plate + '" vehicle registration India',count:8,contents:{text:{max_characters:1200}}}),
      signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) return res.status(502).json({error:"Public search provider returned HTTP "+response.status+"."});
    const payload = await response.json();
    if (String(payload.code) !== "200") return res.status(502).json({error:"Public search failed: "+String(payload.message || "provider error")});
    const pages = payload?.data?.webPages?.value || [];
    res.json({query:plate,results:pages.map(p=>({title:p.name||"Public web page",url:p.url,snippet:p.snippet||p.text||"",datePublished:p.datePublished||null})).filter(p=>typeof p.url==="string" && /^https?:\/\//i.test(p.url)).slice(0,8),notice:"Public web results are leads only. They are not verified RTO records and may refer to a different context."});
  } catch(e) {
    res.status(502).json({error:"Public search is temporarily unavailable."});
  }
});
\napp.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
init().then(()=>app.listen(PORT,"0.0.0.0",()=>console.log("Vehicle Record running on "+PORT))).catch(e=>{console.error("Startup failed",e);process.exit(1);});
