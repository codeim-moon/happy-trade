// 모델 공방: 계약(docs/계약.md)의 모든 함수를 여기서 내보낸다.
// 모든 모델은 바닥 가운데가 원점, 앞이 +z, 1유닛 = 1m. (돛단배만 물 높이가 원점)
// 붙는 정보(userData): anchor(이름표 높이), size([가로, 세로] 차지하는 땅), smoke(굴뚝 자리 목록), glow(불 켜지는 조각),
//   door(문 앞에 서는 자리), 배는 seats·cargoSpot, 선착장은 deckY, 나무가 딸린 건물은 trees(isle.mjs가 심는다). 스스로 도는 조각에는 spin(초마다 도는 각)과 axis가 있다.
export { createPerson, personParts, PERSON_TYPES } from './people.mjs';
export { buildItem, itemBag, toolParts, ITEM_NAMES, JOB_NAMES, ICON_NAMES } from './items.mjs';
export { buildHouse, buildWorkshop, buildFactory, buildLab, buildDock, buildBoat } from './buildings.mjs';
export { buildTown, buildWishSign, TOWN_NAMES } from './town.mjs';
export { buildFlock } from './farm.mjs';
export { buildProp, buildEffect, PROP_NAMES, EFFECT_NAMES } from './props.mjs';
export { buildTruck, buildTruckSign, buildPlane } from './vehicles.mjs';
export { buildLoco, buildCoach, buildCargoCar, buildStation, buildPlatform, buildTrainSign, buildTrack } from './rail.mjs';
export { buildBridge } from './bridge.mjs';
export { buildTunnelRock, buildLighthouse, buildGullRock, buildDolphin } from './sights.mjs';