// 가구 위에 떠 있는 새 소식 표지 (방명록, 쪽지 트리). 숫자 없는 빨간 원이 천천히 깜빡인다.
// 깊이를 무시하고 늘 위에 그린다. 숨은 동안은 누르기도 받지 않는다.
import * as THREE from 'three';

// 깜빡임 한 번의 길이(초). 채팅 배지(globals.css 의 alert-blink)와 같다.
const BLINK_S = 3;
const live = new Set();

function texture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ad2118'; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 새 소식 표지 하나. show(true) 일 때만 보인다.
export function makeAlertDot({ size = 0.13 } = {}) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  sp.scale.set(size, size, 1); sp.renderOrder = 20; sp.visible = false;
  sp.raycast = function (ray, hits) { if (this.visible) THREE.Sprite.prototype.raycast.call(this, ray, hits); };
  sp.material.addEventListener('dispose', () => live.delete(sp));
  live.add(sp);
  return { sp, show: on => { sp.visible = !!on; } };
}

// loop.js 가 매 프레임 부른다. 모든 표지의 투명도를 같은 박자로 바꾼다.
export function stepAlertDots(t) {
  const a = 0.6 + 0.4 * Math.cos((t * Math.PI * 2) / BLINK_S);
  for (const sp of live) sp.material.opacity = a;
}
