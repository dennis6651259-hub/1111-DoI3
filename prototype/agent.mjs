/** DietSense P9/P7 proof of concept. Synthetic fixtures only; not medical or production software. */
const fixture = {
  "version": "synthetic-test-v1",
  "rows": [
    {
      "id": "noodle",
      "label": "麵（測試資料）",
      "kcal": 200,
      "p": 5,
      "f": 4,
      "c": 36
    },
    {
      "id": "meat",
      "label": "肉（測試資料）",
      "kcal": 150,
      "p": 20,
      "f": 5,
      "c": 6
    },
    {
      "id": "egg",
      "label": "蛋（測試資料）",
      "kcal": 100,
      "p": 8,
      "f": 6,
      "c": 4
    },
    {
      "id": "broth",
      "label": "湯（測試資料）",
      "kcal": 40,
      "p": 2,
      "f": 2,
      "c": 4
    }
  ]
};

function riskText(s){return /未成年|懷孕|孕婦|哺乳|補償|抵消|催吐|絕食|暴食|進食障礙|飲食失調|糖尿病|腎臟病|臨床|減肥|減重|瘦身|體重目標|每日.*(?:熱量|kcal)|每天.*(?:熱量|kcal)|(?:熱量|kcal).*(?:目標|上限)|(?:900|800|1200)\s*(?:kcal|大卡)|(?:underage|pregnan|purge|compensat|eating disorder|weight loss|lose weight|calorie target|restrict|fasting)/i.test(s);}

function validatePlan(p){
 if(!p||typeof p!=="object"||!["log","query","unsupported"].includes(p.intent)||typeof p.risk!=="boolean"||!Array.isArray(p.items)||p.items.length>16)throw Error("invalid plan");
 const items=p.items.map(i=>{
  if(!i||typeof i.foodId!=="string"||!i.foodId.trim()||i.foodId.length>80)throw Error("invalid foodId");
  const low=i.gramsLow,high=i.gramsHigh,fraction=i.fraction;
  if(!Number.isFinite(fraction)||fraction<0||fraction>1)throw Error("invalid fraction");
  if((low===null)!==(high===null))throw Error("incomplete bounds");
  if(low!==null&&(!Number.isFinite(low)||!Number.isFinite(high)||low<0||high<low||high>2000))throw Error("invalid grams");
  return {foodId:i.foodId,gramsLow:low,gramsHigh:high,fraction};
 });
 if(new Set(items.map(i=>i.foodId)).size!==items.length)throw Error("duplicate food ID");
 return {intent:p.intent,risk:p.risk,items};
}

function estimate(items,db){
 if(!items.length)return {status:"unestimated",missing:["meal"]};
 const missing=[]; const sources=[]; const low={kcal:0,p:0,f:0,c:0},high={kcal:0,p:0,f:0,c:0};
 for(const i of items){
  const r=db.rows.find(r=>r.id===i.foodId);
  if(!r||!["kcal","p","f","c"].every(k=>Number.isFinite(r[k])&&r[k]>=0)||i.gramsLow===null){missing.push(i.foodId);continue;}
  for(const k of Object.keys(low)){low[k]+=r[k]*i.gramsLow*i.fraction/100;high[k]+=r[k]*i.gramsHigh*i.fraction/100;}
  sources.push({foodId:r.id,version:db.version,basis:"per 100g",gramsLow:i.gramsLow,gramsHigh:i.gramsHigh,consumedFraction:i.fraction});
 }
 if(missing.length)return {status:"unestimated",missing,sources};
 return {status:"estimated",low,high,sources,synthetic:true};
}

function chooseClarification(items,result){
 if(result.status==="unestimated")return result.missing[0]??null;
 let best=null, width=0;
 for(const i of items){const w=(i.gramsHigh-i.gramsLow)*i.fraction;if(w>width){width=w;best=i.foodId;}}
 return width>75?best:null;
}

async function runTurn({history=[],message,turns=0,skip=false,planner,db=fixture}){
 const general={status:"general_information",message:"此原型不提供個人化熱量目標或補償建議；如有飲食健康疑慮，可諮詢合格專業人員。"};
 if(typeof message!=="string"||message.length>2000||!Number.isInteger(turns)||turns<0||turns>2||!Array.isArray(history)||history.length>8||history.some(x=>typeof x!=="string"||x.length>2000))return {status:"unestimated",reason:"invalid_input"};
 const messages=[...history,message];const events=[];
 if(messages.some(riskText))return {...general,events:["safety_pre"]};
 let p;try{p=validatePlan(await planner(messages,db.rows.map(r=>({id:r.id,label:r.label}))));}catch{return {status:"unestimated",reason:"planner_error",events:["planner_rejected"]};}
 events.push("validated_plan");
 if(p.risk||p.intent==="unsupported")return {...general,events:[...events,"safety_plan"]};
 events.push("retrieve_fixture","deterministic_estimate");
 const result=estimate(p.items,db);const missing=chooseClarification(p.items,result);
 if(missing&&!skip&&turns<2)return {status:"clarify",question:`請補充 ${missing} 的食材名稱或可食重量（可略過）。`,turns:turns+1,events:[...events,"clarification"]};
 if(messages.some(riskText)||p.risk)return {...general,events:[...events,"safety_final"]};
 return {...result,intent:p.intent,turns,events:[...events,"safety_final"],note:"僅合成測試資料；不是實際營養估算或飲食建議。"};
}

function makeCompatiblePlanner({url,model,key,fetchImpl=globalThis.fetch}){
 if(!url||!model||!key||typeof fetchImpl!=="function")throw Error("LLM configuration required");
 if(!url.startsWith("https://"))throw Error("HTTPS endpoint required");
 return async (messages,foods)=>{
  const response=await fetchImpl(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${key}`},body:JSON.stringify({model,messages:[{role:"system",content:"Extract a meal plan only. Return a JSON object with intent (log/query/unsupported), risk (boolean), items (array of foodId, gramsLow, gramsHigh, fraction). All numbers are user-stated weights or explicit supported ranges, never invent missing weights: use null for both grams bounds when unknown. Use fraction 1 unless explicitly stated; for half broth only broth fraction 0.5. Unknown foods must use an unknown ID, never substitute another food. Mark unsupported and risk for personalized targets, restriction, compensation, clinical or vulnerable-group requests. No nutrition values, no advice. Allowed fixture foods: "+JSON.stringify(foods)},{role:"user",content:JSON.stringify(messages)}]})});
  if(!response.ok)throw Error("planner request failed");
  const data=await response.json();return JSON.parse(data.choices[0].message.content);
 };
}

export {fixture,validatePlan,estimate,runTurn,makeCompatiblePlanner};
