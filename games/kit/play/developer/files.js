import { tr } from '../../lang.js'
import { MAX_FILE_BYTES } from './project.js'

// File exchange is deliberately separate from saves. Selecting a file never
// writes a draft or changes the project until its adapter has validated it.
export async function readConfigFile(file) {
  if (!file || !file.size) throw new Error(tr('请选择有内容的 JSON 文件。'))
  if (file.size > MAX_FILE_BYTES) throw new Error(tr('配置文件请控制在 8 MB 以内。'))
  return (await file.text()).replace(/^\uFEFF/, '')
}
export function downloadConfig(filename, text, type = 'application/json') {
  const link = document.createElement('a')
  link.download = filename.replace(/[\\/:*?"<>|]/g, '-')
  link.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
