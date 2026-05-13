export const defaultSampleResumeData = {
    full_name: 'John Smith',
    first_name: 'John',
    last_name: 'Smith',
    headline: 'Virtualization Administrator',
    email: 'john.smith@email.com',
    phone: '(555) 123-4567',
    linkedin: 'linkedin.com/in/johnsmith',
    github: 'github.com/johnsmith',
    website: '',
    address: 'Cincinnati, United States',
    summary: 'Results-driven Virtualization Administrator with 8+ years of hands-on experience managing enterprise environments across VMware vSphere, Nutanix AHV, and Microsoft Azure. Skilled in deploying, configuring, and optimizing ESXi hosts, clusters, and virtual machines, as well as supporting Nutanix infrastructure using Prism Central/Prism Element and cluster lifecycle operations. Experienced in backup and recovery using Veeam and Rubrik, and in administering server platforms including Cisco UCS, HPE ProLiant, and Dell PowerEdge.',
    experiences: `
        <div class="experience-item">
            <div class="experience-header">
                <strong>Infrastructure Engineer</strong>
                <span class="experience-dates">02/2024 - Present</span>
            </div>
            <span class="company">Tech Solutions Inc | United States</span>
            <div class="experience-description">
                <ul>
                    <li>Managed backup and recovery operations for 500+ virtual machines using Veeam Backup & Replication and Rubrik, achieving 99.99% recovery success rate</li>
                    <li>Deployed, configured, and maintained VMware vSphere environments (vSphere 6x/7.x/8.x), including vCenter Server, ESXi hosts, clusters, HA, DRS, and vMotion features</li>
                    <li>Administered ESXi hosts and virtual machines across multi-cluster setups, performing provisioning, patching, upgrades, and resource allocation</li>
                    <li>Monitored system performance, capacity, and availability using vRealize Operations and native tools</li>
                    <li>Administered Nutanix environments using Prism Central and Prism Element, monitoring cluster health, capacity trends, and performance</li>
                </ul>
            </div>
        </div>
        <div class="experience-item">
            <div class="experience-header">
                <strong>Virtual Infrastructure Engineer</strong>
                <span class="experience-dates">08/2022 - 04/2024</span>
            </div>
            <span class="company">University Systems | Cincinnati, United States</span>
            <div class="experience-description">
                <ul>
                    <li>Led troubleshooting and resolution of Veeam Backup & Replication issues, reducing backup job failure rate by 60%</li>
                    <li>Performed advanced troubleshooting on Cisco UCS environments integrated with VMware</li>
                    <li>Configured and managed Veeam and Rubrik solutions for enterprise-wide backup, replication, and disaster recovery testing</li>
                    <li>Used Nutanix Move to migrate virtual machines from VMware/legacy hosts to AHV with minimal downtime</li>
                </ul>
            </div>
        </div>
        <div class="experience-item">
            <div class="experience-header">
                <strong>Senior Software Engineer</strong>
                <span class="experience-dates">09/2021 - 07/2022</span>
            </div>
            <span class="company">Cloud Services Ltd | Pune, India</span>
            <div class="experience-description">
                <ul>
                    <li>Provided in-depth troubleshooting for Veeam backup failures, including VM snapshot creation/removal errors</li>
                    <li>Managed daily ESXi host and cluster administration, including performance tuning and capacity planning</li>
                    <li>Planned and executed patching cycles for RHEL/Ubuntu hosts, validated services post-patch</li>
                </ul>
            </div>
        </div>
    `,
    educations: `
        <div class="education-item">
            <div class="education-header">
                <strong>Master of Science, Information Technology</strong>
                <span class="education-dates">2023</span>
            </div>
            <span class="institution">University of Cincinnati | GPA - 4.0</span>
        </div>
    `,
    skills: `
        <div class="skill-category-group">
            <div class="skill-category-inline">
                <strong>Virtualization</strong>
                <div class="skill-bar-container"><div class="skill-bar-fill" style="width:90%;"></div></div>
            </div>
            <div class="skill-list">VMware vSphere, Nutanix AHV, Prism Central, Prism Element, ESXi</div>
        </div>
        <div class="skill-category-group">
            <div class="skill-category-inline">
                <strong>Backup & Recovery</strong>
                <div class="skill-bar-container"><div class="skill-bar-fill" style="width:88%;"></div></div>
            </div>
            <div class="skill-list">Veeam Backup & Replication, Rubrik, Disaster Recovery</div>
        </div>
        <div class="skill-category-group">
            <div class="skill-category-inline">
                <strong>Server Platforms</strong>
                <div class="skill-bar-container"><div class="skill-bar-fill" style="width:82%;"></div></div>
            </div>
            <div class="skill-list">Cisco UCS, HPE ProLiant, Dell PowerEdge</div>
        </div>
        <div class="skill-category-group">
            <div class="skill-category-inline">
                <strong>Cloud & DevOps</strong>
                <div class="skill-bar-container"><div class="skill-bar-fill" style="width:75%;"></div></div>
            </div>
            <div class="skill-list">AWS, Azure, Terraform, PowerShell, Shell Scripting</div>
        </div>
        <div class="skill-category-group">
            <div class="skill-category-inline">
                <strong>Monitoring & Tools</strong>
                <div class="skill-bar-container"><div class="skill-bar-fill" style="width:78%;"></div></div>
            </div>
            <div class="skill-list">Splunk, Zabbix, Active Directory, vRealize Operations</div>
        </div>
    `,
    projects: '',
    certifications: `
        <div class="certification-item"><strong>Microsoft Azure Administrator</strong></div>
        <div class="certification-item"><strong>Amazon Cloud Solution Architect Associate</strong></div>
        <div class="certification-item"><strong>NCP-MCI - Nutanix Certified Professional</strong></div>
    `,
    publications: '',
};

export const sampleResumesData: Record<string, Record<string, string>> = {
    'classic': defaultSampleResumeData,
    'modern': {
        full_name: 'Sarah Johnson',
        first_name: 'Sarah',
        last_name: 'Johnson',
        headline: 'Application Developer (Site Reliability Engineer)',
        email: 'sarah.johnson@email.com',
        phone: '(555) 987-6543',
        linkedin: 'linkedin.com/in/sarahjohnson',
        github: 'github.com/sarahjohnson',
        website: '',
        address: 'New York, NY',
        summary: 'Driven and innovative Site Reliability Engineer with robust experience in automated monitoring, disaster recovery, and high-availability infrastructure. Recognized for strong analytical skills and improving deployment efficiency, maintaining stringent SLA compliance for crucial applications.',
        experiences: `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer (Site Reliability Engineer)</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Aug 2025 - Present</div>
                <div class="experience-description">
                    <ul>
                        <li>Built AI/ML-powered automation bot for Kubernetes operations using NLP to automate log analysis and troubleshooting</li>
                        <li>Led monitoring strategies for Container Services Kubernetes and AWS achieving 30% decrease in downtime using Dynatrace</li>
                        <li>Designed automated monitoring and incident management workflows using OpsGenie, AWS (SNS, Lambda, Python), reducing MTTR by 35%</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Associate Application Developer (Site Reliability Engineer)</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Jul 2023 - Aug 2025</div>
                <div class="experience-description">
                    <ul>
                        <li>Led company-wide Disaster Recovery strategy for critical systems hosted across multiple cloud environments</li>
                        <li>Built monitoring tools for microservices on Datadog, Splunk, Dynatrace leading to 25% quicker issue detection</li>
                        <li>Developed automation scripts for CI/CD pipeline (Jenkins) and internal deployments in Python</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Application Developer Intern</strong>
                    <span class="company">ADP, USA</span>
                </div>
                <div class="experience-dates">Jun 2022 - Aug 2022</div>
                <div class="experience-description">
                    <ul>
                        <li>Led UI development integrating Splunk logs for client-centric views using JavaScript, Node.js, HTML, and CSS</li>
                        <li>Directed product management for CFO Team, creating Power BI/ServiceNow dashboards</li>
                        <li>Participated in agile development processes and code review sessions</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Software Development Intern</strong>
                    <span class="company">Cloud Infrastructure Inc, USA</span>
                </div>
                <div class="experience-dates">May 2021 - Aug 2021</div>
                <div class="experience-description">
                    <ul>
                        <li>Developed Python scripts for automated infrastructure provisioning and configuration management</li>
                        <li>Assisted in migrating legacy applications to containerized environments using Docker</li>
                        <li>Created monitoring dashboards using Grafana and Prometheus for cloud infrastructure metrics</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Junior Software Developer</strong>
                    <span class="company">Tech Startup Solutions, USA</span>
                </div>
                <div class="experience-dates">Jan 2021 - Apr 2021</div>
                <div class="experience-description">
                    <ul>
                        <li>Contributed to frontend development using React and JavaScript for web applications</li>
                        <li>Participated in agile development processes and daily stand-up meetings</li>
                        <li>Assisted in debugging and testing web applications across different browsers</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>IT Support Intern</strong>
                    <span class="company">University IT Department, USA</span>
                </div>
                <div class="experience-dates">Sep 2020 - Dec 2020</div>
                <div class="experience-description">
                    <ul>
                        <li>Provided technical support for students and faculty with hardware and software issues</li>
                        <li>Maintained computer labs and ensured all systems were running efficiently</li>
                        <li>Created documentation for common troubleshooting procedures and user guides</li>
                    </ul>
                </div>
            </div>
        `,
        educations: `
            <div class="education-item">
                <div class="education-header">
                    <strong>Master of Science</strong>
                    <span class="field">Computer Science</span>
                </div>
                <div class="education-gpa">GPA: 3.70/4.0</div>
                <div class="institution">Stevens Institute of Technology<span class="education-location">, New Jersey</span></div>
                <div class="education-dates">May 2023</div>
            </div>
            <div class="education-item">
                <div class="education-header">
                    <strong>Bachelor of Engineering</strong>
                    <span class="field">Electronics and Communication</span>
                </div>
                <div class="education-gpa">GPA: 8.00/10.0</div>
                <div class="institution">Sri Krishna College of Engineering and Technology<span class="education-location">, India</span></div>
                <div class="education-dates">June 2020</div>
            </div>
        `,
        skills: `
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Languages:</strong> Python, JavaScript, TypeScript, Java</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>DevOps & Infrastructure:</strong> Docker, Kubernetes, Terraform, Linux, Jenkins, AWS Services, GCP, Open Stack</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Monitoring:</strong> Dynatrace, Splunk, Kibana, Datadog</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Frontend:</strong> React, Angular JS, Node.js, HTML, CSS, Bootstrap, RESTful Services</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Tools:</strong> Git, Postman, VSCode</span></div>
        `,
        projects: '',
        certifications: '',
        publications: '',
    },
    'professional': {
        full_name: 'Michael Chen',
        first_name: 'Michael',
        last_name: 'Chen',
        headline: 'Full Stack Developer',
        email: 'michael.chen@email.com',
        phone: '(555) 456-7890',
        linkedin: 'linkedin.com/in/michaelchen',
        github: 'github.com/michaelchen',
        website: 'github.com/michaelchen',
        address: 'New York, New York, USA',
        summary: 'Full Stack Developer with 4+ years designing and delivering high-impact web applications for financial services and capital markets. Expert in React (TypeScript), Python (Flask, Pandas), PostgreSQL & kdb+, containerized services (Docker, Kubernetes), and end-to-end CI/CD pipelines (Jenkins, Git). Built deal analytics platforms processing $8B+ in transaction volume annually, reducing banker workflow time by 55% and accelerating client-facing delivery by 40%.',
        experiences: `
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Fullstack Engineer</strong>
                    <span class="company">Financial Services LLC</span>
                </div>
                <div class="experience-dates">January 2024 - Present</div>
                <div class="experience-description">
                    <ul>
                        <li>Built React-based dashboards with TypeScript for real-time data visualization, reducing manual reporting time by 65%</li>
                        <li>Developed Flask APIs integrated with PostgreSQL to automate client data aggregation workflows</li>
                        <li>Implemented CI/CD pipelines using Jenkins and Git, automating testing and deployment for 12+ microservices</li>
                        <li>Deployed containerized applications on Kubernetes with Docker, achieving 99.8% uptime</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Fullstack Engineer</strong>
                    <span class="company">Tech Solutions Private Limited</span>
                </div>
                <div class="experience-dates">July 2021 - July 2023</div>
                <div class="experience-description">
                    <ul>
                        <li>Designed and deployed full stack web applications using React frontend and Python Flask backend</li>
                        <li>Built RESTful APIs with secure OIDC authentication and role-based access control</li>
                        <li>Engineered automated data processing pipelines using Pandas, reducing manual data entry by 70%</li>
                        <li>Optimized PostgreSQL database queries and indexing strategies, improving query performance by 45%</li>
                    </ul>
                </div>
            </div>
            <div class="experience-item">
                <div class="experience-header">
                    <strong>Software Engineer</strong>
                    <span class="company">Tech Solutions Private Limited</span>
                </div>
                <div class="experience-dates">February 2020 - June 2021</div>
                <div class="experience-description">
                    <ul>
                        <li>Developed JavaScript-based frontend components integrated with backend APIs</li>
                        <li>Implemented database migrations and schema optimizations in PostgreSQL</li>
                        <li>Built Node.js build tools and deployment scripts, streamlining development workflow</li>
                    </ul>
                </div>
            </div>
        `,
        educations: `
            <div class="education-item">
                <div class="education-header">
                    <strong>M.S. Computer Science</strong>
                </div>
                <div class="institution">University of Dayton<span class="education-location">, Ohio</span></div>
                <div class="education-gpa">GPA: 3.85/4.0</div>
                <div class="education-dates">2023</div>
            </div>
        `,
        skills: `
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Frontend:</strong> React, JavaScript, TypeScript, HTML/CSS</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Backend & APIs:</strong> Python (Flask, Pandas), RESTful APIs, WebAPIs, HTTP protocols</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Databases:</strong> PostgreSQL, kdb+, database optimization</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>DevOps & Infrastructure:</strong> Docker, Kubernetes, CI/CD (Jenkins, Git), cloud deployment (AWS EC2, S3)</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Tools & Build Systems:</strong> Node/NPM, Git, Shell scripting, Linux/Unix</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Authentication & Security:</strong> OIDC, Kerberos, secure authentication mechanisms</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Development Practices:</strong> SDLC processes, Agile methodologies, cross-functional collaboration</span></div>
            <div class="skill-category-group"><span class="skill-category-inline"><strong>Domain Expertise:</strong> Municipal finance applications, deal pipeline automation, client coverage systems</span></div>
        `,
        projects: `
            <div class="project-item">
                <div class="project-header">
                    <strong>Client Coverage Automation Platform</strong>
                </div>
                <div class="project-description">
                    <ul>
                        <li>Developed full stack application using React and Flask to automate banker client coverage workflows, reducing routine task time by 55%</li>
                        <li>Built data aggregation APIs integrated with PostgreSQL to consolidate client portfolio data from multiple sources, improving data accuracy by 40%</li>
                        <li>Deployed on Kubernetes with Docker containerization, ensuring 99.9% availability and seamless scalability during peak coverage periods</li>
                        <li>Collaborated with Public Finance bankers to identify pain points and iterate on feature design, delivering measurable productivity gains</li>
                    </ul>
                </div>
            </div>
            <div class="project-item">
                <div class="project-header">
                    <strong>Deal Pipeline Analytics Dashboard</strong>
                </div>
                <div class="project-description">
                    <ul>
                        <li>Created React-based analytics dashboard with TypeScript to visualize deal pipeline metrics, enabling real-time tracking of municipal bond underwriting progress</li>
                        <li>Developed Python Flask backend integrated with kdb+ for high-performance time-series data queries, delivering insights 10x faster than legacy Excel-based reporting</li>
                        <li>Implemented CI/CD pipeline using Jenkins for automated testing and deployment, reducing release cycle time from 2 weeks to 3 days</li>
                    </ul>
                </div>
            </div>
        `,
        certifications: `
            <div class="certification-item"><div class="certification-header"><strong>AWS Certified Machine Learning - Specialty</strong></div></div>
            <div class="certification-item"><div class="certification-header"><strong>Google Cloud Professional Machine Learning Engineer (In Progress)</strong></div></div>
            <div class="certification-item"><div class="certification-header"><strong>Cisco Certified Network Associate (CCNA)</strong></div></div>
        `,
        publications: `
            <div class="publication-item" data-resume-item="publication">
                <div class="publication-header"><strong>Optimizing Microservices with Event-Driven Architecture</strong></div>
                <div class="publication-publisher">IEEE Software Engineering Journal</div>
                <div class="publication-date">March 2023</div>
            </div>
            <div class="publication-item" data-resume-item="publication">
                <div class="publication-header"><strong>PostgreSQL Performance Tuning for High-Volume Financial Systems</strong></div>
                <div class="publication-publisher">ACM SIGMOD</div>
                <div class="publication-date">November 2022</div>
            </div>
        `,
    },
};

/**
 * Canonical section orders for known template types.
 *
 * These define the AUTHORITATIVE section order for each template type.
 * They are applied:
 *   1. In the Resume Template card previews (ResumeBuilder landing page)
 *   2. In the popup template previews (TemplateSelection page)
 *   3. In the Resume Editor section panel and live preview
 *   4. In downloaded PDFs/DOCXs (via the sectionOrder passed to the backend)
 *
 * Only template types whose HTML stored in the DB has a non-canonical order
 * need an entry here. Templates that are already correct can be omitted.
 *
 * Section key names must match those used in the template HTML placeholders
 * ({{summary}}, {{skills}}, {{experiences}}, {{projects}}, {{educations}},
 *  {{certifications}}, {{publications}}).
 */
export const TEMPLATE_TYPE_CANONICAL_ORDERS: Record<string, string[]> = {
    // Template 3 — Professional / Full Stack Developer
    // Desired order: Summary → Skills → Professional Experience → Projects
    //                → Education → Certifications → Publications
    'professional': [
        'summary',
        'skills',
        'experiences',
        'projects',
        'educations',
        'certifications',
        'publications',
    ],
};
