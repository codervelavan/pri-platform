import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Writable } from 'node:stream';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'synthetic-local-test-secret-not-for-deployment';
let queries = [], modelOutput = '{}', upstreamFailure = false;
mock.module('../db.js', { defaultExport: { query: async (sql, values) => {
  queries.push({ sql, values });
  return { rows: sql.startsWith('INSERT INTO resumes') ? [{ id: 1, extracted_text: values[4] }] : [] };
}}});
mock.module('groq-sdk', { defaultExport: class { chat = { completions: { create: async () => ({ choices: [{ message: { content: modelOutput } }] }) } }; } });
mock.module('node-fetch', { defaultExport: async (url) => {
  if (upstreamFailure) return { ok: false, json: async () => ({ data: { matchedUser: null } }) };
  const body = url.includes('leetcode') ? { data: { matchedUser: { submitStats: { acSubmissionNum: [{difficulty:'All',count:12},{difficulty:'Easy',count:8},{difficulty:'Medium',count:4}] }, profile: {ranking:123} } } }
    : url.includes('/repos?') ? [{name:'synthetic-api',language:'Python',stargazers_count:2,html_url:'https://example.com/demo'}]
    : { public_repos: 1 };
  return { ok: true, json: async () => body };
}});
mock.module('cloudinary', { namedExports: { v2: {
  config() {}, uploader: { upload_stream(_opts, done) {
    return new Writable({ write(_chunk,_enc,next) { next(); }, final(next) { done(null,{secure_url:'https://example.com/synthetic.pdf',public_id:'synthetic'}); next(); } });
  }}
}}});
let server, base;
const token = jwt.sign({id:1,role:'student'},process.env.JWT_SECRET);
before(async () => { const {default:app}=await import('../index.js'); server=app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r)); base=`http://127.0.0.1:${server.address().port}`; });
after(async () => { await new Promise(r=>server.close(r)); });
async function post(path,body,auth=token) { return fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${auth}`}:{})},body:JSON.stringify(body)}); }

test('protected profile route rejects missing and invalid tokens',async()=>{
  assert.equal((await post('/profile/github',{username:'synthetic'},null)).status,401);
  assert.equal((await post('/profile/github',{username:'synthetic'},'invalid')).status,401);
});
test('expired token is rejected',async()=>{
  assert.equal((await post('/profile/github',{},jwt.sign({id:1},process.env.JWT_SECRET,{expiresIn:-1}))).status,401);
});
test('profile routes reject missing usernames',async()=>{
  for(const path of ['/profile/github','/profile/leetcode']) assert.equal((await post(path,{})).status,400);
});
test('GitHub fixture is aggregated and persisted for authenticated user',async()=>{
  queries=[]; const response=await post('/profile/github',{username:'synthetic'}); assert.equal(response.status,200);
  const data=await response.json(); assert.deepEqual(data.topLanguages,['Python']); assert.equal(data.totalStars,2);
  assert.ok(queries.some(q=>q.sql.includes('INSERT INTO github_data') && q.values[0]===1));
});
test('LeetCode fixture is mapped and persisted',async()=>{
  queries=[]; const response=await post('/profile/leetcode',{username:'synthetic'}); assert.equal(response.status,200);
  const data=await response.json(); assert.equal(data.total_solved,12); assert.equal(data.hard_solved,0);
  assert.ok(queries.some(q=>q.sql.includes('INSERT INTO leetcode_data') && q.values[0]===1));
});
test('missing upstream profiles return 404',async()=>{
  upstreamFailure=true;
  try { for(const path of ['/profile/github','/profile/leetcode']) assert.equal((await post(path,{username:'missing'})).status,404); }
  finally { upstreamFailure=false; }
});
test('synthetic PDF is parsed through the actual upload route',async()=>{
  queries=[]; const form=new FormData(); form.set('resume',new Blob([await readFile(new URL('./fixtures/synthetic_profile.pdf',import.meta.url))],{type:'application/pdf'}),'synthetic.pdf');
  const response=await fetch(base+'/resume/upload',{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form});
  assert.equal(response.status,200); const data=await response.json(); assert.match(data.resume.extracted_text,/Demo Analyst/); assert.ok(data.textLength>30);
});
test('model JSON is decoded and malformed output fails explicitly',async()=>{
  modelOutput='```json\n{"name":"Synthetic Analyst","skills":{"technical":["Python"]}}\n```';
  const response=await post('/resume/generate',{messages:[{role:'user',content:'Fictional analyst skilled in Python.'}]});
  assert.equal(response.status,200); assert.equal((await response.json()).name,'Synthetic Analyst');
  modelOutput='not JSON'; assert.equal((await post('/resume/generate',{messages:[]})).status,500);
});
