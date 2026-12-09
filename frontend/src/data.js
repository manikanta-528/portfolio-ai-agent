// ===== frontend/src/data.js =====
// Central data file: holds all portfolio content separately from the UI layout in App.jsx.
// Each `export const` makes that variable importable in App.jsx.
// Visibility rule for items with `published`:
//   published: true  -> shown everywhere (local dev + deployed production site)
//   published: false -> shown ONLY in local `npm run dev` with a "Draft" badge

// Contact links, coding profiles, and resume file path.
// `import.meta.env.BASE_URL` is Vite's base URL (usually "/"), so `${BASE_URL}resume.pdf`
// points to `public/resume.pdf`. To update your resume later, just replace `public/resume.pdf`.
export const LINKS = {
  email: "srisairavanam@gmail.com",
  phone: "+91 6281235413",
  linkedin: "", // TODO: add your LinkedIn URL (button appears automatically once filled)
  github: "https://github.com/manikanta-528",
  leetcode: "https://leetcode.com/u/_manikanta-123/",
  resume: `${import.meta.env.BASE_URL}resume.pdf`,
};

// College degree details shown at the top of the Experience & Education timeline.
export const EDUCATION = {
  school: "B.V.C. Institution of Technology & Science",
  degree: "B.E. in Electrical & Electronics Engineering",
  years: "2022 – 2026",
  cgpa: "CGPA: 7.42",
};

// Skills grouped by category. Each object has:
// - `group`: heading of the skill category
// - `items`: array of skill names rendered as pill chips
export const SKILLS = [
  { group: "Languages", items: ["Python", "SQL", "C/C++"] },
  { group: "Web", items: ["HTML", "CSS", "JavaScript", "Bootstrap", "Flexbox"] },
  { group: "AI & LLM", items: ["LLMs", "Claude", "RAG", "MCP", "APIs", "Prompt Engineering", "Context Engineering"] },
  { group: "Data & Vision", items: ["Data Analytics", "Data Visualization", "OpenCV"] },
  { group: "Cloud & Platforms", items: ["AWS (Basics)", "Snowflake (Basics)", "Salesforce", "ServiceNow"] },
  { group: "Tools & Practices", items: ["Visual Studio Code", "Git", "GitHub", "SDLC", "Agile", "QA & Testing"] },
];

// Internships / experience timeline entries. Empty strings (`""`) are skipped in the UI.
export const EXPERIENCE = [
  {
    role: "Data Analytics Internship (four months)",
    org: "Talent Shine India Pvt. Ltd., with the Andhra Pradesh State Council of Higher Education",
    period: "Completed April 2026",
    note: "Long-term internship on Data Analytics. Certificate number TSI26DAL1395.",
  },
  {
    role: "Short-Term Internship on VLSI",
    org: "", // TODO: add organization and dates
    period: "",
    note: "Listed on my resume.",
  },
  // Template for adding another experience item:
  // {
  //   role: "",
  //   org: "",
  //   period: "",
  //   note: "",
  // },
];

// Project cards.
// When `code` has a GitHub repository URL, a "View code" button appears automatically on the card.
export const PROJECTS = [
  {
    title: "Multi-Purpose Bluetooth Controlled Solar Agribot",
    tag: "Final year project",
    desc: "A solar-powered, Bluetooth-controlled agricultural robot that automates seed sowing and field monitoring. I built the hardware-software interface with microcontrollers for wireless remote operation, aiming to reduce manual farm labor with a renewable energy solution.",
    stack: ["Microcontroller", "Bluetooth", "Solar PV", "C/C++"],
    code: "", // TODO: paste this project's GitHub repo URL here to display the "View code" button
    published: true,
  },
  {
    title: "AI-Based Real-Time Face Detection System",
    tag: "Minor project",
    desc: "A real-time face detection app using OpenCV Haar Cascade classifiers to identify and track faces from a live camera feed, with frame-by-frame image processing for accurate face localization.",
    stack: ["Python", "OpenCV", "Haar Cascades"],
    code: "", // TODO: paste this project's GitHub repo URL here
    published: true,
  },
  {
    title: "IoT-Enabled Smart Alcohol Detection System",
    tag: "Minor project",
    desc: "A safety-focused IoT system that connects an MQ-3 alcohol sensor to an Arduino for continuous real-time breath monitoring and triggers safety alerts when a threshold is detected.",
    stack: ["C", "Arduino", "MQ-3 Sensor"],
    code: "", // TODO: paste this project's GitHub repo URL here
    published: true,
  },
  {
    // Real in-progress project (shown only in local `npm run dev` because `published: false`)
    title: "AI Voice Assistant for this Portfolio",
    tag: "Personal project (in progress)",
    desc: "A floating voice and chat assistant that answers recruiter questions about my skills and projects. The React frontend is built; the FastAPI + Gemini backend is still in progress.",
    stack: ["React", "Vite", "FastAPI", "Gemini API", "Web Speech API"],
    code: "",
    published: false,
  },
  // Template for adding another project:
  // {
  //   title: "",
  //   tag: "Minor project",
  //   desc: "",
  //   stack: ["", ""],
  //   code: "https://github.com/manikanta-528/your-repo",
  //   published: true,
  // },
];

// Completed certifications shown in the Certifications grid. `id` is optional.
export const CERTIFICATIONS = [
  { name: "Programming Foundations with Python", issuer: "NxtWave", date: "August 2026", published: true },
  { name: "Introduction to Databases (SQL)", issuer: "NxtWave", date: "August 2026", published: true },
  { name: "Build Your Own Responsive Website (Bootstrap, Flexbox)", issuer: "NxtWave", date: "June 2026", published: true },
  { name: "Build Your Own Static Website (HTML, CSS, Bootstrap)", issuer: "NxtWave", date: "June 2026", published: true },
  { name: "Salesforce Certified Agentforce Specialist", issuer: "Salesforce", date: "December 2025", id: "Credential ID 7308081", published: true },
  { name: "GenAI Powered Data Analytics Job Simulation", issuer: "Tata (via Forage)", date: "December 2025", published: true },
  { name: "Visualizing Data with Python (DV0101EN)", issuer: "IBM (via edX)", date: "May 2024", published: true },
  { name: "SQL Certification", issuer: "IBM", date: "", published: true }, // from resume; add date if you have it
  // Template for adding another certification:
  // {
  //   name: "",
  //   issuer: "",
  //   date: "",
  //   id: "", // optional credential ID
  //   published: true,
  // },
];

// Achievements grid.
// Currently empty; the Achievements section stays hidden until you add and publish one.
export const ACHIEVEMENTS = [
  // Template for adding an achievement:
  // {
  //   title: "",
  //   desc: "",
  //   date: "",
  //   published: true,
  // },
];
