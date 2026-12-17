import { createTokenApp } from './app.ts'
import { defaultRoomPrefix } from '../../client/src/rooms.ts'

export default createTokenApp([
  defaultRoomPrefix,
  'helpbox-via-',
  'helpbox-demo-',
])
