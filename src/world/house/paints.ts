import * as THREE from 'three'
import { sprigCard, sprigMaterial } from '../leaves'
import { lambert, misty, softLeaf } from '../mist'
import { Bits, box } from '../bits'
import { bloomMat, clearing, roseGeometry, vineLeaf } from './blooms'
import type { Colours } from './recipe'
import type { Heaps, Paints } from './site'

const SWAY = (reach: number) => `transformed.z += sin(uTime*1.4+instanceMatrix[3].x*3.+instanceMatrix[3].y*2.)*${reach};`
const BRUSHED = 'diffuseColor.rgb *= .86+.34*pn(vec3(vWp.x*2.,vWp.y*.7,vWp.z*2.)+9.);'
const FLAKING = `
    float worn = pn(vWp*vec3(1.35,1.7,1.35)+3.)*.62+pn(vWp*5.2)*.28+pn(vWp*17.)*.1 - smoothstep(1.6,.4,vWp.y)*-.07;
    float flake = smoothstep(.665,.685,worn);
    diffuseColor.rgb *= .86+.34*pn(vec3(vWp.x*2.,vWp.y*.7,vWp.z*2.)+9.);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.35+.03, smoothstep(.63,.665,worn)*(1.-flake));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.42,.27)*(.75+.5*pn(vWp*vec3(4.,9.,4.))), flake);`

export function plasterPaint(color: string, weathered: boolean) {
  const m = new THREE.MeshLambertMaterial({ color })
  m.userData.paint = weathered ? FLAKING : BRUSHED
  return misty(m)
}
const glass = (color: string, emissive: string) => misty(new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 0 }))

export function leadLattice(color = '#3a3438', thick = 6) {
  const lat = document.createElement('canvas'), x = lat.getContext('2d')!
  lat.width = lat.height = 128
  x.lineWidth = thick
  for (let i = -4; i <= 8; i++) for (const way of [100, -100]) { x.moveTo(i * 25.6, 0); x.lineTo(i * 25.6 + way, 128) }
  x.stroke()
  for (const [under, colour] of [['source-in', '#fff'], ['destination-over', '#000']] as const) {
    x.globalCompositeOperation = under
    x.fillStyle = colour
    x.fillRect(0, 0, 128, 128)
  }
  const m = lambert({ color, alphaTest: 0.4 })
  m.alphaMap = new THREE.CanvasTexture(lat)
  return m
}

export const homely = <M extends THREE.Material>(m: M) => { m.userData.seeThrough = 'home'; return m }
export const allHomely = <T extends Record<string, THREE.Material>>(all: T) => { Object.values(all).forEach(homely); return all }

export const makePaints = (c: Colours, weathered: boolean) => allHomely({
  plaster: plasterPaint(c.plaster, weathered), beam: lambert({ color: c.beam }), wood: lambert({ color: c.wood }), door: lambert({ color: c.door }),
  iron: lambert({ color: '#4a4a4c' }), brass: lambert({ color: '#e5b956' }), groove: lambert({ color: '#6f4e33' }), clay: lambert({ color: '#c0714e' }),
  step: lambert({ color: '#b3a995' }), mat: lambert({ color: '#a9695a' }), boards: lambert({ color: '#3b2c25' }),
  pane: glass('#46546e', '#ffab48'), lampGlass: glass('#f5dfae', '#ffb14e'), lead: leadLattice(),
}) satisfies Paints

export const makeHeaps = (): Heaps => ({
  stones: new Bits(box(1, 1, 1, 0.13, 1), homely(lambert({}))),
  tiles: new Bits(box(1, 1, 1, 0.16), homely(lambert({}))),
  leaves: new Bits(sprigCard(0.3), homely(sprigMaterial('ivy', SWAY(0.01), false, true))),
  vine: new Bits(vineLeaf(), homely(softLeaf(misty(clearing(), SWAY(0.015)), 'vine'))),
  stems: new Bits(new THREE.CylinderGeometry(0.8, 1, 1, 5), homely(lambert({}))),
  roses: new Bits(roseGeometry(), homely(bloomMat())),
})
