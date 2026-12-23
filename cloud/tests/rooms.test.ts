import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRoomCodec } from '../clients/webclient/src/rooms.ts'
import { parseSession } from '../clients/webclient/src/session.ts'

const id = 'a0f35bcd-1234-4a56-8b90-123456789abc'
const origin = 'https://client.example'

for (const prefix of ['helpbox-test-', 'helpbox-via-']) {
  const rooms = createRoomCodec(prefix)
  const room = prefix + id

  test(`${prefix}: invitations round trip through every supported input`, () => {
    for (const input of [id, id.toUpperCase(), room, `  ${room}  `, `/call/${id}`, `/fr/call/${id}`, `/agent/call/${id}/`, `${origin}/call/${id}`, `${origin}/fr/call/${id}`, `${origin}/?room=${room}`]) {
      assert.equal(rooms.fromInput(input, origin), room, input)
    }
    assert.equal(rooms.fromUrl(new URL(rooms.path(room), origin)), room)
    assert.ok(rooms.isRoom(rooms.create()))
  })

  test(`${prefix}: malformed rooms and foreign prefixes are rejected`, () => {
    for (const input of ['', 'not-a-room', 'helpbox-other-' + id, '/call/invalid', '/call/' + id + '/extra', '?room=invalid', `?room=helpbox-other-${id}`]) {
      assert.equal(rooms.fromInput(input, origin), '', input)
    }
    assert.throws(() => rooms.path('helpbox-other-' + id))
  })

  test(`${prefix}: session responses must contain valid room, token, and WebSocket URL`, () => {
    const valid = { server_url: 'wss://calls.example', participant_token: 'test-token', room_name: room }
    assert.deepEqual(parseSession(valid, rooms.isRoom), valid)
    for (const invalid of [null, {}, { ...valid, room_name: 'helpbox-other-' + id }, { ...valid, server_url: 'https://calls.example' }, { ...valid, participant_token: '' }, { ...valid, participant_token: {} }]) {
      assert.throws(() => parseSession(invalid, rooms.isRoom))
    }
  })
}

test('room prefixes cannot inject regular expressions or paths', () => {
  for (const prefix of ['', 'room', '../', 'room.*-', 'UPPER-']) assert.throws(() => createRoomCodec(prefix))
})
