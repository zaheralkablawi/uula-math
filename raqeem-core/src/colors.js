// SPDX-License-Identifier: UNLICENSED
import { table } from './table.js';

const COLORNAME=table({'أرجواني':'#fe00fe','أحمر':'#e0322b','أزرق':'#1f71de','أسود':'#000000','أخضر':'#1f9d55','أصفر':'#ffe600','بنفسجي':'#b58cff','وردي':'#fe00fe','برتقالي':'#f08a24','أبيض':'#ffffff','رمادي':'#8a94a3'});
const colKey=t=>t.trim().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\u064B-\u0652\u0640]/g,'');
const COLORN=table(Object.fromEntries(Object.entries(COLORNAME).map(([k,v])=>[colKey(k),v])));
const colorOf=t=>COLORNAME[t.trim()]||COLORN[colKey(t)]||null;
const safeColor=t=>{ t=String(t||'').trim(); return /^(#[0-9a-f]{3,8}|[a-z]{3,20}|(rgba?|hsla?)\([0-9.,%\s]+\))$/i.test(t) ? t : null; };

export { COLORNAME, colKey, COLORN, colorOf, safeColor };
