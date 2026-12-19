import { smooth } from '../math.js'
import { color, shade } from '../sculpt.js'
import { tabby, legPaint, rings, mask, chocolate, ash, fawn, cream } from './markings.js'
import * as calico from './calico.js'
import * as maine from './maine.js'

const pale=color(0xfff2db)
export const coats={
  clementine:{
    body:tabby,leg:legPaint,tail:rings,face:mask,paw:shade(fawn,ash,.25),
    chin:pale,muzzle:p=>shade(fawn,pale,smooth(-1.19,-3.17,p.y)),whiskers:pale,
    ear:t=>shade(chocolate,ash,.67*(1-t)),rim:shade(fawn,cream,.43),
    iris:[.51,.66,.51],inner:[.84,.86,.65],lid:0,roundEyes:true
  },
  clio:{
    calico:true,contrast:.48,
    body:calico.saddle,leg:(p,a,front,s)=>calico.stockings(p,front,s),tail:calico.bands,
    face:calico.blaze,paw:calico.white,chin:calico.chin,muzzle:calico.muzzle,whiskers:calico.white,
    ear:(t,s)=>shade(calico.ginger,s<0?calico.black:calico.white,smooth(.55,.17,t)),rim:calico.white,
    iris:[.39,.56,.35],inner:[.77,.84,.62],lid:.16
  },
  blueboy:{
    longhair:true,contrast:.37,
    body:maine.mantle,fur:maine.coatLength,comb:maine.comb,
    leg:maine.sleeve,tail:maine.plume,face:maine.face,paw:color(0x424043),
    whiskers:maine.frost,
    ear:t=>shade(color(0x474140),maine.silver,.44*(1-t)),rim:color(0x8d8076),
    iris:[.35,.52,.49],inner:[.64,.74,.65],lid:0
  }
}
