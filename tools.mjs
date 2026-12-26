// Ores Tech | Local efficiency tools. No model or filesystem access.
import {isDeepStrictEqual as same} from 'node:util'
const check=x=>{if(!x)throw Error('Invalid data')}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const str=x=>typeof x==='string'&&x.trim().length>0
const num=x=>Number.isFinite(x)&&x>=0
const int=x=>Number.isSafeInteger(x)&&x>=0
const list=x=>Array.isArray(x)&&x.length<=2000
const names=x=>list(x)&&x.every(str)&&new Set(x).size===x.length
const sum=x=>x.reduce((a,b)=>a+b,0)
const round=x=>{check(num(x));return +x.toFixed(10)}
const categories=['input','cached','write','output']
export function audit({rates,tasks}){
 check(categories.every(k=>Object.hasOwn(rates,k)&&num(rates[k]))&&tasks.length&&names(tasks.map(t=>t.id)))
 let solved=0
 const details=tasks.map(t=>{
 check(typeof t.success==='boolean'&&list(t.calls)&&t.calls.length&&num(t.extraUSD))
 if(t.success)solved++
 const costs=Object.fromEntries(categories.map(k=>[k,sum(t.calls.map(c=>{
 check(obj(c)&&int(c[k]));return c[k]*rates[k]/1e6
 }))]))
 return {id:t.id,...costs,total:round(sum(Object.values(costs))+t.extraUSD)}
 })
 const total=round(sum(details.map(d=>d.total)))
 return {totalUSD:total,solved,attempted:tasks.length,usdPerSuccess:solved?round(total/solved):null,details}
}
export function guard({events}){
 check(events.length&&events.every(e=>['action','state','result'].every(k=>str(e[k]))&&typeof e.failed==='boolean'))
 const last=events.at(-1)
 let n=0
 for(const e of events.slice().reverse()){
 if(!e.failed||e.state!==last.state||e.action!==last.action||e.result!==last.result)break
 n++
 }
 return {identicalFailures:n,decision:n>=3?'change_strategy':n===2?'warn':'continue'}
}
export function trace({log}){
 const groups=new Map()
 log.split(/\r?\n/).forEach((line,i)=>{
 const m=line.match(/\b(TS\d{4,5}|ERR_[A-Z_]+|E[A-Z]{3,}|[A-Za-z]*Error|FAIL|FATAL|ERROR)\b/)
 if(!m)return
 const key=line.trim()
 if(!groups.has(key))groups.set(key,{marker:m[0],count:0,first:i+1,last:i+1})
 const g=groups.get(key);g.count++;g.last=i+1
 })
 return {firstSignal:groups.values().next().value?.first??null,groups:[...groups.values()]}
}
export function verify({revision,required,evidence}){
 check(required.length&&names(required))
 const results=required.map(id=>{
 const matches=evidence.filter(e=>e.id===id&&e.revision===revision&&str(e.ref))
 return {id,status:matches.some(e=>e.pass===false)?'fail':matches.length&&matches.every(e=>e.pass===true)?'pass':'unverified',refs:matches.map(e=>e.ref)}
 })
 return {accepted:results.every(r=>r.status==='pass'),results}
}
export function impact({graph,changed}){
 check(names(changed)&&changed.length)
 const reverse=new Map()
 for(const [k,v] of Object.entries(graph)){
 check(str(k)&&names(v))
 for(const dep of v){
 if(!Object.hasOwn(graph,dep))return {full:true,reason:'unknown dependency'}
 if(!reverse.has(dep))reverse.set(dep,[])
 reverse.get(dep).push(k)
 }}
 const seen=new Set(changed)
 for(const x of seen){
 if(!Object.hasOwn(graph,x)||/lock|config|package\.json|requirements\.txt/i.test(x))return {full:true,reason:'unknown or shared change'}
 for(const child of reverse.get(x)||[])seen.add(child)
 }
 return {full:false,affected:[...seen]}
}
export function select({graph,changed,tests,release}){
 const all=Object.keys(tests)
 check(all.length&&names(all))
 const result=impact({graph,changed})
 const full=reason=>({full:true,selected:all,reason})
 if(release||result.full)return full(release?'release':result.reason)
 const covered=new Set(),selected=[]
 for(const [test,deps] of Object.entries(tests)){
 if(!names(deps)||!deps.length||deps.some(k=>!Object.hasOwn(graph,k)))return full('incomplete map')
 if(deps.some(k=>result.affected.includes(k)))selected.push(test)
 deps.forEach(k=>covered.add(k))
 }
 return result.affected.every(k=>covered.has(k))?{full:false,selected}:full('coverage gap')
}
function cache({requests}){
 check(requests.length)
 let total=0,hits=0,misses=0
 for(const [i,r] of requests.entries()){
 check(int(r.input)&&int(r.cached)&&r.cached<=r.input&&str(r.prefixId))
 total+=r.input;hits+=r.cached
 if(i&&requests[i-1].prefixId===r.prefixId&&!r.cached)misses++
 }
 return {tokens:total,cached:hits,hitFraction:total?hits/total:null,repeatPrefixZeroHits:misses}
}
function memory({previous,current,hasBaseline}){
 for(const x of [previous,current])check(Object.values(x).every(str))
 return {read:Object.keys(current).filter(k=>!hasBaseline||!Object.hasOwn(previous,k)||previous[k]!==current[k]),removed:Object.keys(previous).filter(k=>!Object.hasOwn(current,k))}
}
function context({items,budget}){
 check(int(budget)&&names(items.map(x=>x.id))&&items.every(x=>int(x.tokens)&&x.tokens&&num(x.score)&&typeof x.required==='boolean'))
 let used=0
 const selected=[],omitted=[]
 for(const x of [...items].sort((a,b)=>Number(b.required)-Number(a.required)||b.score/b.tokens-a.score/a.tokens)){
 if(x.required||used+x.tokens<=budget){used+=x.tokens;selected.push(x.id)}
 else omitted.push(x.id)
 }
 return {selected,omitted,used,overBudget:used>budget}
}
function route({models,minSuccess}){
 check(num(minSuccess)&&minSuccess<=1&&names(models.map(m=>m.id)))
 const ranked=models.map(m=>{
 check(num(m.cost)&&num(m.success)&&m.success<=1&&num(m.retryCost)&&num(m.retrySuccess)&&m.retrySuccess<=1)
 const p=m.success+(1-m.success)*m.retrySuccess
 return {id:m.id,completion:p,costPerSuccess:p?round((m.cost+(1-m.success)*m.retryCost)/p):null}
 }).filter(m=>m.completion>=minSuccess&&m.costPerSuccess!==null).sort((a,b)=>a.costPerSuccess-b.costPerSuccess)
 return {selected:ranked[0]?.id??null,ranked}
}
const specs=[
 ['cost_audit','rates in USD per million for disjoint input,cached,write,output. Tasks contain id,success,extraUSD,calls with those four counts.',{rates:'object',tasks:'objects'},audit],
 ['run_guard','Advise on consecutive failures. Each event needs action,state,result strings and failed boolean.',{events:'objects'},guard],
 ['failure_trace','Locate common error markers and group exact repeated log lines. No root cause inference.',{log:'string'},trace],
 ['task_verify','Match required IDs to evidence with id, revision, ref and pass boolean. Caller verifies evidence authenticity.',{revision:'string',required:'strings',evidence:'objects'},verify],
 ['test_select','Map graph modules to dependencies and test names to covered modules. Release always selects full suite.',{graph:'object',changed:'strings',tests:'object',release:'boolean'},select],
 ['impact_scope','Reverse dependency closure. Graph maps all modules to their dependencies.',{graph:'object',changed:'strings'},impact],
 ['cache_audit','Supply chronological requests with prefixId, total input and cached token counts.',{requests:'objects'},cache],
 ['execution_memory','Compare caller-maintained ID to version maps. Set hasBaseline false after context loss.',{previous:'object',current:'object',hasBaseline:'boolean'},memory],
 ['context_select','Greedy selection by score per token. Items need id, tokens, score and required boolean.',{items:'objects',budget:'number'},context],
 ['route_optimize','Compare expected USD per success. Supply id,cost,success,retryCost,retrySuccess conditional on first failure.',{models:'objects',minSuccess:'number'},route]]
export const tools=specs.map(([name,description,props])=>({name,description,inputSchema:{type:'object',properties:Object.fromEntries(Object.entries(props).map(([k,t])=>[k,t.endsWith('s')?{type:'array',items:{type:t.slice(0,-1)},maxItems:2000}:{type:t}])),required:Object.keys(props),additionalProperties:false},annotations:{readOnlyHint:true,openWorldHint:false}}))
export function call(name,args){
 const i=tools.findIndex(t=>t.name===name)
 check(i>=0&&obj(args))
 const s=tools[i].inputSchema
 check(Object.keys(args).length===s.required.length)
 const valid=(v,t)=>t==='object'?obj(v):t==='string'?str(v):typeof v===t
 for(const [k,p] of Object.entries(s.properties)){
 const v=args[k]
 check(Object.hasOwn(args,k)&&(p.items?list(v)&&v.every(x=>valid(x,p.items.type)):valid(v,p.type)))
 }
 const result=specs[i][3](args)
 check(JSON.stringify(result).length<200000)
 return result
}
