import {runTurn,makeCompatiblePlanner} from './agent.mjs';
const live=process.argv.includes('--llm');
const message='合成測試：麵150克、肉80克、蛋50克、湯100克但只喝一半';
const mock=async()=>({intent:'log',risk:false,items:[
 {foodId:'noodle',gramsLow:150,gramsHigh:150,fraction:1},
 {foodId:'meat',gramsLow:80,gramsHigh:80,fraction:1},
 {foodId:'egg',gramsLow:50,gramsHigh:50,fraction:1},
 {foodId:'broth',gramsLow:100,gramsHigh:100,fraction:0.5}
]});
const planner=live?makeCompatiblePlanner({url:process.env.DIETSENSE_LLM_URL,model:process.env.DIETSENSE_LLM_MODEL,key:process.env.DIETSENSE_LLM_KEY}):mock;
console.log(JSON.stringify(await runTurn({message,planner}),null,2));
