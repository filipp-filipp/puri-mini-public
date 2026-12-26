import Phaser from 'phaser'
import { art } from '../assets/manifest'
import { createCars, updateCars } from './cars'
import { chairFrame, chairPoint, createCrowd, seatedCount, updateCrowd, walkPose } from './guests'
import { pulseContact } from './haptic'
import { TILE, level } from './map'
import { canPlace, itemOf, placeItem, readPlaced, type ShopItemId } from './stock'
import type { Dir } from './uiState'
import { uiState } from './uiState'

type Wasd = {
  W: Phaser.Input.Keyboard.Key
  A: Phaser.Input.Keyboard.Key
  S: Phaser.Input.Keyboard.Key
  D: Phaser.Input.Keyboard.Key
}

const SPEED = 70
const MANAGER_SPEED = 28

export class RestaurantScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private npc!: Phaser.Physics.Arcade.Sprite
  private kitchen!: Phaser.GameObjects.Sprite
  private bar!: Phaser.GameObjects.Sprite
  private door!: Phaser.GameObjects.Sprite
  private blockers!: Phaser.Physics.Arcade.StaticGroup
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys
  private wasd?: Wasd
  private facing: Dir = 'up'
  private rects: Phaser.Geom.Rectangle[] = []
  private crowd = null as ReturnType<typeof createCrowd> | null
  private traffic = null as ReturnType<typeof createCars> | null
  private wasBlocked = false
  private touchedNpc = false
  private doorFrame = 0
  private doorAcc = 0
  private chairs: Phaser.GameObjects.Sprite[] = []
  private managerHome = { x: 0, y: 0 }
  private managerDesk = { x: 0, y: 0 }
  private managerToDesk = true
  private managerWaitUntil = 0

  constructor() {
    super('restaurant')
  }

  preload() {
    this.load.spritesheet('waiter', art.waiter.url, {
      frameWidth: art.waiter.frameWidth,
      frameHeight: art.waiter.frameHeight,
    })
    this.load.spritesheet('npc', art.npc.url, {
      frameWidth: art.npc.frameWidth,
      frameHeight: art.npc.frameHeight,
    })
    this.load.spritesheet('kitchen', art.kitchen.url, {
      frameWidth: art.kitchen.frameWidth,
      frameHeight: art.kitchen.frameHeight,
    })
    this.load.spritesheet('bar', art.bar.url, {
      frameWidth: art.bar.frameWidth,
      frameHeight: art.bar.frameHeight,
    })
    this.load.spritesheet('sit', art.sit.url, {
      frameWidth: art.sit.frameWidth,
      frameHeight: art.sit.frameHeight,
    })
    this.load.spritesheet('food', art.food.url, {
      frameWidth: art.food.frameWidth,
      frameHeight: art.food.frameHeight,
    })
    this.load.spritesheet('chair', art.chair.url, {
      frameWidth: art.chair.frameWidth,
      frameHeight: art.chair.frameHeight,
    })
    this.load.image('hall', art.hall.url)
    this.load.image('carpetS', art.carpetSmall.url)
    this.load.image('carpetL', art.carpetLarge.url)
    this.load.image('table', art.table.url)
    this.load.image('tableLong', art.tableLong.url)
    art.cars.forEach((url, index) => this.load.image(`car${index}`, url))
    this.load.spritesheet('door', art.door.url, {
      frameWidth: art.door.frameWidth,
      frameHeight: art.door.frameHeight,
    })
  }

  create() {
    const graphics = this.add.graphics()
    graphics.fillStyle(0x000000, 0)
    graphics.fillRect(0, 0, 8, 8)
    graphics.generateTexture('blank', 8, 8)
    graphics.destroy()

    const mapWidth = level.width * TILE
    const mapHeight = level.height * TILE
    this.add.image(0, 0, 'hall').setOrigin(0, 0).setDisplaySize(mapWidth, mapHeight).setDepth(0)

    const doorCol = Math.min(...level.doors.map((door) => door.col))
    const doorRow = Math.min(...level.doors.map((door) => door.row))
    this.door = this.add.sprite((doorCol + 1) * TILE, (doorRow + 3) * TILE, 'door', 0)
    this.door.setOrigin(0.5, 1).setDisplaySize(32, 30).setDepth((doorRow + 3) * TILE + 2)

    for (const table of level.objects.filter((object) => object.kind === 'table')) {
      const x = table.col * TILE
      const y = table.row * TILE
      const w = table.w * TILE
      const h = table.h * TILE
      this.add.ellipse(x + w / 2, y + h + 1, w * 0.9, 8, 0x2a1a10, 0.4).setDepth(y + h - 3)
      this.add.rectangle(x + 1, y + h - 5, w - 2, 6, 0x5a3418).setOrigin(0, 0).setDepth(y + h - 1)
      this.add.image(x, y - 6, table.large ? 'tableLong' : 'table')
        .setOrigin(0, 0)
        .setDisplaySize(w, h)
        .setDepth(y + h)
    }

    this.chairs = []
    for (const seat of level.seats) {
      const point = chairPoint(seat)
      const chair = this.add.sprite(point.x, point.y, 'chair', chairFrame(point.face))
      chair.setOrigin(0.5, 1).setDisplaySize(18, 20).setDepth(point.y - 2)
      this.chairs.push(chair)
    }

    this.blockers = this.physics.add.staticGroup()
    for (const object of level.objects) {
      if (object.kind !== 'npc') {
        this.addBlock(object.col * TILE, object.row * TILE, object.w * TILE, object.h * TILE)
      }
    }

    const npcObject = level.objects.find((object) => object.kind === 'npc')
    if (!npcObject) throw new Error('map has no manager')
    this.managerHome = { x: npcObject.col * TILE + TILE / 2, y: npcObject.row * TILE + TILE }
    this.managerDesk = { x: this.managerHome.x, y: (npcObject.row - 1) * TILE + TILE }
    this.npc = this.physics.add.sprite(this.managerHome.x, this.managerHome.y, 'npc', 0)
    this.npc.setOrigin(0.5, 1)
    this.fitPerson(this.npc)
    const npcBody = this.npc.body as Phaser.Physics.Arcade.Body
    npcBody.setSize(this.npc.width * 0.36, this.npc.height * 0.08)
    npcBody.setOffset(this.npc.width * 0.32, this.npc.height * 0.9)
    npcBody.setImmovable(true)
    this.npc.setDepth(this.npc.y)
    this.rects.push(new Phaser.Geom.Rectangle(npcObject.col * TILE, npcObject.row * TILE, TILE, TILE))

    if (!this.anims.exists('kitchen-work')) {
      this.anims.create({ key: 'kitchen-work', frames: this.anims.generateFrameNumbers('kitchen', { start: 0, end: 3 }), frameRate: 4, repeat: -1 })
      this.anims.create({ key: 'bar-station', frames: this.anims.generateFrameNumbers('bar', { start: 0, end: 3 }), frameRate: 4, repeat: -1 })
    }

    const hallScaleX = (level.width * TILE) / 1024
    const hallScaleY = (level.height * TILE) / 1024
    this.kitchen = this.add.sprite(42 * hallScaleX, 37 * hallScaleY, 'kitchen', 0)
    this.kitchen.setOrigin(0, 0).setDisplaySize(384 * hallScaleX, 190 * hallScaleY).setDepth(6 * TILE)
    this.kitchen.play('kitchen-work')
    this.bar = this.add.sprite(597 * hallScaleX, 37 * hallScaleY, 'bar', 0)
    this.bar.setOrigin(0, 0).setDisplaySize(384 * hallScaleX, 190 * hallScaleY).setDepth(6 * TILE)
    this.bar.play('bar-station')

    this.player = this.physics.add.sprite(level.spawn.col * TILE + TILE / 2, level.spawn.row * TILE + TILE, 'waiter', 4)
    this.player.setOrigin(0.5, 1)
    this.fitPerson(this.player)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(this.player.width * 0.36, this.player.height * 0.07)
    body.setOffset(this.player.width * 0.32, this.player.height * 0.91)
    body.setCollideWorldBounds(true)
    body.setMaxVelocity(SPEED, SPEED)
    this.player.setDepth(this.player.y)

    this.physics.add.collider(this.player, this.blockers)
    this.physics.add.collider(this.player, this.npc)

    this.drawPlaced()
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!uiState.placing || uiState.modal || uiState.viewOnly) return
      const id = uiState.placing as ShopItemId
      const col = Math.floor(pointer.worldX / TILE)
      const row = Math.floor(pointer.worldY / TILE)
      if (!canPlace(id, col, row)) return
      placeItem(id, col, row)
      uiState.placing = null
      this.scene.restart()
    })

    this.crowd = createCrowd(this)
    this.traffic = createCars()

    this.physics.world.setBounds(0, 0, mapWidth, mapHeight)
    this.cameras.main.setBounds(0, 0, mapWidth, mapHeight)
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15)
    this.cameras.main.setZoom(this.zoomFor(this.scale.width))
    this.scale.on('resize', (size: Phaser.Structs.Size) => {
      this.cameras.main.setZoom(this.zoomFor(size.width))
    })

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys()
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as Wasd
      this.input.keyboard.addCapture([
        Phaser.Input.Keyboard.KeyCodes.UP,
        Phaser.Input.Keyboard.KeyCodes.DOWN,
        Phaser.Input.Keyboard.KeyCodes.LEFT,
        Phaser.Input.Keyboard.KeyCodes.RIGHT,
        Phaser.Input.Keyboard.KeyCodes.W,
        Phaser.Input.Keyboard.KeyCodes.A,
        Phaser.Input.Keyboard.KeyCodes.S,
        Phaser.Input.Keyboard.KeyCodes.D,
      ])
    }
  }

  update() {
    const dir = uiState.modal ? null : (this.readKeyboard() ?? uiState.dir)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (dir === 'left') body.setVelocity(-SPEED, 0)
    else if (dir === 'right') body.setVelocity(SPEED, 0)
    else if (dir === 'up') body.setVelocity(0, -SPEED)
    else if (dir === 'down') body.setVelocity(0, SPEED)
    else body.setVelocity(0, 0)

    if (dir) this.facing = dir
    const pose = walkPose(this.facing, this.time.now, dir !== null, true)
    this.player.setFrame(pose.frame)
    this.player.setFlipX(pose.flip)

    this.updateManager(this.game.loop.delta)
    this.updateDoor(this.game.loop.delta)

    this.player.setDepth(this.player.y)
    this.npc.setDepth(this.npc.y)
    this.kitchen.setDepth(6 * TILE)
    this.bar.setDepth(6 * TILE)
    const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.npc.x, this.npc.y)
    uiState.nearManager = !uiState.viewOnly && distance <= 44
    const col = Math.floor(this.player.x / TILE)
    const row = Math.floor((this.player.y - 1) / TILE)
    uiState.nearSpot = {
      table: level.objects.some((object) => object.kind === 'table' && col >= object.col - 1 && col <= object.col + object.w && row >= object.row - 1 && row <= object.row + object.h),
      kitchen: level.objects.some((object) => object.kind === 'kitchen' && col >= object.col - 1 && col <= object.col + object.w && row >= object.row - 1 && row <= object.row + object.h),
      bar: level.objects.some((object) => object.kind === 'bar' && col >= object.col - 1 && col <= object.col + object.w && row >= object.row - 1 && row <= object.row + object.h),
      hall: row > 0 && row < level.roadRow - 6,
    }
    uiState.moving = dir !== null

    if (this.crowd && this.traffic) {
      updateCrowd(this.crowd, this.time.now, this.game.loop.delta)
      updateCars(this, this.traffic, this.crowd, this.time.now, this.game.loop.delta)
      uiState.hallBusy = seatedCount(this.crowd)
      // Chairs stay visible; guest depth handles natural overlap so legs do not disappear
      this.chairs.forEach((chair) => chair.setVisible(true))
    }

    const blocked = body.blocked.up || body.blocked.down || body.blocked.left || body.blocked.right
    if (blocked && !this.wasBlocked) pulseContact()
    this.wasBlocked = blocked
    const touchingNpc = distance <= 22
    if (touchingNpc && !this.touchedNpc) pulseContact()
    this.touchedNpc = touchingNpc
    for (const guest of this.crowd?.guests ?? []) {
      if (!guest.active) continue
      const touching = Phaser.Math.Distance.Between(this.player.x, this.player.y, guest.sprite.x, guest.sprite.y) < 16
      if (touching && !guest.touching) pulseContact()
      guest.touching = touching
    }

    const center = body.center
    const insideBlock = this.rects.some((rect) => center.x > rect.left && center.x < rect.right && center.y > rect.top && center.y < rect.bottom)
    window.__staffHero = {
      ready: true,
      x: this.player.x,
      y: this.player.y,
      dir,
      nearManager: uiState.nearManager,
      modal: uiState.modal,
      npcX: this.npc.x,
      npcY: this.npc.y,
      insideBlock,
      frame: Number(this.player.frame.name),
      moving: dir !== null,
      blocked,
      guests: (this.crowd?.guests ?? []).filter((guest) => guest.active).map((guest) => ({
        x: guest.sprite.x,
        y: guest.sprite.y,
        seated: guest.seated,
        moving: !guest.seated,
      })),
      cars: this.traffic?.cars.length ?? 0,
      carPoses: (this.traffic?.cars ?? []).map((car) => ({
        x: Math.round(car.sprite.x),
        y: Math.round(car.sprite.y),
        angle: car.sprite.angle,
        state: car.state,
      })),
      seats: level.seats.length,
      parking: level.parking.length,
      doorOpen: this.doorFrame > 0,
      kitchenTiles: level.objects.find((object) => object.kind === 'kitchen')!.w * level.objects.find((object) => object.kind === 'kitchen')!.h,
      barTiles: level.objects.find((object) => object.kind === 'bar')!.w * level.objects.find((object) => object.kind === 'bar')!.h,
    }
  }

  private updateManager(dt: number) {
    const now = this.time.now
    const target = this.managerToDesk ? this.managerDesk : this.managerHome
    const dx = target.x - this.npc.x
    const dy = target.y - this.npc.y
    const dist = Math.hypot(dx, dy)
    if (dist < 1.5) {
      this.npc.setPosition(target.x, target.y)
      const face: Dir = this.managerToDesk ? 'up' : 'down'
      const pose = walkPose(face, now, false, false)
      this.npc.setFrame(pose.frame)
      this.npc.setFlipX(false)
      if (this.managerWaitUntil === 0) this.managerWaitUntil = now + 1600
      if (now >= this.managerWaitUntil) {
        this.managerToDesk = !this.managerToDesk
        this.managerWaitUntil = 0
      }
      return
    }
    const travel = MANAGER_SPEED * (Math.min(dt, 50) / 1000)
    const move = Math.min(travel, dist)
    this.npc.x += (dx / dist) * move
    this.npc.y += (dy / dist) * move
    const dir: Dir = dy < 0 ? 'up' : 'down'
    const pose = walkPose(dir, now, true, false)
    this.npc.setFrame(pose.frame)
    this.npc.setFlipX(false)
  }

  private updateDoor(dt: number) {
    const open = this.nearDoor(this.player.x, this.player.y)
      || (this.crowd?.guests ?? []).some((guest) => guest.active && this.nearDoor(guest.sprite.x, guest.sprite.y))
    this.doorAcc += dt
    if (this.doorAcc >= 70) {
      this.doorAcc = 0
      if (open && this.doorFrame < 3) this.doorFrame += 1
      if (!open && this.doorFrame > 0) this.doorFrame -= 1
    }
    this.door.setFrame(this.doorFrame)
  }

  private fitPerson(sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, height = 32) {
    sprite.setDisplaySize(height * sprite.width / sprite.height, height)
  }

  private nearDoor(x: number, y: number) {
    return level.doors.some((door) => Math.abs(x - (door.col * TILE + TILE / 2)) < 18 && Math.abs(y - (door.row * TILE + TILE)) < 22)
  }

  private drawPlaced() {
    for (const item of readPlaced()) {
      const shop = itemOf(item.id)
      const key = shop.art === 'carpetS' ? 'carpetS' : shop.art === 'carpetL' ? 'carpetL' : shop.art
      const depth = (item.row + shop.h) * TILE
      this.add.image(item.col * TILE, item.row * TILE, key)
        .setOrigin(0, 0)
        .setDisplaySize(shop.w * TILE, shop.h * TILE)
        .setDepth(shop.id.startsWith('carpet') ? 0.55 : depth)
      if (!shop.id.startsWith('carpet')) this.addBlock(item.col * TILE, item.row * TILE, shop.w * TILE, shop.h * TILE)
    }
  }

  private addBlock(x: number, y: number, w: number, h: number) {
    const sprite = this.blockers.create(x + w / 2, y + h / 2, 'blank') as Phaser.Physics.Arcade.Sprite
    sprite.setVisible(false)
    sprite.setDisplaySize(w, h)
    sprite.refreshBody()
    this.rects.push(new Phaser.Geom.Rectangle(x, y, w, h))
  }

  private readKeyboard(): Dir | null {
    if (!this.cursors || !this.wasd) return null
    const left = this.cursors.left.isDown || this.wasd.A.isDown
    const right = this.cursors.right.isDown || this.wasd.D.isDown
    const up = this.cursors.up.isDown || this.wasd.W.isDown
    const down = this.cursors.down.isDown || this.wasd.S.isDown
    if (left && !right) return 'left'
    if (right && !left) return 'right'
    if (up && !down) return 'up'
    if (down && !up) return 'down'
    return null
  }

  private zoomFor(width: number) {
    return width >= 900 ? 2 : 1.4
  }
}
