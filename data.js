window.ARCHIVE_DATA = {
  identity: {
    name: "Divyanshu Gumasta",
    role: "Software Developer · AI / ML",
    email: "divyanshugumasta4933@gmail.com",
    github: "https://github.com/DivyanshuGumasta",
    linkedin: "https://www.linkedin.com/in/divyanshu-gumasta-aba512332/",
    about: [
      "Computer Science & Technology student at Shri Shankaracharya Professional University, exploring software development and applied AI / ML.",
      "I learn by building practical tools: offline-first applications, forecasting systems, and computer-vision prototypes.",
      "I enjoy understanding how systems work, then turning that understanding into software people can actually use."
    ]
  },
  timeline: [
    { slot: 12, date: "THE PRESENT", title: "Still becoming.", body: "A few moments make a journey. The rest are the quiet work between them." },
    { slot: 1, date: "ONGOING", title: "Building useful software.", body: "I learn by making things that solve concrete problems — from small student tools to complete desktop workflows." },
    { slot: 2, date: "NOV — DEC 2026", title: "Agni Gas.", body: "Independently built an offline-first Windows application for LPG agency operations, inventory, ledgers, and billing." },
    { slot: 3, date: "PROJECT", title: "MonsoonCast.", body: "A 30-day rainfall forecasting system for farmers, using a 0.05° grid and four weekly gradient-boosted classifiers." },
    { slot: 4, date: "RECOGNITION", title: "FieldMitra.", body: "Overall first place at the Figma Makethon at NIT Raipur for a mobile-first census fieldwork concept." },
    { slot: 5, date: "RECOGNITION", title: "Hand-Gesture Recognition.", body: "Second place in a model competition for a gesture-based home-control and alert prototype." },
    { slot: 6, date: "2024 — 2028", title: "A new chapter begins.", body: "B.Tech in Computer Science & Technology (Honours), with an AI/ML specialisation, at Shri Shankaracharya Professional University." },
    { slot: 7, date: "2024 — 2028", title: "Computer Science & AI/ML.", body: "Learning the foundations of software, algorithms, data, and intelligent systems." },
    { slot: 8, date: "STUDENT TOOLING", title: "Lab Report Tools.", body: "A web toolkit for PDF cropping, mixed PDF/image printing layouts, and automated college-format documents." },
    { slot: 9, date: "A CONTINUING THREAD", title: "Learning through making.", body: "From prototypes to software people can rely on, each project adds another layer to how I think and build." },
    { slot: 10, date: "THE TOOLKIT", title: "Tools of the craft.", body: "C++, Python, JavaScript, SQL, Flask, FastAPI, SQLite, Scikit-learn, OpenCV, Git, and Linux — chosen around the problem, not the trend." },
    { slot: 11, date: "A GROWING ARCHIVE", title: "More to discover.", body: "Not every meaningful step has a date or a title. The work continues beyond the marks on this dial." }
  ],
  projects: [
    {
      id: "monsooncast", number: "01", title: "MonsoonCast", subtitle: "30-day rainfall forecasting for farmers",
      type: "Applied machine learning", diorama: "rain",
      description: [
        "Farmers need more than a same-day forecast. MonsoonCast explores how a longer view of rainfall can support decisions across a season.",
        "It uses a 0.05° spatial grid and four weekly gradient-boosted classifiers, with crop advice and multilingual presentation layered over the forecast."
      ],
      stack: ["Python", "Gradient boosting", "Leaflet", "Apache Cordova"]
    },
    {
      id: "agni-gas", number: "02", title: "Agni Gas", subtitle: "Offline-first LPG agency management",
      type: "Desktop software", diorama: "warehouse",
      description: [
        "An independently built Windows application for the day-to-day operations of an LPG agency. It was designed to remain useful without relying on a constant internet connection.",
        "It brings sales, purchases, customer and supplier ledgers, cylinder inventory, deposits, FIFO stock costing, GST-aware billing, PDF invoices, and backup/restore into one workflow."
      ],
      stack: ["Python", "Flask", "SQLite", "PyWebView", "PyInstaller", "NSIS"]
    },
    {
      id: "lab-tools", number: "03", title: "Lab Report Tools", subtitle: "A toolkit for the work before submission day",
      type: "Web application", diorama: "library",
      description: [
        "A student-focused web toolkit created to make routine laboratory report preparation less tedious.",
        "It supports PDF cropping with overlapping crop boxes, mixed PDF/image printing layouts, and the generation of college-format front pages, certificates, and indexes. It has been shared with students and used during submission periods."
      ],
      stack: ["JavaScript", "HTML", "CSS", "PDF tooling"]
    },
    {
      id: "fieldmitra", number: "04", title: "FieldMitra", subtitle: "A fieldwork system for enumerators and supervisors",
      type: "Design / competition concept", diorama: "village",
      description: [
        "A mobile-first census fieldwork concept developed for a Figma Makethon at NIT Raipur, where the team received overall first place.",
        "The design brought together digital questionnaires, offline data entry and synchronisation, GPS-based field tracking, and supervisor review workflows."
      ],
      stack: ["Figma", "Mobile-first UX", "Offline workflows", "GPS mapping"]
    },
    {
      id: "gesture", number: "05", title: "Hand-Gesture Recognition", subtitle: "A gesture-driven home-control prototype",
      type: "Computer vision", diorama: "gesture",
      description: [
        "A computer-vision experiment using hand gestures as a simple interface for controlling home devices.",
        "The prototype combined Python and OpenCV with Arduino hardware, and included a danger-gesture alert concept using a CCTV feed. It received second place in a model competition."
      ],
      stack: ["Python", "OpenCV", "Arduino", "Computer vision"]
    }
  ]
};