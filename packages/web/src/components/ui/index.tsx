/**
 * Shared UI primitives.
 *
 * These mirror the controls iOS uses so the editor feels native: filled and
 * tinted buttons, inset grouped fields, segmented controls, switches.
 */

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'
import './ui.css'

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'filled' | 'tinted' | 'plain' | 'gray' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  loading?: boolean
  fullWidth?: boolean
}

export function Button({
  variant = 'plain',
  size = 'md',
  icon,
  loading = false,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`btn btn--${variant} btn--${size} ${fullWidth ? 'btn--block' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <span className="btn__spinner" aria-hidden /> : icon}
      {children ? <span className="btn__label">{children}</span> : null}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

interface PanelProps {
  title?: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  scroll?: boolean
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className = '',
  scroll = true,
}: PanelProps) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel__header">
          <div className="panel__titles">
            {title ? <h2 className="panel__title">{title}</h2> : null}
            {subtitle ? <p className="panel__subtitle">{subtitle}</p> : null}
          </div>
          {actions ? <div className="panel__actions">{actions}</div> : null}
        </header>
      )}
      <div className={scroll ? 'panel__body panel__body--scroll' : 'panel__body'}>{children}</div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Field wrapper — grouped rows like iOS settings                      */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  children,
  inline = false,
}: {
  label?: string
  hint?: string
  children: ReactNode
  inline?: boolean
}) {
  return (
    <div className={`field ${inline ? 'field--inline' : ''}`}>
      {label ? <span className="field__label">{label}</span> : null}
      <div className="field__control">
        {children}
        {hint ? <p className="field__hint">{hint}</p> : null}
      </div>
    </div>
  )
}

export function FieldGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="field-group">
      {title ? <p className="field-group__title">{title}</p> : null}
      <div className="field-group__body">{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean
}

export function TextInput({ mono = false, className = '', ...rest }: TextInputProps) {
  return <input className={`input ${mono ? 'input--mono' : ''} ${className}`} {...rest} />
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Array<{ value: string; label: string }>
}

export function Select({ options, className = '', ...rest }: SelectProps) {
  return (
    <div className={`select ${className}`}>
      <select {...rest}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <svg className="select__chevron" viewBox="0 0 12 8" aria-hidden>
        <path
          d="M1 1.5 6 6.5l5-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export function TextArea({
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLTextAreaElement> & { className?: string }) {
  return <textarea className={`input input--area ${className}`} {...rest} />
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="visually-hidden"
      />
      <span className="toggle__track" aria-hidden>
        <span className="toggle__thumb" />
      </span>
      <span className="visually-hidden">{label}</span>
    </label>
  )
}

/* ------------------------------------------------------------------ */
/* Segmented control                                                   */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: Array<{ value: T; label: string; icon?: ReactNode }>
  value: T
  onChange: (next: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className={`segmented segmented--${size}`} role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={`segmented__item ${option.value === value ? 'is-active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon?: ReactNode
  title: string
  message?: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      {icon ? <div className="empty__icon">{icon}</div> : null}
      <p className="empty__title">{title}</p>
      {message ? <p className="empty__message">{message}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

export function Spinner({ size = 20 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-label="Loading" />
}
