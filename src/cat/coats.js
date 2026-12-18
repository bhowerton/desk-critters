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
    iris:[.51,.66,.51],inner:[.84,.86,.65],lid:0
  },
  clio:{
    calico:true,contrast:.48,
    body:calico.saddle,leg:(p,a,front,s)=>calico.stockings(p,front,s),tail:calico.bands,
    face:calico.blaze,paw:calico.white,chin:calico.chin,muzzle:calico.muzzle,whiskers:calico.white,
    ear:(t,s)=>shade(calico.ginger,s<0?calico.black:calico.white,smooth(.55,.17,t)),rim:calico.white,
    iris:[.39,.56,.35],inner:[.77,.84,.62],lid:.16
  },
  blueboy:{
    longhair:true,contrast:.61,
    body:maine.mantle,leg:maine.sleeve,tail:maine.plume,face:maine.face,paw:color(0x50515a),
    chin:maine.frost,muzzle:maine.muzzle,whiskers:maine.frost,
    ear:t=>shade(color(0x505058),maine.silver,.52*(1-t)),rim:maine.silver,
    iris:[.41,.62,.59],inner:[.79,.88,.74],lid:.13
  }
}
