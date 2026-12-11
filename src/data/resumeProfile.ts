import type { Profile } from '@/types';

export type ProfileFields = Omit<Profile, 'user_id' | 'updated_at'>;

export const RESUME_PROFILE: ProfileFields = {
  full_name: 'Koutharam Venkata Siva Sairam',
  email: 'kvssairam2001@gmail.com',
  phone: '+91 7013735284',
  location: 'Nellore, Andhra Pradesh, India',
  career_summary:
    'Computer Science and Engineering (Artificial Intelligence) graduate with six months of Java Full Stack internship experience at Rjay Technologies. Skilled in Java, Python, SQL, Spring Boot, React, REST APIs, MySQL, Postman API testing, Git and GitHub. Seeking an entry-level role in software development, Java or Python full stack development, software testing / QA, application support, cloud or IT operations.',
  education: 'B.Tech – Computer Science & Engineering (Artificial Intelligence) | 2021–2024 | CGPA: 8.0',
  college: 'Audisankara College of Engineering & Technology, JNTUA',
  graduation_year: 2024,
  diploma: 'Diploma – Ceramic Technology | 2017–2021 | CGPA: 7.5 | Government Institute of Ceramic Technology',
  secondary_education: 'SSC | 2017 | CGPA: 8.8 | Vowel School High School',
  technical_skills: 'Java, Core Java, Python, JavaScript, SQL, HTML5, CSS3, React, Spring Boot, REST APIs, CRUD operations, MySQL, Manual Testing, Functional Testing, Test Case Preparation, Defect Reporting, Postman API Testing, Git, GitHub, Cloud Computing, Networking, Troubleshooting, Application Support',
  experience_level: 'Fresher',
  internship_title: 'Java Full Stack Development Intern',
  internship_company: 'Rjay Technologies',
  internship_period: 'June 2025 – January 2026 | Six-month internship',
  internship_details:
    'Developed a dashboard feature for a Java Full Stack web application using Java, Spring Boot, React and MySQL. Worked with REST APIs and MySQL CRUD operations, tested API endpoints using Postman, debugged application issues, and documented technical work.',
  projects:
    'HRMS – Role-Based Authentication: Java, Spring Boot, REST APIs and MySQL; role-based access for Administrator, HR and Employee users with employee management features.\n\nTemple Booking Application: Spring Boot, React and MySQL; improved REST APIs for booking workflows and added temple listings connected to APIs.',
  certifications:
    'Cyber Security Certification – International Institute of Digital Technologies\nSalesforce Administrator Virtual Internship – SmartInternz\nPower BI Certification – Skill Oriented Programme',
  strengths: 'Problem solving, analytical thinking, willingness to learn, teamwork, communication, documentation, adaptability',
  preferred_roles: 'Java Developer, Junior Java Developer, Java Backend Developer, Java Full Stack Developer, Spring Boot Developer, Associate Software Engineer, Graduate Engineer Trainee, Junior Software Engineer, Software Developer, Python Developer, Backend Developer, Full Stack Developer, Manual Tester, QA Engineer, API Tester, Application Support Engineer, Cloud Support Engineer, IT Support Engineer',
  preferred_locations: 'Nellore, Tirupati, Vijayawada, Hyderabad, Bengaluru, Chennai, Visakhapatnam, Pune, Mumbai, Delhi NCR, Pan India, Remote India',
};
