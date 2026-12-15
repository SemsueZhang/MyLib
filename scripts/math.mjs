import { mathjax } from '@mathjax/src/js/mathjax.js'
import { TeX } from '@mathjax/src/js/input/tex.js'
import { liteAdaptor } from '@mathjax/src/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler } from '@mathjax/src/js/handlers/html.js'
import { SerializedMmlVisitor } from '@mathjax/src/js/core/MmlTree/SerializedMmlVisitor.js'
import { STATE } from '@mathjax/src/js/core/MathItem.js'
import '@mathjax/src/js/input/tex/ams/AmsConfiguration.js'
import '@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js'
import '@mathjax/src/js/input/tex/configmacros/ConfigMacrosConfiguration.js'

RegisterHTMLHandler(liteAdaptor())
const visitor = new SerializedMmlVisitor()
export function mathFor(macros = {}) {
  for (const [name, val] of Object.entries(macros)) {
    if (
      !/^[A-Za-z]+$/.test(name) ||
      !(
        typeof val === 'string' ||
        (Array.isArray(val) &&
          val.length === 2 &&
          typeof val[0] === 'string' &&
          Number.isInteger(val[1]) &&
          val[1] >= 0 &&
          val[1] <= 9)
      )
    )
      throw Error('宏定义无效 ' + name)
  }
  const input = new TeX({
    packages: ['base', 'ams', 'newcommand', 'configmacros'],
    macros,
    maxBuffer: 32768,
    maxMacros: 2000,
  })
  const doc = mathjax.document('', { InputJax: input })
  return (source, display) => {
    if (source.length > 32768) throw Error('公式过长')
    const math = visitor.visitTree(doc.convert(source, { display, end: STATE.CONVERT }))
    if (math.includes('<merror'))
      throw Error(math.match(/data-mjx-error="([^"]+)/)?.[1] || '公式错误 ' + source)
    // MathML Core browsers ignore most mathvariant values. Emit actual double-struck glyphs.
    return math.replace(
      /<(mi|mn)([^>]*?)mathvariant="double-struck"([^>]*)>([A-Za-z0-9]+)<\/\1>/g,
      (_, tag, left, right, letters) => {
        const legacy = { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }
        const mapped = Array.from(
          letters,
          (ch) =>
            legacy[ch] ||
            String.fromCodePoint(
              ch.charCodeAt(0) + (ch >= 'a' ? 0x1d552 - 97 : ch >= 'A' ? 0x1d538 - 65 : 0x1d7d8 - 48),
            ),
        ).join('')
        return '<' + tag + left + 'mathvariant="normal"' + right + '>' + mapped + '</' + tag + '>'
      },
    )
  }
}
