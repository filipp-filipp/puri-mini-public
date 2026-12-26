import waiterUrl from './variant2/waiter-iso.png'
import npcUrl from './variant2/manager-iso.png'
import cookUrl from './variant2/cook.png'
import bartenderUrl from './variant2/bartender.png'
import hallUrl from './variant2/hall.png'
import kitchenUrl from './variant2/kitchen-isometric.png'
import barUrl from './variant2/bar-isometric.png'
import loginUrl from './variant2/login.jpg'
import doorUrl from './variant2/door.png'
import car0Url from './variant2/car0.png'
import car1Url from './variant2/car1.png'
import car2Url from './variant2/car2.png'
import car3Url from './variant2/car3.png'
import car4Url from './variant2/car4.png'
import car5Url from './variant2/car5.png'
import car6Url from './variant2/car6.png'
import car7Url from './variant2/car7.png'
import car8Url from './variant2/car8.png'
import car9Url from './variant2/car9.png'
import tableUrl from './variant2/table-square-iso.png'
import tableLongUrl from './variant2/table-long-iso.png'
import carpetSmallUrl from './variant2/carpet-small.png'
import carpetLargeUrl from './variant2/carpet-large.png'
import sitUrl from './variant2/guest-male-iso.png'
import foodUrl from './variant2/food.png'
import chairUrl from './variant2/chair-iso.png'
import guestFemaleUrl from './variant2/guest-female-iso.png'

export const TILE_SIZE = 16

export const art = {
  waiter: { url: waiterUrl, temporary: false, frameWidth: 256, frameHeight: 256 },
  npc: { url: npcUrl, temporary: false, frameWidth: 256, frameHeight: 256 },
  cook: { url: cookUrl, temporary: false, frameWidth: 64, frameHeight: 96 },
  bartender: { url: bartenderUrl, temporary: false, frameWidth: 64, frameHeight: 96 },
  sit: { url: sitUrl, temporary: false, frameWidth: 256, frameHeight: 256 },
  guestFemale: { url: guestFemaleUrl, temporary: false, frameWidth: 256, frameHeight: 256 },
  food: { url: foodUrl, temporary: false, frameWidth: 32, frameHeight: 32 },
  chair: { url: chairUrl, temporary: false, frameWidth: 256, frameHeight: 256 },
  hall: { url: hallUrl, temporary: false },
  kitchen: { url: kitchenUrl, temporary: false, frameWidth: 1024, frameHeight: 576 },
  bar: { url: barUrl, temporary: false, frameWidth: 1024, frameHeight: 576 },
  login: { url: loginUrl, temporary: false },
  door: { url: doorUrl, temporary: false, frameWidth: 48, frameHeight: 72 },
  cars: [car0Url, car1Url, car2Url, car3Url, car4Url, car5Url, car6Url, car7Url, car8Url, car9Url],
  table: { url: tableUrl, temporary: false, frameWidth: 512, frameHeight: 512 },
  tableLong: { url: tableLongUrl, temporary: false, frameWidth: 768, frameHeight: 432 },
  carpetSmall: { url: carpetSmallUrl, temporary: false },
  carpetLarge: { url: carpetLargeUrl, temporary: false },
} as const
