import { useState, useEffect, useRef } from 'react'

const TEXT = "Unlock Top Marketing Talent You Thought Was Out of Reach -- Now Just One Click Away!"
const BLACK_LEN = 67
const SPEED = 35
const START_DELAY = 400

export default function TypewriterHeading({ onComplete }) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)
  const idxRef = useRef(0)
  const calledRef = useRef(false)

  useEffect(() => {
    const startTimer = setTimeout(() => {
      const interval = setInterval(() => {
        idxRef.current++
        if (idxRef.current >= TEXT.length) {
          clearInterval(interval)
          setDisplayed(TEXT)
          setDone(true)
          if (!calledRef.current) {
            calledRef.current = true
            onComplete?.()
          }
        } else {
          setDisplayed(TEXT.slice(0, idxRef.current))
        }
      }, SPEED)
    }, START_DELAY)
    return () => clearTimeout(startTimer)
  }, [onComplete])

  return (
    <h1 className="typewriter-heading">
      <span className="tw-black">{displayed.slice(0, BLACK_LEN)}</span>
      <span className="tw-white">{displayed.slice(BLACK_LEN)}</span>
      {!done && <span className="tw-cursor" />}
    </h1>
  )
}
