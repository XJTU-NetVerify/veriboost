'use strict';
// Snapshot-specific static checks for USCarrier's 10-router reflected AS.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
if (!process.argv[2]) throw Error('Provide original configs path as first argument');
const source=process.argv[2];
const target=process.argv[3]||path.join(__dirname,'configs');
const core='Columbia Aiken Augusta Chester RockTTHill Lancaster Kershaw Bethune Florence Sumter'.split(' ');
const ASN=65000,RR='Columbia',loomask='255.255.255.255',wiremask='255.255.255.254';
const ipInt=s=>s.split('.').reduce((n,v)=>{assert(/^\d+$/.test(v)&&+v<=255,s);return n*256+Number(v)},0);
const ipText=n=>[24,16,8,0].map(k=>(n>>>k)&255).join('.');
function unique(map,k,v){assert(!map.has(k),'duplicate '+k);map.set(k,v)}
function singleton(a,msg){assert.equal(a.length,1,msg);return a[0]}
function group(map,k,v){if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
function load(dir){
 const hosts=new Map(),ifaces=new Map(),links=new Map(),networks=new Set(),files=fs.readdirSync(dir).sort();
 assert.equal(files.length,174);assert(files.every(f=>f.endsWith('.cfg')));
 for(const f of files){
  const raw=fs.readFileSync(path.join(dir,f),'utf8');
  const blocks=[];for(const line of raw.replaceAll('\r','').split('\n')){
   if(!line.trim()||line.trim()==='!')continue;
   if(!/^\s/.test(line))blocks.push([line.trim()]);else blocks.at(-1).push(line.trim());
  }
  const find=re=>blocks.filter(x=>re.test(x[0]));
  const host=singleton(find(/^hostname /),f)[0].slice(9);
  const bg=singleton(find(/^router bgp /),host);
  const as=+bg[0].split(' ')[2];assert(as>0,host);
  const ospf=find(/^router ospf /),ports=new Map(),peers=new Map(),maps=new Map(),lists=new Map();
  for(const port of find(/^interface /)){
   const p=port[0].split(' ')[1],ip=singleton(port.filter(s=>s.startsWith('ip address ')),host+' '+p);
   const [, ,addr,mask]=ip.split(' '),base=ipText(ipInt(addr)&ipInt(mask));
   const data={p,host,addr,mask,base,port};unique(ports,p,data);unique(ifaces,addr,data);
   assert(!port.includes('shutdown'),host+' '+p);
   if(mask===wiremask)group(links,base,data);else {assert(!networks.has(base),base);networks.add(base)}
  }
  for(const l of bg.filter(x=>x.startsWith('neighbor '))){
   const [,addr,...args]=l.split(' ');group(peers,addr,args.join(' '));
  }
  for(const m of find(/^route-map /))group(maps,m[0].split(' ')[1],m);
  for(const m of find(/^ip prefix-list /))group(lists,m[0].split(' ')[2],m);
  const nets=bg.filter(x=>x.startsWith('network '));
  assert.deepEqual(nets.slice().sort(),Array.from(ports.values()).filter(x=>x.mask==='255.255.255.0').map(x=>'network '+x.base+' mask '+x.mask).sort(),host+' BGP networks');
  assert(!blocks.flat().some(x=>/^redistribute |^bgp redistribute-internal/.test(x)),host+' redistribution');
  unique(hosts,host,{host,f,raw,bg,as,ospf,ports,peers,maps,lists,nets});
 }
 for(const [base,ends] of links){assert.equal(ends.length,2,base);assert.notEqual(ends[0].host,ends[1].host,base)}
 return {hosts,links,ifaces,files};
}
const old=load(source),out=load(target),hosts=out.hosts;
assert.deepEqual(old.files,out.files);
assert.equal(old.links.size,205);
assert.deepEqual(old.links,out.links);
assert.equal(new Set(Array.from(old.hosts.values(),n=>n.as)).size,174);
assert.equal(new Set(Array.from(hosts.values(),n=>n.as)).size,165);
const internal=[],external=[],boundary=[],expected=new Map(),adj=new Map(),changed=[],bgpPorts=new Map();
for(const [base,[a,b]] of out.links){
 const aa=hosts.get(a.host),bb=hosts.get(b.host);
 const both=aa.as===bb.as;
 const pair=[a.host,b.host];
 if(both){
  internal.push(pair);
  for(const [x,y] of [[a,b],[b,a]]){
   group(expected,x.host,'network '+base+' 0.0.0.1 area 0');group(adj,x.host,y.host);
  }
 }else{
  external.push(pair);
  if(aa.as===ASN||bb.as===ASN)boundary.push(pair);
 }
 for(const [x,y] of [[a,b],[b,a]]){
  assert(old.hosts.get(x.host).peers.get(y.addr)?.includes('remote-as '+old.hosts.get(y.host).as),x.host+' old '+y.addr);
  if(!both)group(bgpPorts,x.host,y.addr)
 }
}
let counts={i:0,e:0,network:0,policies:0};
for(const [h,n] of hosts){
 const before=old.hosts.get(h),central=core.includes(h),rr=h===RR;
 if(before.raw!==n.raw)changed.push(h);
 assert.equal(n.f,before.f);assert.equal(n.as,central?ASN:before.as,h);
 for(const [p,v] of before.ports)assert.deepEqual(n.ports.get(p),v,h+' '+p);
 assert.equal(n.ports.size,before.ports.size+Number(central));
 assert.deepEqual(n.nets,before.nets,h+' network');
 counts.network+=n.nets.length;
 const required=(bgpPorts.get(h)||[]).slice();
 if(central){
  const loop=n.ports.get('Loopback0');assert(loop&&loop.mask===loomask,h);
  assert.equal(loop.addr,'10.255.0.'+(core.indexOf(h)+1), h+' assigned Loopback0');
  assert(n.bg.includes('bgp router-id '+loop.addr),h);
  const proc=singleton(n.ospf,h);
  assert.equal(proc[0],'router ospf 1');
  assert.deepEqual(proc.slice(1).sort(),['router-id '+loop.addr,'passive-interface Loopback0','network '+loop.addr+' 0.0.0.0 area 0',...expected.get(h)].sort(),h+' ospf scope');
  for(const t of (rr?core.slice(1):[RR]))required.push(hosts.get(t).ports.get('Loopback0').addr);
 }else{
  assert.equal(n.ospf.length,0,h);
  const change=before.raw.replace(/^ neighbor ([0-9.]+) remote-as \d+$/gm,(l,a)=>' neighbor '+a+' remote-as '+hosts.get(out.ifaces.get(a).host).as);
  assert.equal(n.raw,change,h+' external router content');
 }
 assert.deepEqual([...n.peers.keys()].sort(),required.sort(),h+' expected peers');
 for(const [peer,params] of n.peers){
  const target=out.ifaces.get(peer),other=hosts.get(target.host);
  assert.equal(singleton(params.filter(s=>s.startsWith('remote-as ')),h+' '+peer),'remote-as '+other.as,h+' '+peer);
  if(other.as===n.as){
   counts.i++;
   assert.equal(target.p,'Loopback0',h);
   assert.equal(other.host===RR,!rr);
   assert.deepEqual(params.filter(s=>!s.startsWith('description ')).sort(),['remote-as 65000','send-community','update-source Loopback0','next-hop-self',...(rr?['route-reflector-client']:[])].sort(),h);
   assert(other.peers.has(n.ports.get('Loopback0').addr),h+' iBGP reciprocal')
  }else{
   counts.e++;
   const prior=before.peers.get(peer);
   assert.deepEqual(params,prior.map(x=>x.startsWith('remote-as ')?'remote-as '+other.as:x),h+' external options');
   assert(other.peers.has(ipText(ipInt(peer)^1)),h+' eBGP reciprocal');
   for(const ref of params.filter(s=>s.startsWith('route-map '))){
    const m=ref.split(' ')[1];counts.policies++;
    assert(n.maps.has(m),h+' '+m);
    assert.deepEqual(n.maps.get(m),before.maps.get(m),h+' '+m);
    for(const s of n.maps.get(m).flat().filter(l=>l.startsWith('match ip address prefix-list '))){
     for(const k of s.split(' ').slice(4)){assert(n.lists.has(k),h+' '+k);assert.deepEqual(n.lists.get(k),before.lists.get(k),h+' '+k)}
    }
   }
  }
 }
}
assert.equal(counts.e,external.length*2);assert.equal(counts.i,18);assert.equal(counts.network,190);
function explore(start,skipEdge=null,skipHost=null){
 const hop=new Map([[start,0]]);for(const [h,d] of hop)for(const v of adj.get(h))if(!hop.has(v)&&v!==skipHost&&!(skipEdge&&skipEdge.includes(h)&&skipEdge.includes(v)))hop.set(v,d+1);return hop;
}
const reach=core.map(h=>explore(h));
assert(reach.every(m=>m.size===10));
const bridges=internal.filter(e=>explore(RR,e).size<10),cuts=core.filter(h=>explore(h===RR?core[1]:RR,null,h).size<9);
assert.equal(boundary.length,9);
assert.equal(internal.length,11);
assert.equal(external.length,194);
assert.equal(changed.length,19);
assert.deepEqual(bridges,[]);
assert.deepEqual(cuts,[RR]);
const insideBorder=new Set(boundary.flat().filter(x=>core.includes(x)));
assert.equal(insideBorder.size,6);
assert(insideBorder.has(RR));
const worstAfterSingleLink=Math.max(...internal.flatMap(e=>[...explore(RR,e).values()]));
console.log('Static comparison passed',JSON.stringify({files:hosts.size,changed:changed.length,unchanged:hosts.size-changed.length,coreBorderDevices:insideBorder.size,worstAfterSingleLink,physicalLinks:out.links.size,externalPairs:external.length,coreOSPF:internal.length,coreBoundary:boundary.length,ibgpPairs:counts.i/2,origins:counts.network,policyBindings:counts.policies,coreDiameter:Math.max(...reach.flatMap(m=>[...m.values()])),maxHopsToRR:Math.max(...reach[0].values()),bridges,cuts}));
