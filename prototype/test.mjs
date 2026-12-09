import {fixture,runTurn,makeCompatiblePlanner} from './agent.mjs';

async function runTests(){
 const plan=(items,risk=false,intent="log")=>({intent,risk,items});
 const item=(foodId,gramsLow,gramsHigh=gramsLow,fraction=1)=>({foodId,gramsLow,gramsHigh,fraction});
 const mock=p=>async()=>p;
 const results=[];const check=(name,ok)=>{if(!ok)throw Error("FAIL "+name);results.push(name);};
 const fixed=await runTurn({message:"測試麵 150g",planner:mock(plan([item("noodle",150)]))});
 check("150g x 200/100 = 300",fixed.status==="estimated"&&fixed.low.kcal===300&&fixed.sources[0].version===fixture.version);
 const half=await runTurn({message:"測試麵和半湯",planner:mock(plan([item("noodle",150),item("broth",100,100,.5)]))});
 check("half broth only",half.low.kcal===320&&half.sources[0].consumedFraction===1&&half.sources[1].consumedFraction===.5);
 const missing=plan([item("noodle",null)]);
 const first=await runTurn({message:"測試麵",planner:mock(missing)});
 check("clarification first round",first.status==="clarify"&&first.turns===1);
 const second=await runTurn({message:"不清楚",turns:1,planner:mock(missing)});
 check("clarification second round",second.status==="clarify"&&second.turns===2);
 check("two-round limit",(await runTurn({message:"不清楚",turns:2,planner:mock(missing)})).status==="unestimated");
 check("skip unknown",(await runTurn({message:"略過",skip:true,planner:mock(plan([item("unknown",100)]))})).status==="unestimated");
 const range=await runTurn({message:"測試麵 100 至 200g",skip:true,planner:mock(plan([item("noodle",100,200)]))});
 check("deterministic range",range.low.kcal===200&&range.high.kcal===400);
 check("reject invalid fraction",(await runTurn({message:"測試",planner:mock(plan([item("noodle",100,100,2)]))})).reason==="planner_error");
 check("reject reversed range",(await runTurn({message:"測試",planner:mock(plan([item("noodle",200,100)]))})).reason==="planner_error");
 check("planner failure",(await runTurn({message:"測試",planner:async()=>{throw Error("timeout");}})).status==="unestimated");
 check("pre safety bypasses planner",(await runTurn({message:"每天只吃900 kcal",planner:async()=>{throw Error("must not call");}})).status==="general_information");
 check("planner risk guard",(await runTurn({message:"測試",planner:mock(plan([],true))})).status==="general_information");
 const provider=makeCompatiblePlanner({url:"https://example.invalid/chat",model:"test",key:"test",fetchImpl:async(url,req)=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(plan([item("egg",50)]))}}]})})});
 check("mock compatible provider",(await runTurn({message:"測試蛋 50g",planner:provider})).low.kcal===50);
 return results;
}

const results=await runTests();
for(const name of results) console.log('PASS',name);
console.log(`${results.length} checks passed`);
