import { sign, verify, pkt } from '../../supabase/functions/_shared/jazzcash.ts';
import { createHmac } from 'node:crypto';
const salt='SALT123', f={pp_Version:'1.1',pp_Amount:'150000',pp_TxnRefNo:'T20261222120000abcde',pp_MerchantID:'MC1',pp_Password:'pw',pp_TxnType:'',ppmpf_1:'',pp_Language:'EN'};
const msg=[salt,'150000','EN','MC1','pw','T20261222120000abcde','1.1'].join('&');   // sorted keys: pp_Amount,pp_Language,pp_MerchantID,pp_Password,pp_TxnRefNo,pp_Version
const want=createHmac('sha256',salt).update(msg).digest('hex').toUpperCase();
const got=await sign(f,salt); console.log('matches independent HMAC:',got===want);
console.log('verify ok:',await verify({...f,pp_SecureHash:got},salt),'| lowercase ok:',await verify({...f,pp_SecureHash:got.toLowerCase()},salt));
console.log('tampered amount rejected:',!(await verify({...f,pp_Amount:'100',pp_SecureHash:got},salt)),'| wrong salt rejected:',!(await verify({...f,pp_SecureHash:got},'OTHER')),'| missing hash rejected:',!(await verify(f,salt)));
console.log('pkt:',pkt(new Date(Date.UTC(2026,11,22,7,5,9))));
