import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {traeModel} from './trae-model.mjs';
import {startServer} from './server.mjs';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'clock-trae-'));
let server,seen,fail=false;
const fixture=path.join(dir,'fixture');
function mock(code){fs.writeFileSync(fixture,'#!'+process.execPath+'\n'+code,{mode:0o700});}
try{
  mock(`let raw='';process.stdin.on('data',b=>raw+=b);process.stdin.on('end',()=>{if(!process.argv.includes('--ignore-user-config')||!process.argv.includes('--disallowed-tool')||!raw.includes('HISTORY_SENTINEL'))process.exit(1);console.error('PRIVATE_CREDENTIAL_SENTINEL');console.log('not json');console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'中文回答'}}));});`);
  assert.equal((await traeModel([{role:'user',content:'HISTORY_SENTINEL'}],{cli:fixture})).text,'中文回答');
  mock(`console.error('PRIVATE_CREDENTIAL_SENTINEL');process.exit(1);`);
  await assert.rejects(traeModel([],{cli:fixture}),e=>!e.message.includes('PRIVATE_CREDENTIAL_SENTINEL')&&e.message.includes('未能回答'));
  mock(`setInterval(()=>{},1000);`);await assert.rejects(traeModel([],{cli:fixture,timeout:30}),/超过/);
  mock(`const {spawn}=require('node:child_process');spawn(process.execPath,['-e','setTimeout(()=>process.exit(0),1200)'],{stdio:['ignore','inherit','inherit']});setInterval(()=>{},1000);`);
  let started=Date.now();await assert.rejects(traeModel([],{cli:fixture,timeout:300}),/超过/);assert.ok(Date.now()-started<800,'timeout must reject without waiting for inherited pipes to close');
  mock(`console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'最终回答'}}));console.log(JSON.stringify({type:'turn.completed'}));setInterval(()=>{},1000);`);
  started=Date.now();assert.equal((await traeModel([],{cli:fixture,timeout:2000})).text,'最终回答');assert.ok(Date.now()-started<1000,'completed turn must not wait for CLI exit');
  await assert.rejects(async()=>traeModel([],{cli:null}),/未找到/);
  const model=async messages=>{seen=messages;if(fail)throw Error('连接测试失败');return {text:JSON.stringify({text:'收到本局与历史',playerInfo:'玩家信息'}),provider:'trae',model:'TRAE 默认模型'};};
  const options={port:0,localDir:dir,findTrae:()=>fixture,trae:model};
  server=startServer(options);await new Promise(r=>server.once('listening',r));
  let url='http://127.0.0.1:'+server.address().port,token=(await(await fetch(url+'/api/bootstrap')).json()).token;
  const api=async(route,body)=>{const res=await fetch(url+'/api/'+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','x-clock-token':token},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,...await res.json()};};
  fail=true;assert.equal((await api('trae-enable',{})).status,400);assert.equal((await api('config')).provider,'deepseek');fail=false;
  assert.equal((await api('trae-enable',{})).trae.enabled,true);
  const snap={gameId:'trae-smoke',players:Array.from({length:5},(_,i)=>({seat:i+1,role:'washerwoman'})),assessment:{index:50},roleRules:[{id:'washerwoman',ability:'首夜获得信息'}]};
  const revision=(await api('snapshot',snap)).revision;
  const answer=await api('chat',{revision,question:'今夜怎么做',history:[{role:'user',content:'前一问'}]});
  assert.equal(answer.reply.source,'trae');assert.equal(answer.reply.playerInfo,'玩家信息');assert.ok(seen[1].content.includes('roleRules'));assert.equal(seen[2].content,'前一问');assert.equal(seen.at(-1).content,'今夜怎么做');
  await new Promise(r=>server.close(r));server=startServer(options);await new Promise(r=>server.once('listening',r));url='http://127.0.0.1:'+server.address().port;token=(await(await fetch(url+'/api/bootstrap')).json()).token;assert.equal((await api('config')).trae.enabled,true);
  assert.equal((await api('config')).profiles.deepseek,undefined);
  console.log('PASS TRAE: CLI parsing, no credential leak, immediate timeout with inherited pipes, completed turn without exit, missing CLI, failed enable rollback, automatic chat context, player cue, persistent config');
}finally{if(server)await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
