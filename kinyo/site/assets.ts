/// <reference types="vite/client" />

const assets = import.meta.glob([
  '../../source/mold/{arrow,frame,holo,icon,star}/*.{jpg,png}',
  '../../source/mold/attribute/*/*.png',
  '../../source/mold/font/{cn.ttf,cn_simplify.TTF,copyright.ttf,en.ttf,en_name.ttf,jp.ttf,jp_notation.otf,link.ttf,number.ttf,password.ttf,race.ttf}',
], { eager: true, import: 'default', query: '?url' }) as Record<string, string>

export function resolveYugiohAsset(path: string) {
  const url = assets[`../../source/mold/${path}`]
  if (!url) throw new Error(`缺少游戏王模板素材 ${path}`)
  return url
}
