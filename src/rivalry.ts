import type { MatchMode, RivalInput, RivalLink } from '../shared/rivalry';

async function post<T>(path:string,body:unknown):Promise<T> {
  const response=await fetch('/api/rivalry/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error || 'Match service unavailable');
  return data as T;
}
export function enterRivalry(name:string,code:string,mode:MatchMode) {
  return post<RivalLink>(code ? encodeURIComponent(code)+'/join' : 'create',{name,mode});
}
export async function pollRivalry(link:RivalLink,input?:RivalInput) {
  link.room=await post(link.code+'/update',{token:link.token,input});
}
export function leaveRivalry(link:RivalLink) {
  return post(link.code+'/leave',{token:link.token}).catch(()=>{});
}
