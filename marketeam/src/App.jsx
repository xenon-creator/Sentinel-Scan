import { useState } from 'react'
import TypewriterHeading from './TypewriterHeading'
import Scene3D from './three/Scene3D'
import './App.css'

const LOGOS = [
  'https://polo-pecan-73837341.figma.site/_assets/v11/1e7b0e6fcc016cd28aec5c68990118b8c54c35a5.svg',
  'https://polo-pecan-73837341.figma.site/_assets/v11/3eac03c183db2ae080d910159211c14843398b61.svg',
  'https://polo-pecan-73837341.figma.site/_assets/v11/17705a4c0023a0e5a99154dfb10582adbbf4260b.svg',
  'https://polo-pecan-73837341.figma.site/_assets/v11/0e5f442b09dc5c248e3e60d40a65505fb1887228.svg',
  'https://polo-pecan-73837341.figma.site/_assets/v11/63f99030ceb459e3c9ab9e429cfa2353491d3816.svg',
]

const RightArrow = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ verticalAlign: 'middle' }}>
    <path d="M3 9h10M9 4l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function App() {
  const [typingDone, setTypingDone] = useState(false)

  return (
    <div className="app">
      <Scene3D />

      <header className="header fade-down">
        <div className="header-inner">
          <div className="header-left">
            <img
              className="header-logo"
              src="https://polo-pecan-73837341.figma.site/_assets/v11/17ae538989a509947a8de3892c644664895e69b1.png"
              alt="Marketeam"
              height="32"
            />
            <nav className="nav-links">
              {['Your Team', 'Solutions', 'Blog', 'Pricing'].map((item) => (
                <a key={item} href="#" className="nav-link">{item}</a>
              ))}
            </nav>
          </div>
          <div className="header-right">
            <a href="#" className="nav-link nav-link-white">Log In</a>
            <div className="btn-border-wrap btn-border-wrap-anim">
              <button className="btn btn-fill-left">Join Now</button>
            </div>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div className="hero-left fade-up">
            <TypewriterHeading onComplete={() => setTypingDone(true)} />

            {typingDone && (
              <div className="start-project-wrap scale-in-delayed">
                <div className="btn-border-wrap btn-border-wrap-anim">
                  <button className="btn btn-start btn-fill-right">
                    Start Project
                    <RightArrow />
                  </button>
                </div>
              </div>
            )}

            <div className="cursor-badge scale-in-delayed-2">
              <svg width="20" height="24" viewBox="0 0 20 24" fill="none">
                <path d="M2 2l15 10-6 1.5L9 20l-4-7L2 2z" fill="#A068FF" />
              </svg>
              <span className="cursor-label">David</span>
            </div>
          </div>
        </div>
      </section>

      <section className="logo-ticker fade-up-late">
        <div className="ticker-fade">
          <div className="ticker-track">
            {Array.from({ length: 4 }).map((_, group) =>
              LOGOS.map((src, i) => (
                <img key={`${group}-${i}`} className="ticker-logo" src={src} alt="" />
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
