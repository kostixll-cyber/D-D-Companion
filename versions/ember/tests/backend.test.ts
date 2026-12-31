import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import type { State } from '../src/model'

describe.sequential('Комната через HTTP и Socket.IO', () => {
  let app: Awaited<ReturnType<typeof createApp>>
  let base: string
  let dataDir: string
  const sockets: Socket[] = []

  async function start() {
    app = await createApp(dataDir)
    base = await app.listen({ port: 0, host: '127.0.0.1' })
  }

  beforeAll(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'companion-test-'))
    await start()
  }, 30_000)

  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect()
  })

  afterAll(async () => {
    await app?.close()
    if (dataDir) await rm(dataDir, { recursive: true, maxRetries: 3 })
  }, 15_000)

  async function read(): Promise<State> {
    const response = await fetch(base + '/api/state')
    expect(response.status).toBe(200)
    return response.json()
  }

  function post(body: unknown) {
    return fetch(base + '/api/hp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  }

  async function change(body: unknown): Promise<State> {
    const response = await post(body)
    expect(response.status).toBe(200)
    return response.json()
  }

  function client() {
    const socket = io(base, { forceNew: true, autoConnect: false, reconnection: false })
    sockets.push(socket)
    return socket
  }

  function nextState(socket: Socket): Promise<State> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Нет события state')), 4000)
      socket.once('state', (state: State) => {
        clearTimeout(timer)
        resolve(state)
      })
      if (!socket.connected) socket.connect()
    })
  }

  it('отклоняет ошибочные команды без изменений здоровья, версии и журнала', async () => {
    const before = await read()
    const valid = { id: randomUUID(), heroId: before.heroes[0].id, delta: -1 }
    for (const invalid of [{ id: 'bad' }, { delta: '5' }, { delta: 0 }, { delta: 0.1 }, { delta: -1000 }, { delta: 1000 }]) {
      expect((await post({ ...valid, ...invalid })).status).toBe(400)
    }
    expect((await post({ ...valid, heroId: randomUUID() })).status).toBe(404)
    expect(await read()).toEqual(before)
  })

  it('синхронизирует два клиента и возвращает пропущенные изменения при переподключении', async () => {
    const before = await read()
    const [master, player] = [client(), client()]
    expect(await Promise.all([nextState(master), nextState(player)])).toEqual([before, before])
    const hero = before.heroes.find(h => h.hp > 0)!
    const command = { id: randomUUID(), heroId: hero.id, delta: -1 }
    const [a, b, state] = await Promise.all([nextState(master), nextState(player), change(command)])
    expect(a).toEqual(state)
    expect(b).toEqual(state)
    expect(state.version).toBe(before.version + 1)
    expect(state.heroes.find(h => h.id === hero.id)?.hp).toBe(hero.hp - 1)
    expect(state.events).toHaveLength(before.events.length + 1)
    expect(state.events[0]).toMatchObject({ id: command.id, delta: -1 })

    player.disconnect()
    const healed = await change({ id: randomUUID(), heroId: hero.id, delta: 1 })
    expect(healed.heroes).toEqual(before.heroes)
    expect(await nextState(player)).toEqual(healed)
    expect(await read()).toEqual(healed)
  }, 15_000)

  it('сохраняет обе независимые команды и ограничивает здоровье диапазоном героя', async () => {
    const before = await read()
    const hero = before.heroes.find(h => h.hp > 3)!
    const apply = (delta: number) => change({ id: randomUUID(), heroId: hero.id, delta })
    const hp = (state: State) => state.heroes.find(h => h.id === hero.id)?.hp
    await Promise.all([apply(-1), apply(-2)])
    const after = await read()
    expect(hp(after)).toBe(hero.hp - 3)
    expect(after.version).toBe(before.version + 2)
    expect(after.events).toHaveLength(before.events.length + 2)
    expect(hp(await apply(-999))).toBe(0)
    expect(hp(await apply(999))).toBe(hero.maxHp)
  })

  it('применяет одновременные повторы только один раз и сохраняет запись после перезапуска', async () => {
    const before = await read()
    const hero = before.heroes.find(h => h.hp > 0)!
    const command = { id: randomUUID(), heroId: hero.id, delta: -1 }
    await Promise.all([change(command), change(command)])
    const saved = await read()
    expect(saved.version).toBe(before.version + 1)
    expect(saved.events).toHaveLength(before.events.length + 1)
    expect(saved.heroes.find(h => h.id === hero.id)?.hp).toBe(hero.hp - 1)

    await app.close()
    await start()
    expect(await read()).toEqual(saved)
    await change(command)
    expect(await read()).toEqual(saved)
  }, 30_000)
})
