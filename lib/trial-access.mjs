import {createDecipheriv} from 'node:crypto';

// Temporary production demo. Only a random invitation key can open the role ARN.
// Never accept an ARN supplied by a caller or fall back when permanent settings exist.
const expires='2027-01-01T06:10:00Z';
const sealed=Buffer.from('g04vxFH0W6dha_YrPM47G8r-Wolf8CzdA9g8TTyf730QmgS_m2ap_C1JU2zdjHud8meJ4qdBMgjzDkrj7jc1f-gdhfFOMoA','base64url');
export function trialRole(pass,now=Date.now()){
 if(process.env.VERCEL_ENV!=='production'||process.env.ODONIRA_AWS_ROLE||process.env.ODONIRA_TEST_CODE)return null;
 if(now>=Date.parse(expires))return null;
 if(typeof pass!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(pass))return null;
 try{
  const key=Buffer.from(pass,'base64url');
  if(key.toString('base64url')!==pass)return null;
  const decipher=createDecipheriv('aes-256-gcm',key,sealed.subarray(0,12));
  decipher.setAuthTag(sealed.subarray(-16));
  decipher.setAAD(Buffer.from(expires));
  return Buffer.concat([decipher.update(sealed.subarray(12,-16)),decipher.final()]).toString()
 }catch{return null}
}
