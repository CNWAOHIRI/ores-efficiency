import {tools,call} from './tools.mjs'
let state=0
function rpc(x){
 const {id,method,params}=x??{}
 const fail=(code,message)=>({id:id??null,error:{code,message}})
 if(x?.jsonrpc!=='2.0'||typeof method!=='string')return fail(-32600,'Invalid request')
 if(id===undefined){if(state===1&&method==='notifications/initialized')state=2;return}
 if(!Number.isSafeInteger(id)&&typeof id!=='string')return {id:null,error:{code:-32600,message:'Invalid ID'}}
 if(method==='initialize'){
 state=1
 const versions=['2025-11-25','2025-06-18','2025-03-26']
 return {id,result:{protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],capabilities:{tools:{}},serverInfo:{name:'ores-efficiency',version:'0.1.0'}}}
 }
 if(method==='ping')return {id,result:{}}
 if(state!==2)return fail(-32002,'Initialize first')
 if(method==='tools/list')return {id,result:{tools}}
 if(method!=='tools/call')return fail(-32601,'Unknown method')
 try{
 const result=call(params?.name,params?.arguments)
 return {id,result:{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false}}
 }catch{return fail(-32602,'Check tool, input format and size')}
}
let line='',oversize=false
process.stdin.setEncoding('utf8')
for await(const chunk of process.stdin){
 let start=0
 for(let i=0;i<chunk.length;i++)if(chunk[i]==='\n'){
 const s=line+chunk.slice(start,i)
 let r
 try{if(oversize||s.length>262144)throw Error();r=rpc(JSON.parse(s))}
 catch{r={id:null,error:{code:-32700,message:'Invalid or oversized message'}}}
 if(r&&!process.stdout.write(JSON.stringify({jsonrpc:'2.0',...r})+'\n'))await new Promise(resolve=>process.stdout.once('drain',resolve))
 line='';start=i+1;oversize=false
 }
 if(!oversize)line+=chunk.slice(start)
 if(line.length>262144){line='';oversize=true}
}
