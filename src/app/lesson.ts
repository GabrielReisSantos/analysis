import { exerciseBytes } from '../engines/re/exercise'

function lesson(name: Parameters<typeof exerciseBytes>[0]) {
  return new File([exerciseBytes(name)], name + '.elf', {
    type: 'application/octet-stream',
    lastModified: 0,
  })
}
export const arithmeticLesson = (withCall = false) => lesson(withCall ? 'procedure' : 'addition')
export const countLesson = () => lesson('count')
