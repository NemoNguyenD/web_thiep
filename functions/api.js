// POST /api — chỉ cho phép các chức năng công khai; chuyển tiếp tới Google Apps Script.
// Quản trị KHÔNG đi qua web: admin làm trên Google Sheet (menu "Thiệp cưới").
import {json,gas,purge,rateLimited} from '../lib/cf.js';
const PUBLIC=new Set(['templates','addRsvp','addWish','health']);
const WRITE=new Set(['addRsvp','addWish']);
export async function onRequestPost({request,env}){
  let body;try{body=await request.json()}catch(e){return json({ok:false,error:'Dữ liệu không hợp lệ.'},400)}
  if(!body||typeof body.action!=='string'||!PUBLIC.has(body.action))return json({ok:false,error:'Chức năng không tồn tại.'},404);
  if(JSON.stringify(body).length>8000)return json({ok:false,error:'Dữ liệu quá lớn.'},413);
  if(WRITE.has(body.action)){
    if(body.hp)return json({ok:true,data:{}});                                   // bẫy bot (honeypot): giả vờ thành công
    if(await rateLimited(request,Number(env.RATE_LIMIT||6)))return json({ok:false,error:'Bạn gửi quá nhanh, vui lòng thử lại sau 1 phút.'},429);
  }
  const res=await gas(env,body);
  if(res.purge){await purge(new URL(request.url).origin,res.purge);delete res.purge}
  return json(res,res.ok?200:(res.code>=400&&res.code<600?res.code:400));
}
export function onRequestGet(){return json({ok:true,data:'Thiệp Cưới API v5'})}
