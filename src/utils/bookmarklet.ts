import type { ProductSpecification } from '../types/product';

export interface BookmarkletClipPayload {
  u: string; // product URL
  t: string; // product title from h1 / og:title / document.title
  i?: string; // og:image
  x: string; // top visible page innerText snippet (header/price/shop)
  specs?: ProductSpecification[]; // structured DOM specs from "ข้อมูลจำเพาะของสินค้า"
  specsText?: string; // raw text fallback of "ข้อมูลจำเพาะของสินค้า" section
  desc?: string; // extracted "รายละเอียดสินค้า" / Product Description block
  ld?: {
    name?: string;
    description?: string;
    price?: string | number;
    highPrice?: string | number;
    rating?: string | number;
    brand?: string;
  } | null;
  ts?: number;
}

/**
 * Builds a self-contained javascript: Bookmarklet that runs inside the user's
 * active Shopee or TikTok Shop browser tab (already logged in & rendered),
 * extracts DOM text, "ข้อมูลจำเพาะของสินค้า" specifications, "รายละเอียดสินค้า"
 * description block, and metadata, then hands it off to PriceLens via URL hash.
 */
export function buildBookmarkletCode(appOrigin: string): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const originJson = JSON.stringify(cleanOrigin);

  const fnSource = `(function(){try{var d=document,u=location.href,h1=d.querySelector('h1'),ogT=d.querySelector('meta[property="og:title"]'),ogI=d.querySelector('meta[property="og:image"]'),t=(h1&&h1.innerText&&h1.innerText.trim().length>5?h1.innerText.trim():'')||(ogT&&ogT.content)||d.title||'',i=(ogI&&ogI.content)||'',root=d.querySelector('main')||d.body,full=(root?root.innerText:'').replace(/\\r/g,''),x=full.split('\\n').map(function(l){return l.trim()}).filter(function(l){return l.length>0}).slice(0,130).join('\\n').slice(0,3400),specs=[],specsText='',desc='';var spm=full.match(/(?:^|\\n)[ \\t]*(?:ข้อมูลจำเพาะของสินค้า|ข้อมูลจำเพาะ|Product Specifications|Specifications)[ \\t]*[:：]?[ \\t]*\\n([\\s\\S]*)/i);if(spm&&spm[1]){var sb=spm[1],ssm=sb.match(/\\n[ \\t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product|คะแนนของสินค้า|Product Ratings)(?:[ \\t]*\\n|$)/i);if(ssm)sb=sb.slice(0,ssm.index);specsText=sb.trim().slice(0,2000)}try{var els=d.querySelectorAll('h2,h3,div,section');for(var ei=0;ei<els.length&&!specs.length;ei++){var el=els[ei];if(el.children.length<=1&&/^(ข้อมูลจำเพาะของสินค้า|ข้อมูลจำเพาะ|Product Specifications|Specifications)$/i.test((el.innerText||'').trim())){var sec=el.closest('section')||el.parentElement;if(sec){var rows=sec.querySelectorAll('div');for(var ri=0;ri<rows.length;ri++){var ch=rows[ri].children;if(ch.length===2&&ch[0].children.length<=1){var k=(ch[0].innerText||'').trim(),links=ch[1].querySelectorAll('a'),v=links.length>1?Array.prototype.map.call(links,function(a){return(a.innerText||'').trim()}).filter(Boolean).join(' > '):(ch[1].innerText||'').trim().replace(/\\s*\\n+\\s*/g,', ');if(k&&v&&k.length<=50&&v.length<=250&&k!==v&&!/^(ข้อมูลจำเพาะ|รายละเอียดสินค้า)/i.test(k)){specs.push({label:k,value:v});if(specs.length>=25)break}}}}}}}catch(e){}var dm=full.match(/(?:^|\\n)[ \\t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product)[ \\t]*[:：]?[ \\t]*\\n([\\s\\S]*)/i);if(dm&&dm[1]){var b=dm[1],sm=b.match(/\\n[ \\t]*(?:คะแนนของสินค้า|การให้คะแนนสินค้า|รีวิวจากลูกค้า|รีวิวสินค้า|สินค้าจากร้านเดียวกัน|คุณอาจชอบสิ่งนี้|สินค้าที่คุณอาจสนใจ|สินค้าที่คล้ายกัน|Product Ratings|Customer Reviews|From The Same Shop|You May Also Like|Similar Products)(?:[ \\t]*\\n|$)/i);if(sm)b=b.slice(0,sm.index);desc=b.replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,2600)}var ld=null,sc=d.querySelectorAll('script[type="application/ld+json"]');for(var k2=0;k2<sc.length&&!ld;k2++){try{var j=JSON.parse(sc[k2].textContent||''),a=Array.isArray(j)?j:(j['@graph']||[j]);for(var m=0;m<a.length;m++){if(a[m]&&String(a[m]['@type']||'').indexOf('Product')>-1){var o=Array.isArray(a[m].offers)?a[m].offers[0]:a[m].offers;ld={name:a[m].name,description:a[m].description,price:o&&(o.price||o.lowPrice),highPrice:o&&o.highPrice,rating:a[m].aggregateRating&&a[m].aggregateRating.ratingValue,brand:a[m].brand&&a[m].brand.name};break}}}catch(e){}}var p={u:u,t:t.slice(0,220),i:i,x:x,specs:specs,specsText:specsText,desc:desc,ld:ld,ts:Date.now()};window.open(${originJson}+'/#clip='+encodeURIComponent(JSON.stringify(p)),'pricelens_app')}catch(err){alert('PriceLens Clipper Error: '+err.message)}})();`;

  return `javascript:${fnSource}`;
}

export function parseBookmarkletHash(hash: string): BookmarkletClipPayload | null {
  if (!hash || !hash.startsWith('#clip=')) return null;
  try {
    const encoded = hash.slice('#clip='.length);
    const json = decodeURIComponent(encoded);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      u: String(parsed.u || ''),
      t: String(parsed.t || ''),
      i: parsed.i ? String(parsed.i) : '',
      x: String(parsed.x || ''),
      specs: Array.isArray(parsed.specs) ? parsed.specs : [],
      specsText: parsed.specsText ? String(parsed.specsText) : '',
      desc: parsed.desc ? String(parsed.desc) : '',
      ld: parsed.ld && typeof parsed.ld === 'object' ? parsed.ld : null,
      ts: typeof parsed.ts === 'number' ? parsed.ts : Date.now(),
    };
  } catch {
    return null;
  }
}
