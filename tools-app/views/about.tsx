import React from 'react';
import { Github, Mail, ExternalLink } from 'lucide-react';

export const About: React.FC = () => {
  const skills = ['TypeScript', 'Rust', 'WebAssembly', 'Systems Design', 'AI Engineering', 'Performance'];

  return (
    <div className="w-full">
      <section className="land-hero grain">
        <div className="land-wrap py-14 md:py-20">
          <span className="land-kicker">
            <b />
            <span>About · Camilo Farfán</span>
          </span>
          <h1 className="land-h1">Software engineer &amp; builder</h1>
          <p className="land-lede !mb-0">
            Building fast client-side developer utilities, Rust desktop/WASM apps, and animated
            crash courses that make complex engineering topics visual and interactive.
          </p>
        </div>
      </section>

      <section className="land-dark">
        <div className="land-wrap">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="util-card c-0">
              <div className="util-card-top">
                <span className="util-badge">STACK</span>
                <span className="util-tag">Core focus</span>
              </div>
              <h3>What I build with</h3>
              <div className="flex flex-wrap gap-2 mt-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="util-tag"
                    style={{ background: '#fffaf0', fontSize: '12px', padding: '6px 14px' }}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="util-card c-1">
              <div className="util-card-top">
                <span className="util-badge">LINKS</span>
                <span className="util-tag">Elsewhere</span>
              </div>
              <h3>Find my work</h3>
              <p>
                Explore open-source projects on GitHub or try the animated engineering crash courses.
              </p>
              <div className="flex flex-wrap gap-3 mt-auto pt-2">
                <a
                  href="https://github.com/cfarfan"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lbtn sm"
                >
                  <Github size={16} />
                  <span>GitHub</span>
                </a>
                <a
                  href="https://cfarfan.github.io"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lbtn sm"
                >
                  <ExternalLink size={16} />
                  <span>Courses</span>
                </a>
                <a
                  href="mailto:camilo.farfanp@gmail.com"
                  className="lbtn sm"
                >
                  <Mail size={16} />
                  <span>Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
