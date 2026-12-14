import { SiteHeader } from "./PageHeader";
import { useState } from "react";
import { Link } from "react-router";
import Trail from "./Trail";
import "./WelcomePage.css";

const week = [
  ["Mon", "Upper body", "35 min", "Dumbbell press, rows and shoulder presses", "Your last set of rows felt easy. The coach adds two reps and keeps the weight the same."],
  ["Tue", "Cardio", "25 min", "Easy jog and a walking cooldown", "With a short session available today, the coach picked a run you can do near home."],
  ["Wed", "Lower body", "40 min", "Goblet squats, reverse lunges and calf raises", "Your profile lists dumbbells, so the coach swapped barbell squats for goblet squats."],
  ["Thu", "Recovery", "15 min", "Gentle walk and hip mobility", "After three training days, your plan leaves time for recovery."],
  ["Fri", "Full body", "45 min", "Squats, push-ups and dumbbell rows", "Your longest time slot is Friday, so the coach put your full-body workout here."],
  ["Sat", "Cardio", "30 min", "Steady cycling and an easy cooldown", "You logged 25 minutes on the bike last week. This session adds five minutes at the same pace."],
  ["Sun", "Rest day", "Off", "No scheduled workout", "Your plan keeps Sundays free to match your weekly availability."],
];

export default function WelcomePage() {
  const [day, setDay] = useState(0);
  const [, title, duration, exercises, note] = week[day];
  return <main className="welcome">
    <SiteHeader>
      <nav><Link to="/login">Log in</Link><Link className="solid" to="/register">Register</Link></nav>
    </SiteHeader>
    <section className="intro">
      <Trail/>
      <div>
        <small className="eyebrow">AI-powered fitness</small>
        <h1>Personal training,<br/>built for <em>you.</em></h1>
        <p>Get a workout plan tailored to your goals, equipment and schedule. Your AI coach adjusts your next workout as you log your progress.</p>
        <div className="actions">
          <Link className="solid" to="/register">Create account <span aria-hidden="true">→</span></Link>
          <Link to="/login">Log in</Link>
        </div>
      </div>
    </section>
    <section className="preview">
      <h2>Your week with AI <span>Sample plan</span></h2>
      <div className="panels">
        <article>
          <h3>Weekly schedule</h3>
          <div className="days">
            {week.map(([name], index) => <button key={name} aria-pressed={index === day} onClick={() => setDay(index)}>
              {name}
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={index === 3 || index === 6 ? "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z" :
                  index === 1 || index === 5 ? "M2 12h5l3-9 4 18 3-9h5" :
                  "M3 10V14M6 6V18M9 8V16M9 12H15M15 8V16M18 6V18M21 10V14"}/>
              </svg>
            </button>)}
          </div>
          <div aria-live="polite"><b>{title} · {duration}</b><p>{exercises}</p></div>
        </article>
        <article aria-live="polite">
          <h3><svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor" aria-hidden="true"><path d="M10 4Q11 14 20 15Q11 16 10 26Q9 16 0 15Q9 14 10 4M20 0Q21 6 26 6Q21 7 20 12Q19 7 14 6Q19 6 20 0"/></svg> Coach insight</h3>
          <p>{note}</p>
          <Link to="/register">Get my plan →</Link>
        </article>
      </div>
    </section>
  </main>
}
