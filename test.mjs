import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {tools,call} from './tools.mjs'
const e={action:'test',state:'v1',result:'error',failed:true}
const change={graph:{a:[],b:['a'],c:[]},changed:['a']}
const tests={one:['a'],two:['b'],three:['c']}
const ev={id:'ci',revision:'x',ref:'run/3',pass:true}
const check={required:['ci'],revision:'x',evidence:[ev]}
const billing={rates:{input:3,cached:0.3,write:3.75,output:15},tasks:[true,false].map((success,i)=>({id:String(i),success,extraUSD:0.01,calls:[{input:1000,cached:1000,write:1000,output:1000}]}))}
const cases=[
 [billing,r=>r.usdPerSuccess===0.0641],
 [{events:[e,e,e]},r=>r.decision==='change_strategy'],
 [{log:'Exit clean\nTypeError: a\nTypeError: a'},r=>r.firstSignal===2&&r.groups[0].count===2],
 [check,r=>r.accepted],
 [{...change,tests,release:false},r=>r.selected.join()==='one,two'],
 [change,r=>r.affected.join()==='a,b'],
 [{requests:[{input:100,cached:0,prefixId:'a'},{input:100,cached:50,prefixId:'a'}]},r=>r.hitFraction===0.25],
 [{previous:{a:'v1'},current:{a:'v1',b:'v2'},hasBaseline:true},r=>r.read.join()==='b'],
 [{items:[{id:'a',required:true,tokens:50,score:1}],budget:10},r=>r.overBudget],
 [{models:[{id:'a',cost:0.01,success:0.5,retryCost:0.1,retrySuccess:1}],minSuccess:0.9},r=>r.ranked[0].costPerSuccess===0.06]]
const messages=[{id:0,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'ores-client',version:'1'}}},{method:'notifications/initialized'},{id:1,method:'tools/list'},...tools.map(({name},i)=>({id:i+2,method:'tools/call',params:{name,arguments:cases[i][0]}}))]
const input=messages.map(x=>JSON.stringify({jsonrpc:'2.0',...x})).join('\n')+'\n'
const results=execFileSync(process.execPath,['server.mjs'],{input,encoding:'utf8'}).trim().split('\n').map(s=>JSON.parse(s))
assert.equal(results[1].result.tools.length,10)
cases.forEach(([,ok],i)=>{assert(ok(results[i+2].result.structuredContent));assert.throws(()=>call(tools[i].name,{}));console.log('PASS',tools[i].name)})
assert.equal(call('run_guard',{events:[e,e,{...e,state:'v2'}]}).decision,'continue')
assert.equal(call('task_verify',{...check,revision:'y'}).accepted,false)
assert.equal(call('task_verify',{...check,evidence:[ev,{...ev,pass:false}]}).accepted,false)
assert(call('test_select',{...change,tests,release:true}).full)
assert(call('test_select',{...change,tests:{one:['a']},release:false}).full)
assert(call('impact_scope',{...change,changed:['unknown']}).full)
assert.equal(call('cost_audit',{...billing,tasks:billing.tasks.slice(1)}).usdPerSuccess,null)
assert.equal(call('execution_memory',{...cases[7][0],hasBaseline:false}).read.length,2)
console.log('PASS 10 MCP calls, 10 invalid inputs and 8 edge cases')
if(process.argv.includes('--examples'))console.log(JSON.stringify(messages.slice(3).map(m=>m.params),null,2))
