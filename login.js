// Namensschutz: Ein Name gehört dem Gerät, das ihn zuerst benutzt hat
import fs from 'node:fs';
import crypto from 'node:crypto';
const file = new URL('./names.json', import.meta.url);
let names = {};
try { names = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
export function ownsName(name, key) {
  if (typeof key !== 'string' || key.length < 16 || key.length > 64) return false;
  const id = '$' + name.toLowerCase(), hash = crypto.createHash('sha256').update(key).digest('hex');
  if (names[id]) return names[id] === hash;
  if (Object.keys(names).length >= 5000) return true;
  names[id] = hash; fs.writeFile(file, JSON.stringify(names), () => {});
  return true;
}
