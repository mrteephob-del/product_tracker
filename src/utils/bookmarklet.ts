import type { ProductSpecification } from '../types/product';

export interface BookmarkletClipPayload {
  u: string; // product URL
  t: string; // product title from h1 / og:title / document.title
  i?: string; // primary product cover image URL
  imgs?: string[]; // up to 5 gallery product image URLs
  x: string; // top visible page innerText snippet (header/price/shop)
  specs?: ProductSpecification[]; // structured DOM specs from "ข้อมูลจำเพาะของสินค้า"
  specsText?: string; // raw text fallback of "ข้อมูลจำเพาะของสินค้า" section
  desc?: string; // extracted "รายละเอียดสินค้า" / Product Description block
  ld?: {
    name?: string;
    description?: string;
    image?: string;
    price?: string | number;
    highPrice?: string | number;
    rating?: string | number;
    brand?: string;
  } | null;
  ts?: number;
}

/**
 * Builds a self-contained javascript: Bookmarklet with platform-aware DOM
 * extraction for both Shopee (shopee.co.th) and TikTok Shop (shop.tiktok.com).
 * Rejoins split currency spans (e.g. TikTok's "฿\n200\n.00"), captures product
 * photos, shop name, variant/specs, and product description via URL hash.
 */
export function buildBookmarkletCode(appOrigin: string): string {
  const cleanOrigin = appOrigin.replace(/\/+$/, '');
  const originJson = JSON.stringify(cleanOrigin);

  const fnSource = `(function(){try{var d=document,u=location.href,h1=d.querySelector('h1'),ogT=d.querySelector('meta[property="og:title"]'),ogI=d.querySelector('meta[property="og:image"]'),t=((h1&&h1.innerText&&h1.innerText.trim().length>5?h1.innerText.trim():'')||(ogT&&ogT.content)||d.title||'').replace(/^(?:TopChoice|Mall|ร้านแนะนำ|Preferred\\+?)\\s+/i,''),imgs=[],seenImg={},addImg=function(s){if(!s||!/^https?:\\/\\//i.test(s))return;if(/logo|avatar|icon|badge|favicon|placeholder|default_avatar|shopee-pcmall-live-sg\\/assets/i.test(s))return;var clean=s.replace(/_tn(\\?|$)/,'$1');if(!seenImg[clean]&&imgs.length<5){seenImg[clean]=1;imgs.push(clean)}};try{var imgEls=d.querySelectorAll('img');for(var ii=0;ii<imgEls.length;ii++){var im=imgEls[ii],rc=im.getBoundingClientRect();if(rc.top>=-200&&rc.top<1100&&rc.width>=140&&rc.height>=140){addImg(im.currentSrc||im.src||im.getAttribute('data-src'))}}if(!imgs.length){for(var ij=0;ij<imgEls.length;ij++){var im2=imgEls[ij],rc2=im2.getBoundingClientRect();if(rc2.top>=0&&rc2.top<900&&rc2.width>=70&&rc2.height>=70){addImg(im2.currentSrc||im2.src)}}}}catch(e){}var ld=null,sc=d.querySelectorAll('script[type="application/ld+json"]');for(var k2=0;k2<sc.length&&!ld;k2++){try{var j=JSON.parse(sc[k2].textContent||''),a=Array.isArray(j)?j:(j['@graph']||[j]);for(var m=0;m<a.length;m++){if(a[m]&&String(a[m]['@type']||'').indexOf('Product')>-1){var o=Array.isArray(a[m].offers)?a[m].offers[0]:a[m].offers,ldImg=Array.isArray(a[m].image)?a[m].image[0]:a[m].image;if(typeof ldImg==='string')addImg(ldImg);ld={name:a[m].name,description:a[m].description,image:typeof ldImg==='string'?ldImg:'',price:o&&(o.price||o.lowPrice),highPrice:o&&o.highPrice,rating:a[m].aggregateRating&&a[m].aggregateRating.ratingValue,brand:a[m].brand&&a[m].brand.name};break}}}catch(e){}}if(ogI&&ogI.content)addImg(ogI.content);var i=imgs[0]||'',root=d.querySelector('main')||d.body,full=(root?root.innerText:'').replace(/\\r/g,'').replace(/([฿])[ \\t]*\\n+[ \\t]*(\\d[\\d,]*)(?:[ \\t]*\\n*[ \\t]*(\\.\\d{1,2}))?/g,'$1$2$3').replace(/(฿\\d[\\d,]*)[ \\t]*\\n+[ \\t]*(\\.\\d{1,2})/g,'$1$2'),x=full.split('\\n').map(function(l){return l.trim()}).filter(function(l){return l.length>0}).slice(0,130).join('\\n').slice(0,3400),specs=[],specsText='',desc='';var spm=full.match(/(?:^|\\n)[ \\t]*(?:ข้อมูลจำเพาะของสินค้า|ข้อมูลจำเพาะ|Product Specifications|Specifications)[ \\t]*\\n([\\s\\S]*)/i);if(spm&&spm[1]){var sb=spm[1],ssm=sb.match(/\\n[ \\t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product|คะแนนของสินค้า|Product Ratings)(?:[ \\t]*\\n|$)/i);if(ssm)sb=sb.slice(0,ssm.index);specsText=sb.trim().slice(0,2000)}try{var els=d.querySelectorAll('h2,h3,div,section');for(var ei=0;ei<els.length&&!specs.length;ei++){var el=els[ei];if(el.children.length<=1&&/^(ข้อมูลจำเพาะของสินค้า|ข้อมูลจำเพาะ|Product Specifications|Specifications)$/i.test((el.innerText||'').trim())){var sec=el.closest('section')||el.parentElement;if(sec){var rows=sec.querySelectorAll('div');for(var ri=0;ri<rows.length;ri++){var ch=rows[ri].children;if(ch.length===2&&ch[0].children.length<=1){var k=(ch[0].innerText||'').trim(),links=ch[1].querySelectorAll('a'),v=links.length>1?Array.prototype.map.call(links,function(a){return(a.innerText||'').trim()}).filter(Boolean).join(' > '):(ch[1].innerText||'').trim().replace(/\\s*\\n+\\s*/g,', ');if(k&&v&&k.length<=50&&v.length<=250&&k!==v&&!/^(ข้อมูลจำเพาะ|รายละเอียดสินค้า)/i.test(k)){specs.push({label:k,value:v});if(specs.length>=25)break}}}}}}}catch(e){}var dm=full.match(/(?:^|\\n)[ \\t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product)[ \\t]*[:：]?[ \\t]*\\n([\\s\\S]*)/i);if(dm&&dm[1]){var b=dm[1],sm=b.match(/\\n[ \\t]*(?:คะแนนของสินค้า|การให้คะแนนสินค้า|รีวิวจากลูกค้า|รีวิวสินค้า|สินค้าจากร้านเดียวกัน|คุณอาจชอบสิ่งนี้|สินค้าที่คุณอาจสนใจ|สินค้าที่คล้ายกัน|Product Ratings|Customer Reviews|From The Same Shop|You May Also Like|Similar Products)(?:[ \\t]*\\n|$)/i);if(sm)b=b.slice(0,sm.index);desc=b.replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,2600)}var p={u:u,t:t.slice(0,260),i:i,imgs:imgs,x:x,specs:specs,specsText:specsText,desc:desc,ld:ld,ts:Date.now()};window.open(${originJson}+'/#clip='+encodeURIComponent(JSON.stringify(p)),'pricelens_app')}catch(err){alert('PriceLens Clipper Error: '+err.message)}})();`;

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
      imgs: Array.isArray(parsed.imgs)
        ? parsed.imgs.filter((v: unknown): v is string => typeof v === 'string' && /^https?:\/\//i.test(v))
        : [],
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
