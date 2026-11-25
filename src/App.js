import React from 'react';
import { useState } from 'react';
import emailjs from "@emailjs/browser";
import './App.css'; // Import your CSS file here
import heroBgImage from '../src/assets/images/hero-bg.jpg';
import Iaeng from "../src/assets/images/iaeng.jpg"
import Blog1 from "../src/assets/images/blog-1.jpg"
import HeroBanner from "../src/assets/images/hero-banner.jpg"
import { MailOpenSharp } from 'react-ionicons'
import { PhonePortraitOutline } from 'react-ionicons'
import { LocationSharp } from 'react-ionicons'
import { LogoLinkedin } from 'react-ionicons'
import { LogoGithub } from 'react-ionicons'
import { CodeSlashOutline } from 'react-ionicons'
import AA from "../src/assets/images/aa.jpg"
import AbsImg from "../src/assets/images/absolute-image.jpg"
import ScrollToTop from "react-scroll-to-top";
import { GitCompareOutline } from 'react-ionicons'
import { GitBranchOutline } from 'react-ionicons'
import { ArrowForwardSharp } from 'react-ionicons'

import { AnalyticsSharp } from 'react-ionicons'

// Site content. Experience, projects and skills are copied from the resume;
// keep the wording and the numbers in sync with it.
const headline = 'Backend & AI Engineer | 2 Years | Python, FastAPI, PostgreSQL, ClickHouse, LLM Apps';

const experience = [
  {
    company: 'Nitro Commerce, Gurugram',
    url: 'https://nitrocommerce.ai/',
    title: 'SDE 1',
    dates: 'October 2025 - Present',
    mode: 'On-site',
    points: [
      'Migrated the OLAP warehouse from Redshift to ClickHouse via S3 and ETL pipelines, lowering cost by INR 10K/day and query latency on billion-row tables from 12s to under 1s.',
      'Automated incremental ETL jobs moving 50M+ rows/day from AWS RDS into ClickHouse, with batched inserts, row-count checks and retries.',
      'Built an ads automation service on FastAPI, ARQ workers and PostgreSQL that schedules start/stop for 1,000+ campaigns, saving INR 5M+ in ad spend.',
      'Optimized the brand dashboard reporting APIs for 150+ concurrent clients with connection pooling, pagination and partitioned materialized views, cutting response time from 3s to 0.2s.',
      'Engineered LangChain + LangGraph chatbots used by brands, persisting memory in PostgreSQL so chats resume across sessions, handling 1,000+ conversations daily.',
    ],
  },
  {
    company: 'Zodiaclabs, Gurugram',
    url: 'https://zodiac.nitrocommerce.ai/',
    title: 'Founding Engineer',
    dates: 'January 2025 - September 2025',
    mode: 'On-site',
    points: [
      'Developed a React Query data layer eliminating duplicate requests, trimming network calls by 40%.',
      'Accelerated 20MB+ image-heavy tables (10K+ rows) to 60 FPS with list virtualization and lazy loading.',
      'Shipped 15+ features with founders and designers, managing frontend state in Zustand.',
      'Integrated Sentry and Mixpanel into ZodiacAI, tracking 25+ user events and cutting bug-resolution time.',
      'Reduced initial bundle size by 35% through code splitting, improving load time from 3.5s to 1.8s.',
    ],
  },
  {
    company: 'GlowTechMor Private Limited, Bangalore',
    url: 'https://www.glowtechmor.com/',
    title: 'MERN Stack Intern',
    dates: 'November 2023 - May 2024',
    mode: 'Remote',
    points: [
      'Enhanced the RailKafe React/Redux UI with 10+ REST APIs, raising the Lighthouse score from 60 to 85+.',
      'Delivered EmailHub MERN modules and Slack integrations, writing setup guides for 20+ teammates.',
    ],
  },
];

const projects = [
  {
    name: 'Nyaya Search: AI Legal Research Engine',
    stack: 'Python, FastAPI, PostgreSQL + pgvector, Redis, Groq API, bge-m3, Cloudflare Code Mode, MCP, Docker',
    linkLabel: 'Live',
    url: 'https://nyaya.paediaconnect.com/',
    points: [
      'Launched a RAG engine over 35,000+ Supreme Court judgments that answers legal questions with paragraph-level citations at p95 under 2s.',
      'Constructed a PDF-to-embedding pipeline on PostgreSQL job queues, indexing 500K+ paragraphs in pgvector with hybrid keyword and vector search.',
      'Validated every citation and quote in code before display, reaching 100% citation validity and 95% answer accuracy on a labelled test set.',
      'Secured the public API with per-IP rate limits, a daily LLM budget cap and a Redis answer cache serving repeat answers in 46 ms.',
    ],
  },
  {
    name: 'Autonomous Multi-Agent Social Media Agency',
    stack: 'CrewAI, FastAPI, React, TypeScript, PostgreSQL, Docker, Pydantic',
    linkLabel: 'GitHub',
    url: 'https://github.com/sarthaksingh007/ai_agent_social',
    points: [
      'Created a CrewAI pipeline where 4 AI agents research, write, validate and publish social content.',
      'Designed a Docker-based FastAPI + PostgreSQL backend with validated handoffs across 3 workers.',
      'Implemented CI/CD on GitHub Actions and Cloudflare Tunnel, adding test gates and under 5-minute releases.',
    ],
  },
];

const skills = [
  { title: 'Languages', items: 'Python, TypeScript, JavaScript, SQL, C++' },
  { title: 'Backend', items: 'FastAPI, Node.js, Express.js, NestJS, REST APIs, GraphQL, WebSockets, Microservices, ARQ' },
  { title: 'AI & LLMs', items: 'LangChain, LangGraph, CrewAI, RAG, Vector Databases (pgvector, Pinecone), AI Agents, MCP, Prompt Engineering, OpenAI API' },
  { title: 'Databases', items: 'PostgreSQL, ClickHouse, MongoDB, Redis, MySQL, ETL Pipelines' },
  { title: 'Cloud & DevOps', items: 'AWS (S3, RDS, EC2, Redshift), Docker, Nginx, GitHub Actions (CI/CD), Linux, Git' },
  { title: 'Frontend', items: 'React, Next.js, Redux, Zustand, React Query, Tailwind CSS' },
  { title: 'Automation & Tools', items: 'Selenium, Puppeteer, Sentry, Mixpanel' },
];


function App() {

  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const toggleNavbar = () => {
    setIsOpen(!isOpen);
  };

  const HandleSubmit = (e) => {
    e.preventDefault();

    //email js service id, template id, public key
    const serviceId = 'service_whecm6a';
    const templateId = 'template_zhai9tk';
    const publicKey = 'xw99c06UwUfBK26Uz';

    //create object for naming 
    const templateParams = {
      from_name: name,
      from_email: email,
      to_name: 'Sarthak Singh',
      message: message,
    };

    //send the email using EmailJs
    emailjs.send(serviceId, templateId, templateParams, publicKey)
      .then((response) => {
        console.log("Email sent successfully!", response);
        setName('');
        setEmail('');
        setMessage('');
      })
      .catch((error) => {
        console.log("Error sending email:", error);
      })
  }


  return (
    <div >
      {/* Header */}
      <header className={`header ${isOpen ? 'nav-active' : 'header'}`} data-header>
        <div className="container">
          <a href="#">
            <h1 className="logo">Sarthak</h1>
          </a>
          <button
            className="nav-toggle-btn"
            aria-label="Toggle Menu"
            data-nav-toggle-btn
            onClick={toggleNavbar}
          >
            <ion-icon
              name={isOpen ? 'close-outline' : 'menu-outline'}
              className="menu-icon"
            ></ion-icon>
          </button>
          {/* Navigation */}
          <nav className={`navbar container ${isOpen ? 'nav-active' : 'navbar container'}`}>
            <ul className="navbar-list">
              <li>
                <a href="#home" className="navbar-link" data-nav-link>
                  Home
                </a>
              </li>
              <li>
                <a href="#about" className="navbar-link" data-nav-link>
                  About
                </a>
              </li>
              <li>
                <a href="#experience" className="navbar-link" data-nav-link>
                  Experience
                </a>
              </li>
              <li>
                <a href="#portfolio" className="navbar-link" data-nav-link>
                  Projects
                </a>
              </li>
              <li>
                <a href="#skills" className="navbar-link" data-nav-link>
                  Skills
                </a>
              </li>
              <li>
                <a href="#contact" className="navbar-link" data-nav-link>
                  Contact
                </a>
              </li>
              <li>
                <a href="#blog" className="navbar-link" data-nav-link>
                  Societies
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/in/sarthak661/"
                  className="navbar-link"
                  data-nav-link
                >
                  LinkedIn
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main>
        <ScrollToTop smooth color="#6f00ff" />
        <article>
          {/* Hero Section */}
          <section className="hero" id="home" style={{ backgroundImage: `url(${heroBgImage})` }}>

            <div className="container">
              <div className="hero-banner">

                <img src={HeroBanner} width="800" height="864" loading="lazy" alt="Sarthak Singh"
                  className="img-cover" />

              </div>
              {/* Hero Content */}
              <div className="hero-content">
                <h2 className="hero-title">
                  <span>Hello I'm</span>
                  <strong>Sarthak</strong>{headline}
                </h2>
                <p className="hero-text">
                  SDE 1 at Nitro Commerce, Gurugram, India.
                </p>
                <div className="btn-group">
                  <a href="https://drive.google.com/file/d/1gtyBG9kNowlpW8idl87woQu0C3aJqlD3/view" className="btn btn-primary blue">Resume</a>
                  <a href="#about" className="btn">About Me</a>
                </div>
              </div>
            </div>
          </section>

          {/* About Section */}
          <section className="section about" id="about">
            <div className="container">
              <figure className="about-banner">

                <img src={AA} width="800" height="652" loading="lazy" alt="Sarthak Singh"
                  className="img-cover" />

                <img src={AbsImg} width="800" height="717" loading="lazy" alt="Sarthak Singh"
                  className="abs-img" />

                <div className="abs-icon abs-icon-1">
                  <AnalyticsSharp
                    color={'#ffffff'}
                    title={""}
                    height="60px"
                    width="60px"
                  />
                </div>

                <div className="abs-icon abs-icon-2">
                  <GitCompareOutline
                    color={'#ffffff'}
                    title={""}
                    height="60px"
                    width="60px"
                  />
                </div>

                <div className="abs-icon abs-icon-3">
                  <GitBranchOutline
                    color={'#ffffff'}
                    title={""}
                    height="60px"
                    width="60px"
                  />
                </div>


              </figure>
              {/* About Content */}
              <div className="about-content">
                <p className="section-subtitle">About Me</p>
                <h2 className="h2 section-title">Backend & AI Engineer</h2>
                <p className="section-text" style={{ textAlign: 'justify' }}>
                  I am a Backend & AI Engineer with 2 years of experience, currently <b>SDE 1</b> at{' '}
                  <b>Nitro Commerce, Gurugram</b>. I work with Python, FastAPI, PostgreSQL, ClickHouse and LLM apps.
                </p>
                <p className="section-text" style={{ textAlign: 'justify' }}>
                  I hold a <b>B.Tech</b> in <b>Information Technology</b> from{' '}
                  <b>Indian Institute of Information Technology, Una</b> (April 2021 - May 2025).
                </p>
                <a href="#portfolio" className="btn btn-primary blue">View Projects</a>
              </div>
            </div>
          </section>

          {/* Experience Section */}
          <section className="section experience" id="experience">
            <div className="container">
              <p className="section-subtitle">Experience</p>
              <h2 className="h2 section-title">Work Experience</h2>
              <ul className="experience-list">
                {experience.map((job) => (
                  <li key={job.company}>
                    <div className="experience-card">
                      <h3 className="h3 card-title">
                        <a href={job.url}>{job.company}</a>
                      </h3>
                      <p className="card-subtitle">
                        {job.title} | {job.dates} | {job.mode}
                      </p>
                      <ul className="card-points">
                        {job.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Blog Section */}
          <section className="section blog" id="blog">
            <div className="container">
              {/* Blog Content */}
              <p className="section-subtitle">Clubs and Societies</p>
              <h2 className="h2 section-title">Professional bodies Memberships</h2>
              {/* Blog List */}
              <ul className="blog-list">
                {/* Blog Card 1 */}
                <li>
                  <div className="blog-card">
                    <figure className="card-banner">
                      <a href="https://www.iaeng.org/">
                        <img
                          src={Iaeng}
                          width="1181"
                          height="843"
                          loading="lazy"
                          alt="Jim Morisson Says when the musics over turn off the light"
                          className="img-cover"
                        />
                      </a>
                    </figure>
                    <a className="card-tag">International Association of Engineers</a>
                    <h3 className="card-title">
                      <a>Member number: 348896</a>
                    </h3>
                  </div>
                </li>
                {/* Blog Card 2 */}
                <li>
                  <div className="blog-card">
                    <figure className="card-banner">
                      <a href="https://www.internetsociety.org/">
                        <img
                          src={Blog1}
                          width="1181"
                          height="843"
                          loading="lazy"
                          alt="Jim Morisson Says when the musics over turn off the light"
                          className="img-cover"
                        />
                      </a>
                    </figure>
                    <a className="card-tag">Internet Society</a>
                    <h3 className="card-title">
                      <a>Global Member</a>
                    </h3>
                  </div>
                </li>
                {/* More blog cards can be added here */}
              </ul>
            </div>
          </section>

          {/* Portfolio Section */}
          <section className="section portfolio" id="portfolio">
            <div className="container">
              {/* Portfolio Content */}
              <p className="section-subtitle">Portfolio</p>
              <h2 className="h2 section-title" style={{ marginBlockEnd: '80px' }}>Projects</h2>
              {/* Portfolio List */}
              <ul className="portfolio-list">
                {projects.map((project) => (
                  <li key={project.name}>
                    <div className="portfolio-card">
                      <div className="card-content">
                        <h3 className="h3 card-title">
                          <a href={project.url}>{project.name}</a>
                        </h3>
                        <p className="card-subtitle">{project.stack}</p>
                        <ul className="card-points">
                          {project.points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                        <span className="btn-link">
                          <a href={project.url}>
                            <span>{project.linkLabel}</span>
                          </a>
                          <ArrowForwardSharp
                            color={'#df2a2a'}
                            title={""}
                            height="25px"
                            width="25px"
                          />
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Skills Section */}
          <section className="section skills" id="skills">
            <div className="container">
              {/* Skills Content */}
              <p className="section-subtitle">Skills</p>
              <h2 className="h2 section-title" style={{ marginBlockEnd: '70px' }}>Technical Skills</h2>
              {/* Skills List */}
              <ul className="skills-list">
                {skills.map((row) => (
                  <li className="skills-item" key={row.title}>
                    <div className="skills-card" style={{ width: '95%', height: '100%' }}>
                      <p className="skills-title">
                        <strong>{row.title}</strong>
                      </p>
                      <p className="skills-text">
                        <b>{row.items}</b>
                      </p>
                    </div>
                  </li>
                ))}
                <li className="skills-item">
                  <div className="skills-card" style={{ width: '95%', height: '100%' }}>
                    <p className="skills-title"><strong>Coding Profiles</strong></p>
                    <p className="skills-text"> <a href="https://leetcode.com/u/sarthak_2022/">LeetCode</a></p>
                    <p className="skills-text"> <a href="https://github.com/sarthaksingh007">GitHub</a></p>
                  </div>
                </li>
              </ul>
            </div>
          </section>

          {/* Contact Section */}
          <section className="section contact" id="contact">
            <div className="container">
              {/* Contact Content */}
              <div className="contact-card">
                {/* Contact Form */}
                <div className="wrapper">
                  <form onSubmit={HandleSubmit} className="contact-form">
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your Name" required className="contact-input" />
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required className="contact-input" />
                    <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message" required className="contact-input"></textarea>
                    <button type="submit" className="btn-submit">Submit Message</button>
                  </form>
                  {/* Contact List */}
                  <ul className="contact-list">
                    <li className="contact-item">
                      <div className="contact-icon">
                        <LocationSharp
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">Address</h3>
                        <address className="contact-item-link">Gurugram, India</address>
                      </div>
                    </li>
                    <li className="contact-item">
                      <div className="contact-icon">
                        <MailOpenSharp
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">Email</h3>
                        <a href="mailto:sarthak.iiitu@gmail.com" className="contact-item-link">sarthak.iiitu@gmail.com</a>
                      </div>
                    </li>
                    <li className="contact-item">
                      <div className="contact-icon">
                        <PhonePortraitOutline
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">Phone</h3>
                        <a href="tel:+917248132013" className="contact-item-link">+91 7248132013</a>
                      </div>
                    </li>
                    <li className="contact-item">
                      <div className="contact-icon">
                        <LogoLinkedin
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">LinkedIn</h3>
                        <a href="https://www.linkedin.com/in/sarthak661/" className="contact-item-link">linkedin.com/in/sarthak661</a>
                      </div>
                    </li>
                    <li className="contact-item">
                      <div className="contact-icon">
                        <LogoGithub
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">GitHub</h3>
                        <a href="https://github.com/sarthaksingh007" className="contact-item-link">github.com/sarthaksingh007</a>
                      </div>
                    </li>
                    <li className="contact-item">
                      <div className="contact-icon">
                        <CodeSlashOutline
                          color={'#ffffff'}
                          title={""}
                          height="35px"
                          width="35px"
                        />
                      </div>
                      <div>
                        <h3 className="contact-item-title">LeetCode</h3>
                        <a href="https://leetcode.com/u/sarthak_2022/" className="contact-item-link">leetcode.com/u/sarthak_2022</a>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </article>
      </main>

      {/* Footer */}
      <footer class="footer">
        <div class="container">

          <p class="copyright">
            &copy; 2026 <a href="/" class="copyright-link">Sarthak</a>. All Rights Reserved
          </p>

          <ul class="footer-list">
            <li>
              <a href="/" class="footer-link">Terms & Condition</a>
            </li>

            <li>
              <a href="/" class="footer-link">Privacy Policy</a>
            </li>
          </ul>

        </div>
      </footer>
    </div>
  );
}

export default App;

