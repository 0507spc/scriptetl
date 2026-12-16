/**
 * The code view.
 *
 * Shows the generated Scriptable script with line numbers and syntax
 * highlighting.
 */

import { useMemo } from 'react'

import { tokenizeLines } from '../../lib/highlight'
import './CodeView.css'

export function CodeView({ code }: { code: string }) {
  const lines = useMemo(() => tokenizeLines(code), [code])

  return (
    <div className="code-view" role="region" aria-label="Generated Scriptable code">
      <div className="code-view__gutter" aria-hidden>
        {lines.map((_, index) => (
          <span key={index} className="code-view__line-number">
            {index + 1}
          </span>
        ))}
      </div>
      <pre className="code-view__code">
        <code>
          {lines.map((tokens, index) => (
            <span className="code-view__line" key={index}>
              {tokens.map((token, tokenIndex) => (
                <span className={`tok tok--${token.type}`} key={tokenIndex}>
                  {token.value}
                </span>
              ))}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
