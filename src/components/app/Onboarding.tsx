import { useState } from 'react'
import { BIZ_TYPES, type BizType } from '../../lib/store'

const SLIDES = [
  {
    title: 'Know your money',
    body: 'Ojabook keeps a simple cash book for your business. Record sales, expenses and who still owes you, right on this device.',
  },
  {
    title: 'See how the business is doing',
    body: 'Cash in, money spent and profit are worked out for you. Later payments land on the day they arrive, so the numbers stay honest.',
  },
  {
    title: 'What do you do?',
    body: 'Pick the one that fits best. This only sets up the app: goods sellers get the sales ledger, service providers also get Jobs.',
  },
]

export default function Onboarding({
  onDone,
}: {
  onDone: (bizType: BizType) => void
}) {
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<BizType | null>(null)
  const last = step === SLIDES.length - 1

  return (
    <div className="card onboarding">
      <div className="onboarding-progress" aria-live="polite">
        Step {step + 1} of {SLIDES.length}
      </div>
      <h1 className="onboarding-title">{SLIDES[step].title}</h1>
      <p className="onboarding-body">{SLIDES[step].body}</p>

      {last ? (
        <div className="choice-list" role="radiogroup" aria-label="Business type">
          {BIZ_TYPES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={choice === option.value}
              className="choice-card"
              onClick={() => setChoice(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="onboarding-dots" aria-hidden="true">
        {SLIDES.map((_, i) => (
          <span key={i} className={i === step ? 'is-active' : undefined} />
        ))}
      </div>

      <div className="form-actions">
        {step > 0 ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStep((s) => s - 1)}
          >
            Back
          </button>
        ) : null}
        {!last ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setStep((s) => s + 1)}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!choice}
            onClick={() => choice && onDone(choice)}
          >
            Continue
          </button>
        )}
      </div>
    </div>
  )
}
