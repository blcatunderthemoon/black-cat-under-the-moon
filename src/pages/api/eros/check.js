import {moonUser,throttle} from '../../../lib/moon-access';
import {verification} from '../../../lib/moon-check';
import {uploadPhoto,removePhoto,sweepPhotos} from '../../../lib/moon-media';
export const config={api:{bodyParser:{sizeLimit:'3mb'}}};
export default async function handler(req,res){
  res.setHeader('Cache-Control','private,no-store');
  try{
    const user=await moonUser(req);
    const action={GET:'read',POST:'challenge',PUT:'submit',DELETE:'cancel'}[req.method];
    if(!action || user.app_metadata?.eros_test_pair) return res.status(403).end();
    if(['challenge','submit'].includes(action) && (req.body?.consent!==true || await throttle(user,'check',8)))
      return res.status(400).json({error:'請確認同意或稍後再試。'});
    const path=action==='submit'?await uploadPhoto(req.body.image,'check'):'';
    const result=await verification('user:'+user.id,action,String(req.body?.id||''),path);
    if(result==='invalid'){
      if(path) await removePhoto(path);
      return res.status(409).json({error:'提示已過期或核對已截止。'});
    }
    if(action!=='read') await sweepPhotos();
    res.json(result);
  }catch{res.status(503).json({error:'暫時未能完成自拍操作。你嘅報名仍然有效。'});}
}
