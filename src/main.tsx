import { createRoot } from 'react-dom/client'
import { Desktop } from './Desktop'
import { library } from './model'
import { init } from './store'
const root = createRoot(document.getElementById('root')!)
library()
  .then(async (data) => {
    await init(data)
    root.render(<Desktop />)
  })
  .catch(() => root.render(<p>资料库加载失败，请刷新重试。</p>))
