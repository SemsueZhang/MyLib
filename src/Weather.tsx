import { useState, type CSSProperties } from 'react'
import { CloudSun, CloudRain, Sun, Cloud, Snowflake, Navigation } from 'lucide-react'
import { set, useDesk, widgetSize } from './store'

function lunar(t: Date) {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      month: 'long',
      day: 'numeric',
    }).formatToParts(t)
    const m = parts.find((p) => p.type === 'month')!.value,
      d = Number(parts.find((p) => p.type === 'day')!.value)
    return (
      m.replace('十一月', '冬月').replace('十二月', '腊月') +
      (d === 10
        ? '初十'
        : d === 20
          ? '二十'
          : d === 30
            ? '三十'
            : '初十廿'[Math.floor(d / 10)] + '〇一二三四五六七八九十'[d % 10])
    )
  } catch {
    return t.getFullYear() + '年'
  }
}
type Forecast = { name: string; temp: number; hi: number; lo: number; code: number }
export function Widgets({ time: t, visible }: { time: Date; visible: boolean }) {
  const open = useDesk((s) => s.weather)
  const [city, write] = useState(''),
    [error, status] = useState(''),
    [weather, update] = useState<Forecast>()
  if (!visible) return null
  const m = t.getMonth(),
    y = t.getFullYear(),
    start = new Date(y, m, 1).getDay(),
    count = new Date(y, m + 1, 0).getDate()
  async function load(local: boolean) {
    status('正在查询…')
    try {
      let lat: number,
        lon: number,
        name = '当地天气'
      if (local) {
        const coords = await new Promise<GeolocationCoordinates>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { timeout: 8000 }),
        )
        lat = coords.latitude
        lon = coords.longitude
      } else {
        const res = await fetch(
          'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' +
            encodeURIComponent(city.trim()),
          { signal: AbortSignal.timeout(10000) },
        )
        const item = (await res.json()).results?.[0]
        if (!item) throw Error()
        lat = item.latitude
        lon = item.longitude
        name = item.name
      }
      const res = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=' +
          lat.toFixed(1) +
          '&longitude=' +
          lon.toFixed(1) +
          '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1',
        { signal: AbortSignal.timeout(10000) },
      )
      const { current, daily } = await res.json()
      update({
        name,
        temp: Math.round(current.temperature_2m),
        hi: Math.round(daily.temperature_2m_max[0]),
        lo: Math.round(daily.temperature_2m_min[0]),
        code: current.weather_code,
      })
      status('')
      set({ weather: false })
    } catch {
      status('暂时无法获取天气，请检查网络或手动输入城市。')
    }
  }
  const c = weather?.code ?? 1
  const [Icon, sky] =
    c === 0
      ? [Sun, '晴']
      : c <= 2
        ? [CloudSun, '局部多云']
        : c <= 48
          ? [Cloud, c === 3 ? '阴' : '雾']
          : c >= 71 && c <= 77
            ? [Snowflake, '雪']
            : [CloudRain, c >= 95 ? '雷雨' : '雨']
  return (
    <>
      <div className="widgets" style={{ '--u': widgetSize() + 'px' } as CSSProperties}>
        <div className="calendar">
          <div>
            <b>{m + 1}月</b>　{lunar(t)}
          </div>
          <div className="dates">
            {Array.from('日一二三四五六', (v) => (
              <span key={v}>{v}</span>
            ))}
            {Array.from({ length: count + start }, (_, i) => (
              <span key={i} className={i - start + 1 === t.getDate() ? 'today' : ''}>
                {i >= start ? i - start + 1 : ''}
              </span>
            ))}
          </div>
        </div>
        <button className="weather" aria-label="天气" onClick={() => set({ weather: true })}>
          <b>
            {weather?.name || '当地天气'} <Navigation size="1em" />
            {!weather && <small>示例</small>}
          </b>
          <span className="temp">{weather?.temp ?? 16}°</span>
          <Icon size="1.55em" />
          <b>{sky}</b>
          <div>
            <small>最高</small>
            {weather?.hi ?? 21}° <small>最低</small>
            {weather?.lo ?? 14}°
          </div>
        </button>
      </div>
      {open && (
        <div className="veil" onMouseDown={() => set({ weather: false })}>
          <form
            className="weatherPanel"
            onMouseDown={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault()
              load(false)
            }}
          >
            <h3>当地天气</h3>
            <p>
              使用当前位置时，浏览器会请求定位授权。仅向{' '}
              <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                Open-Meteo
              </a>{' '}
              发送保留一位小数的经纬度，不保存精确位置。也可以按城市名称查询。
            </p>
            <button type="button" onClick={() => load(true)}>
              使用当前位置
            </button>
            <p>
              <input
                autoFocus
                placeholder="输入城市"
                value={city}
                onChange={(e) => write(e.target.value)}
                required
              />
              <button>查询</button>
            </p>
            {error && <p>{error}</p>}
            <button type="button" onClick={() => set({ weather: false })}>
              完成
            </button>
          </form>
        </div>
      )}
    </>
  )
}
